const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const contentTypes = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, data) => {
      if (error) { response.writeHead(404).end(); return; }
      response.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream' });
      response.end(data);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}),
    });
    const page = await browser.newPage({ viewport: { width: 414, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-02T10:00:00Z'));
    await page.goto(baseURL);
    await page.waitForFunction(() => document.querySelectorAll('.category-tab').length === 14 && !document.querySelector('#q').disabled);
    assert.equal(await page.locator('.category-tab').count(), 14);
    assert.equal(await page.locator('.category-heading > img.category-icon').count(), 14);
    await page.waitForFunction(() => [...document.querySelectorAll('.category-heading > img')].every(image => image.complete && image.naturalWidth > 0));
    assert.equal(await page.locator('#count').isHidden(), true);
    await page.locator('#issues').check();
    assert.equal(await page.locator('#count').isHidden(), true);
    await page.locator('#issues').uncheck();
    await page.locator('#q').fill('   ');
    assert.equal(await page.locator('#count').isHidden(), true);
    await page.locator('#q').fill('несуществующее блюдо XYZ');
    assert.equal(await page.locator('#count').isVisible(), true);
    assert.equal(await page.locator('#count').innerText(), 'Найдено: 0 / 304');
    assert.equal(await page.locator('#empty').isVisible(), true);
    await page.locator('#q').fill('');
    assert.equal(await page.locator('#count').isHidden(), true);
    assert.equal(await page.locator('#empty').isHidden(), true);
    assert.equal(await page.locator('.grid .dish-description:visible, .grid .allergen-text:visible, .grid .meta:visible').count(), 0);

    async function add(name, quantity, variant = null) {
      await page.locator('#q').fill(name);
      assert.equal(await page.locator('#count').isVisible(), true);
      assert.match(await page.locator('#count').innerText(), /Найдено: \d+ \/ 304/);
      const card = page.locator('.grid > article').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
      await card.click();
      const sheet = page.locator('#dish-sheet');
      assert.equal(await sheet.locator('.dish-description').isVisible(), true);
      assert.equal(await sheet.locator('.allergen-text:visible').count() > 0, true);
      if (variant !== null) await sheet.getByRole('radio').nth(variant).check();
      if (quantity > 1) {
        await sheet.locator('.quantity-compact').click();
        for (let i = 1; i < quantity; i++) await sheet.locator('.quantity-plus').click();
      }
      await sheet.locator('.sheet-add').click();
      await page.locator('.order-button').waitFor({ state: 'visible' });
      assert.equal(await card.locator('.cart-badge:visible').innerText(), String(quantity));
    }

    await add('Солянка', 2, 1);
    await add('Пюре', 1);
    assert.match(await page.locator('.order-button').innerText(), /31,50/);
    await page.locator('.order-button').click();
    const order = page.locator('#order-sheet');
    assert.equal(await order.locator('.cart-volume').innerText(), '2 л');
    assert.equal(await order.locator('.cart-weight').innerText(), '1 кг');
    const puree = order.locator('.cart-item').filter({ has: page.getByRole('heading', { name: 'Пюре', exact: true }) });
    await puree.locator('button[data-delta="1"]').click();
    assert.equal(await order.locator('.cart-weight').innerText(), '2 кг');
    await puree.locator('button[data-delta="-1"]').click();
    await puree.locator('button[data-delta="-1"]').click();
    assert.equal(await puree.count(), 0);
    assert.match(await order.locator('.cart-subtotal').innerText(), /22,00/);
    await order.getByRole('button', { name: /Продолжить/ }).click();
    await order.getByLabel('Куда доставить', { exact: true }).fill('Ларнака, Main 5, квартира 3');
    await order.getByLabel('Инструкции для курьера', { exact: true }).fill('Вход со двора');
    assert.equal(await order.locator('#courier-instructions').evaluate(node => node.tagName), 'INPUT');
    assert.equal(await order.locator('.delivery-day').count(), 5);
    assert.equal(await order.locator('.delivery-day').first().textContent(), 'чт3дек');
    await order.locator('.delivery-day').nth(2).click();
    assert.equal(await order.locator('input[name="delivery-period"]').count(), 0);
    assert.equal(await order.locator('.delivery-time-notice').innerText(), 'Доставка после 18:00 зимой');
    await order.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    await order.getByLabel('Пожелания', { exact: true }).fill('Отдельный пакет');
    assert.match(await order.locator('.checkout-submit').innerText(), /26,00/);
    await order.getByRole('button', { name: /В корзину/ }).click();
    await order.getByRole('button', { name: /Продолжить/ }).click();
    assert.equal(await order.getByLabel('Пожелания', { exact: true }).inputValue(), 'Отдельный пакет');
    assert.equal(await order.locator('.delivery-time-notice').isVisible(), true);
    await page.evaluate(() => window.addEventListener('menu:checkout', event => { window.checkoutResult = event.detail; }));
    await order.locator('.checkout-submit').click();
    const result = await page.evaluate(() => window.checkoutResult);
    assert.equal(result.total_minor, 2600);
    assert.equal(result.delivery_date, '2026-12-05');
    assert.equal(result.delivery_time_note, 'Доставка после 18:00 зимой');
    assert.equal('delivery_period' in result, false);
    assert.equal(result.courier_instructions, 'Вход со двора');
    assert.equal(result.payment, 'cash');

    for (const width of [320, 414, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await order.evaluate(node => node.scrollWidth > node.clientWidth), false);
    }
    await page.keyboard.press('Escape');
    await page.locator('.order-button').waitFor({ state: 'visible' });
    await page.locator('#q').fill('');
    await page.locator('#category-hot').evaluate(section => {
      window.scrollTo(0, section.getBoundingClientRect().top + scrollY - document.querySelector('.catalog-controls').offsetHeight - 16);
    });
    await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'hot');
    assert.equal(Math.round((await page.locator('.catalog-controls').boundingBox()).y), 0);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'output/menu_delivery/menu.json'), 'utf8'));
    assert.equal(data.products.length, 304);
    assert.equal(data.products.every(product => product.description.length <= 120), true);
    // The editable index references the only CSS/JS files and canonical SVGs.
    assert.equal(await page.locator('style, script:not([src])').count(), 0);
    assert.match(await page.locator('#menu-stats').innerText(), /304 блюд · 346 вариантов покупки · 14 категорий/);
    assert.deepEqual(await page.locator('link[rel="stylesheet"], script[src]').evaluateAll(nodes => nodes.map(node => node.getAttribute('href') || node.getAttribute('src'))), [
      'assets/css/base.css', 'assets/css/categories.css', 'assets/css/dish.css', 'assets/css/cart.css', 'assets/js/app.js',
    ]);
    const expectedIcons = data.categories.map(category => `${baseURL}/output/menu_delivery/${category.icon_svg}`).sort();
    assert.deepEqual(await page.locator('.category-heading > img').evaluateAll(images => images.map(image => image.src).sort()), expectedIcons);
    assert.deepEqual(errors, []);
    // Failed data requests show feedback instead of a permanently empty catalog.
    await page.route('**/menu.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.reload();
    await page.locator('#catalog-error').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#catalog').getAttribute('aria-busy'), 'false');
    console.log('PASS: single editable index, direct assets/data/icons, catalog, categories, popup, quantity, badges, editable cart, totals, checkout, retained fields, responsive layout, loading error');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
