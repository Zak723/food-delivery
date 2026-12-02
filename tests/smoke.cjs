const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}),
  });
  try {
    const page = await browser.newPage({ viewport: { width: 414, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-02T10:00:00Z'));
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    assert.equal(await page.locator('.category-tab').count(), 14);
    assert.equal(await page.locator('.category-heading > svg').count(), 14);
    assert.match(await page.locator('#count').innerText(), /304 \/ 304/);
    assert.equal(await page.locator('.grid .dish-description:visible, .grid .allergen-text:visible, .grid .meta:visible').count(), 0);

    async function add(name, quantity, variant = null) {
      await page.locator('#q').fill(name);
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
    await order.getByRole('radio', { name: 'Вторая половина дня', exact: true }).check();
    await order.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    await order.getByLabel('Пожелания', { exact: true }).fill('Отдельный пакет');
    assert.match(await order.locator('.checkout-submit').innerText(), /26,00/);
    await order.getByRole('button', { name: /В корзину/ }).click();
    await order.getByRole('button', { name: /Продолжить/ }).click();
    assert.equal(await order.getByLabel('Пожелания', { exact: true }).inputValue(), 'Отдельный пакет');
    assert.equal(await order.getByRole('radio', { name: 'Вторая половина дня', exact: true }).isChecked(), true);
    await page.evaluate(() => window.addEventListener('menu:checkout', event => { window.checkoutResult = event.detail; }));
    await order.locator('.checkout-submit').click();
    const result = await page.evaluate(() => window.checkoutResult);
    assert.equal(result.total_minor, 2600);
    assert.equal(result.delivery_date, '2026-12-05');
    assert.equal(result.delivery_period, 'second_half');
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
    assert.deepEqual(errors, []);
    console.log('PASS: catalog, categories, popup, quantity, badges, editable cart, totals, checkout, retained fields, responsive layout');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
