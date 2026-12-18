const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const webRoot = path.join(root, 'dist');
  const information = JSON.parse(fs.readFileSync(path.join(root, 'assets/content/information.json'), 'utf8'));
  const contentTypes = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const file = path.resolve(webRoot, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(webRoot + path.sep)) { response.writeHead(403).end(); return; }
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
    // On phones the dish sheet shows an "Add a request" button first; it reveals the field.
    async function openDishNotes(p) {
      const trigger = p.locator('#dish-sheet .dish-notes-trigger');
      if (await trigger.count()) {
        await trigger.click();
        await p.waitForFunction(() => document.activeElement?.id === 'dish-notes');
      }
      return p.locator('#dish-sheet #dish-notes');
    }
    const errors = [];
    let apiMode = 'unconfigured';
    let securityMode = 'ready';
    let releaseApi;
    const apiRequests = [];
    await page.route('**/api/order-config', route => securityMode === 'unconfigured'
      ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Проверка безопасности пока не настроена.' }) })
      : route.fulfill({ contentType: 'application/json', body: JSON.stringify({ siteKey: 'mock-public-key' }) }));
    // No Cloudflare or Telegram traffic in UI tests; exercise widget lifecycle deterministically.
    await page.addInitScript(() => {
      let counter = 0;
      const widgets = new Map();
      window.securityAutoPass = true;
      window.securityResets = 0;
      window.securityTokens = [];
      window.turnstile = {
        render(node, options) {
          const id = String(++counter);
          const input = document.createElement('button');
          input.type = 'button'; input.textContent = 'Пройти тестовую проверку';
          const widget = { node, options, token: '' };
          const interactiveOnly = options.appearance === 'interaction-only';
          const interact = () => { input.hidden = false; options['before-interactive-callback']?.(); };
          const pass = () => {
            widget.token = 'mock-token-' + id + '-' + Math.random(); window.securityTokens.push(widget.token);
            input.hidden = interactiveOnly;
            options['after-interactive-callback']?.(); options.callback(widget.token);
          };
          widget.pass = pass; widget.interact = interact;
          input.onclick = pass; node.append(input); widgets.set(id, widget);
          if (window.securityAutoPass) pass(); else interact();
          window.expireSecurity = () => { widget.token = ''; options['expired-callback'](); if (!window.securityAutoPass) interact(); };
          window.failSecurity = code => { widget.token = ''; input.hidden = interactiveOnly; options['error-callback'](code); };
          window.securityRetry = options.retry;
          return id;
        },
        getResponse(id) { return widgets.get(id)?.token || ''; },
        reset(id) {
          window.securityResets++;
          const widget = widgets.get(id);
          if (widget) { widget.token = ''; if (window.securityAutoPass) widget.pass(); else widget.interact(); }
        },
        remove(id) { const widget = widgets.get(id); widget?.node.replaceChildren(); widgets.delete(id); },
      };
    });
    await page.route('**/api/orders', async route => {
      apiRequests.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() });
      if (apiMode === 'network-error') return route.abort('failed');
      if (apiMode === 'verification-failed' || apiMode === 'rate-limit') return route.fulfill({
        status: apiMode === 'rate-limit' ? 429 : 403, contentType: 'application/json',
        body: JSON.stringify({ message: apiMode === 'rate-limit' ? 'С этого контакта уже оформлено 3 заказа за 15 минут. Попробуйте позже.' : 'Проверка безопасности устарела. Повторите её.' }),
      });
      if (apiMode === 'duplicate') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        id: '36a16711-5482-465c-9a05-38d32bd2ae57', test: true, status: 'sent', duplicate: true, tracking_url: 'https://t.me/TestZakharFoodBot?start=order_' + 'a'.repeat(32),
        order: { ...route.request().postDataJSON(), wishes: 'Пожелания из сохранённого заказа' }, created_at: Date.parse('2026-12-02T10:00:00Z'),
      }) });
      if (apiMode === 'sent' || apiMode === 'held') {
        if (apiMode === 'held') await new Promise(resolve => { releaseApi = resolve; });
        else await new Promise(resolve => setTimeout(resolve, 150));
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: '36a16711-5482-465c-9a05-38d32bd2ae57', test: true, status: 'sent', tracking_url: 'https://t.me/TestZakharFoodBot?start=order_' + 'a'.repeat(32) }) });
      }
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Тестовая отправка пока не настроена.' }) });
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-02T10:00:00Z'));
    await page.goto(baseURL);
    await page.waitForFunction(() => document.querySelectorAll('.category-tab').length === 14 && !document.querySelector('#q').disabled);
    assert.equal(await page.locator('#catalog-error').isHidden(), true);
    assert.equal(await page.locator('.category-tab').count(), 14);
    assert.equal(await page.locator('.category-heading > .category-icon').count(), 14);
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    assert.deepEqual(await navigation.getByRole('link').allTextContents(), ['Меню', information.delivery.title]);
    assert.equal(await page.locator('.catalog-intro h1').evaluate(node => getComputedStyle(node).marginBottom), '0px');
    assert.equal(await page.locator('#catalog-page').isVisible(), true);
    assert.equal(await page.locator('.allergen-notice').isVisible(), false);
    await page.locator('#q').fill('Солянка');
    await navigation.getByRole('link', { name: information.delivery.title, exact: true }).click();
    await page.locator('#delivery-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').isVisible(), false);
    assert.deepEqual(await page.locator('#delivery-page .info-card>p').allTextContents(), information.delivery.paragraphs);
    assert.equal(await navigation.locator('[aria-current="page"]').innerText(), information.delivery.title);
    await page.locator('#delivery-page .allergen-notice').getByRole('button').click();
    assert.equal(await page.locator('.allergen-notice p').first().innerText(), information.allergens.disclaimer);
    await page.goBack();
    await page.locator('#catalog-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').inputValue(), 'Солянка');
    // "Вопросы" is hidden from the menu, but its page still opens by direct link.
    await page.evaluate(() => { location.hash = 'faq'; });
    await page.locator('#faq-page').waitFor({ state: 'visible' });
    assert.deepEqual(await page.locator('#faq-page .menu-information ol>li').allTextContents(), information.questions.items);
    assert.equal(await page.locator('#faq-page .allergen-notice').count(), 0);
    assert.equal(await navigation.locator('[aria-current="page"]').count(), 0);
    const languageButtons = page.locator('.language-switcher button');
    const languageState = () => page.evaluate(() => [document.documentElement.lang, localStorage.getItem('fd-language'),
      document.querySelector('.language-switcher [aria-pressed="true"]').textContent]);
    assert.deepEqual(await languageButtons.allTextContents(), ['РУ', 'EN']);
    assert.deepEqual(await languageState(), ['ru', null, 'РУ']);
    await languageButtons.nth(1).click();
    assert.deepEqual(await languageState(), ['en', 'en', 'EN']);
    await page.reload();
    assert.deepEqual(await page.locator('.site-nav a').allTextContents(), ['Menu', 'Delivery']);
    assert.deepEqual(await languageState(), ['en', 'en', 'EN']);
    await languageButtons.nth(0).click();
    assert.deepEqual(await languageState(), ['ru', 'ru', 'РУ']);
    // The theme switcher replaces the personal-account entry in the top-right corner.
    assert.equal(await page.locator('.account-link, #login-page').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'rushnik');
    const themeTrigger = page.locator('.site-header .theme-trigger');
    assert.equal(await themeTrigger.getAttribute('aria-label'), 'Тема оформления: Рушник');
    await themeTrigger.click();
    const themeOptions = page.locator('.theme-options button');
    assert.deepEqual(await themeOptions.allTextContents(), ['Рушник', 'Гжель', 'Хохлома']);
    assert.equal(await themeOptions.first().getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Хохлома', exact: true }).click();
    await page.locator('.theme-options').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'khokhloma');
    assert.equal(await page.evaluate(() => localStorage.getItem('fd-theme')), 'khokhloma');
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(26, 18, 16)');
    await page.waitForFunction(() => document.activeElement?.classList.contains('theme-trigger'));
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'khokhloma');
    assert.equal(await themeTrigger.getAttribute('aria-label'), 'Тема оформления: Хохлома');
    for (const width of [320, 414, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const trigger = await themeTrigger.boundingBox();
      assert.equal(trigger.width >= 44 && trigger.height >= 44, true);
      const innerRight = await page.locator('.site-header-inner').evaluate(node => node.getBoundingClientRect().right - parseFloat(getComputedStyle(node).paddingRight));
      assert.equal(Math.abs(trigger.x + trigger.width - innerRight) < 1, true);
    }
    // The removed Linen theme, still saved by earlier visitors, falls back to Rushnik.
    await page.evaluate(() => localStorage.setItem('fd-theme', 'len'));
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'rushnik');
    assert.equal(await themeTrigger.getAttribute('aria-label'), 'Тема оформления: Рушник');
    await page.evaluate(() => localStorage.removeItem('fd-theme'));
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'rushnik');
    await page.setViewportSize({ width: 414, height: 1000 });
    await navigation.getByRole('link', { name: 'Меню', exact: true }).click();
    await page.locator('#catalog-page').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('#q').disabled);
    async function expectScrollHeader(visible) {
      await page.waitForFunction(show => {
        const header = document.querySelector('.site-header').getBoundingClientRect();
        const controls = document.querySelector('.catalog-controls').getBoundingClientRect();
        return show
          ? Math.abs(header.top) < 1 && Math.abs(controls.top - header.bottom) < 1
          : header.bottom <= 1 && Math.abs(controls.top) < 1;
      }, visible);
    }
    for (const width of [414, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => scrollY === 0 && !document.querySelector('.site-header').classList.contains('is-scroll-hidden'));
      const sectionPosition = await page.locator('#category-soups').evaluate(node => node.getBoundingClientRect().top + scrollY);
      await page.mouse.move(width / 2, 700);
      await page.mouse.wheel(0, 1000);
      await expectScrollHeader(false);
      const beforeJitter = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, -2);
      await page.waitForFunction(y => scrollY < y, beforeJitter);
      assert.equal(await page.locator('.site-header').evaluate(node => node.getBoundingClientRect().bottom <= 1), true);
      await page.mouse.wheel(0, -160);
      await expectScrollHeader(true);
      assert.equal(await page.locator('#category-soups').evaluate(node => node.getBoundingClientRect().top + scrollY), sectionPosition);
      await page.mouse.wheel(0, 200);
      await expectScrollHeader(false);
      await page.locator('.category-tab[data-category="hot"]').click();
      await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'hot');
      await expectScrollHeader(false);
      await page.locator('.category-tab[data-category="soups"]').click();
      await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'soups');
      await expectScrollHeader(true);
      assert.equal(await page.locator('#category-title-soups').evaluate(node => node.getBoundingClientRect().top >= document.querySelector('.catalog-controls').getBoundingClientRect().bottom), true);
    }
    assert.equal(await page.locator('.category-prev').isVisible(), false);
    const tabsLeft=await page.locator('.category-tabs').evaluate(strip=>strip.getBoundingClientRect().left);
    assert.equal(tabsLeft,await page.locator('.category-nav').evaluate(nav=>nav.getBoundingClientRect().left));
    await page.locator('.category-tabs').evaluate(strip => {
      strip.scrollLeft=strip.querySelector('.category-tab:not([hidden])').offsetWidth/2;
    });
    await page.waitForFunction(() => document.querySelector('.category-tabs').scrollLeft > 2);
    assert.equal(await page.locator('.category-prev').isVisible(), false);
    await page.locator('.category-next').click();
    await page.locator('.category-prev').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.category-tabs').evaluate(strip=>strip.getBoundingClientRect().left),tabsLeft);
    assert.equal(await page.locator('.category-tab[aria-current]').getAttribute('data-category'), 'soups');
    await page.locator('.category-prev').click();
    await page.locator('.category-prev').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.category-prev').isVisible(), false);
    await page.locator('.category-tab[data-category="meat"]').click();
    await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'meat');
    await page.locator('.category-prev').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.category-prev').isEnabled(), true);
    await page.locator('.category-tab[data-category="soups"]').click();
    await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'soups');
    await page.locator('.category-prev').waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 414, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => scrollY === 0 && !document.querySelector('.site-header').classList.contains('is-scroll-hidden'));
    assert.equal(await page.locator('#count').isHidden(), true);
    if (await page.locator('#issues').count()) {
      await page.locator('#issues').check();
      assert.equal(await page.locator('#count').isHidden(), true);
      await page.locator('#issues').uncheck();
    }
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

    await page.locator('#q').fill('Борщ');
    const borschtResults = await page.locator('#search-results .product-card h2').allTextContents();
    assert.equal(borschtResults[0], 'Борщ');
    assert.equal(borschtResults.some(name => /п[ао]мпушки/i.test(name)), true);
    assert.equal(await page.locator('.category-nav').isHidden(), true);
    await page.locator('#q').fill('Творог');
    const cottageResults = await page.locator('#search-results .product-card').evaluateAll(cards => cards.map(card => card.dataset.productId));
    const searchMenu = JSON.parse(fs.readFileSync(path.join(root, 'output/menu_delivery/menu.json'), 'utf8'));
    const norm = text => text.toLowerCase().replaceAll('ё', 'е');
    const ranks = cottageResults.map(id => {
      const product = searchMenu.products.find(product => product.id === id);
      return norm(product.name).includes('творог') ? 0 : product.variants.some(v => norm(v.name).includes('творог')) ? 1 : 2;
    });
    assert.deepEqual(ranks, [...ranks].sort((a,b) => a-b));
    assert.equal(await page.locator('.product-card .variant-row').count(), 0);
    for (const [name, expected] of [['Борщ', '9,00 €'], ['Солянка', '11,00 €'], ['Блины с начинкой', 'от 1,00 €']]) {
      await page.locator('#q').fill(name);
      const card = page.locator('#search-results .product-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
      assert.equal((await card.locator('.catalog-card-price b').innerText()).replace(/\s/g, ' '), expected.replace(/\s/g, ' '));
      const summary = await card.locator('.catalog-card-summary').innerText();
      if (name === 'Солянка') assert.equal(summary, 'Говядина · Свинина');
      if (name === 'Блины с начинкой') assert.equal(summary, 'Капуста · Шпинат и сыр · Банан и шоколад · ещё 9');
      if (name === 'Борщ') assert.match(summary, /свёкла.*капуста/i);
      assert.equal(await card.locator('button').count(), 2);
      assert.equal(await card.locator('.product-add').getAttribute('aria-label'), (name === 'Борщ' ? 'Добавить в корзину: ' : 'Выбрать вариант: ') + name);
      assert.equal(await card.locator('.product-add').innerText(), '');
    }
    const clearSearch = page.getByRole('button', { name: 'Очистить поиск', exact: true });
    const clearBounds = await clearSearch.boundingBox();
    assert.equal(clearBounds.width >= 44 && clearBounds.height >= 44, true);
    assert.equal(await clearSearch.locator('.ui-icon').evaluate(icon => icon.getBoundingClientRect().width), 24);
    await clearSearch.click();
    assert.equal(await page.locator('#q').inputValue(), '');
    assert.equal(await page.locator('#q').evaluate(node => node === document.activeElement), true);
    assert.equal(await clearSearch.isHidden(), true);
    assert.equal(await page.locator('.category-nav').isVisible(), true);

    await page.locator('#q').fill('Окрошка');
    await page.getByRole('button', { name: 'Открыть блюдо: Окрошка', exact: true }).click();
    const okroshka = page.locator('#dish-sheet');
    assert.deepEqual(await okroshka.getByRole('radio').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').split(' — ')[0])), ['На квасе', 'На рассоле', 'На кефире']);
    for (const name of ['На квасе', 'На рассоле', 'На кефире']) {
      await okroshka.getByRole('radio', { name: new RegExp('^' + name + ' — ') }).check();
      assert.match(await okroshka.locator('.sheet-add').innerText(), /9,00/);
    }
    await okroshka.locator('.sheet-add').click();
    await page.locator('.order-button').click();
    assert.match(await page.locator('.cart-item').innerText(), /Окрошка\s+На кефире/);
    await page.locator('.cart-item button[data-delta="-1"]').click();
    await page.locator('.cart-return').click();

    async function add(name, quantity, variant = null) {
      await page.locator('#q').fill(name);
      assert.equal(await page.locator('#count').isVisible(), true);
      assert.match(await page.locator('#count').innerText(), /Найдено: \d+ \/ 304/);
      const card = page.locator('.grid > article').filter({ has: page.getByRole('heading', { name, exact: true }) }).first();
      await card.click();
      const sheet = page.locator('#dish-sheet');
      assert.equal(await page.locator('.order-button').isHidden(), true);
      assert.equal(await sheet.locator('.dish-description').isVisible(), true);
      const photo = sheet.locator('.dish-photo img');
      if (await card.locator('.dish-photo img').count()) {
        await photo.evaluate(image => image.decode());
        assert.equal(await photo.evaluate(image => image.naturalWidth > 0), true);
        assert.match(await photo.getAttribute('alt'), /пример подачи/);
      }
      assert.equal(await sheet.locator('.allergen-text:visible').count() > 0, true);
      if (variant !== null) await sheet.getByRole('radio').nth(variant).check();
      if (quantity > 1) {
        for (let i = 1; i < quantity; i++) await sheet.locator('.quantity-plus').click();
      }
      await sheet.locator('.sheet-add').click();
      await page.locator('.order-button').waitFor({ state: 'visible' });
      assert.equal(await card.locator('.cart-badge:visible').innerText(), String(quantity));
      const variantId = await card.locator('.cart-badge:visible').getAttribute('data-variant-id');
      await card.getByRole('button', { name: 'Открыть блюдо: ' + name, exact: true }).click();
      if (variant !== null) assert.equal(await sheet.getByRole('radio').nth(variant).getAttribute('data-state'), 'checked');
      if (variant !== null) await sheet.getByRole('radio').nth(variant).check();
      const insideBadge = sheet.locator(`.cart-badge[data-variant-id="${variantId}"]`);
      assert.equal(await insideBadge.innerText(), String(quantity));
      assert.equal(await insideBadge.getAttribute('aria-label'), `В корзине: ${quantity}`);
      assert.equal(await sheet.locator('.cart-badge:visible').count(), 1);
      assert.equal(await sheet.locator('#dish-quantity').innerText(), String(quantity));
      assert.match(await sheet.locator('.sheet-add').innerText(), /^Сохранить/);
      // Saving the existing total must not add the same portions twice.
      await sheet.locator('.sheet-add').click();
      assert.equal(await card.locator('.cart-badge:visible').innerText(), String(quantity));
      await card.click();
      if (variant !== null) {
        await sheet.getByRole('radio').nth(0).check();
        assert.equal(await sheet.locator('#dish-quantity').innerText(), '1');
        await sheet.getByRole('radio').nth(variant).check();
      }
      assert.equal(await sheet.locator('#dish-quantity').innerText(), String(quantity));
      await sheet.locator('.quantity-plus').click();
      assert.equal(await sheet.locator('#dish-quantity').innerText(), String(quantity + 1));
      assert.equal(await insideBadge.innerText(), String(quantity));
      if (name === 'Солянка') {
        const viewport = page.viewportSize();
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          assert.equal(await insideBadge.isVisible(), true);
          const badgeBounds = await insideBadge.boundingBox();
          const priceBounds = await insideBadge.locator('..').boundingBox();
          assert.equal(badgeBounds.x >= priceBounds.x && badgeBounds.x + badgeBounds.width <= priceBounds.x + priceBounds.width + 1, true);
          assert.equal(await sheet.evaluate(node => node.scrollWidth > node.clientWidth), false);
          await fs.promises.mkdir(path.join(root, '.local'), { recursive: true });
          await page.screenshot({ path: path.join(root, '.local', `dish-basket-badge-${width}.png`) });
        }
        await page.setViewportSize(viewport);
      }
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'hidden' });
    }

    await add('Солянка', 2, 1);
    await add('Пюре', 1);
    assert.match(await page.locator('.order-button').innerText(), /31,50/);
    await navigation.getByRole('link', { name: information.delivery.title, exact: true }).click();
    await page.locator('#delivery-page').waitFor({ state: 'visible' });
    assert.match(await page.locator('.order-button').innerText(), /31,50/);
    await navigation.getByRole('link', { name: 'Меню', exact: true }).click();
    await page.locator('#catalog-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').inputValue(), 'Пюре');
    await page.locator('.order-button').click();
    const order = page.locator('#order-sheet');
    assert.equal(await order.locator('.cart-item').filter({ has: page.getByRole('heading', { name: 'Солянка', exact: true }) }).locator('.dish-photo img').count(), 1);
    for (const image of await order.locator('.dish-photo img').all()) {
      await image.evaluate(node => node.decode());
      assert.equal(await image.evaluate(node => node.naturalWidth > 0), true);
    }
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
    const deliveryAddress = order.getByLabel('Куда доставить', { exact: true });
    assert.match(await order.locator('.checkout-submit').innerText(), /22,00/);
    const customerName = order.getByLabel('Как к вам обращаться', { exact: true });
    const customerContact = order.getByLabel('Телефон или Telegram', { exact: true });
    assert.equal(await order.locator('.delivery-days [role="radio"][aria-checked="true"]').count(), 0);
    assert.equal(await order.locator('.checkout-error').count(), 0);
    assert.equal(await customerName.getAttribute('aria-invalid'), null);
    assert.equal(await customerContact.getAttribute('aria-invalid'), null);
    assert.equal(await deliveryAddress.getAttribute('aria-invalid'), null);
    await deliveryAddress.fill('Atlantis');
    await customerName.click();
    assert.equal(await order.locator('.checkout-error').count(), 0);
    await deliveryAddress.fill('');
    await page.evaluate(() => {
      window.invalidCheckoutRequests = 0;
      window.nativeValidationEvents = 0;
      window.addEventListener('menu:checkout', () => window.invalidCheckoutRequests++);
      document.addEventListener('invalid', () => window.nativeValidationEvents++, true);
    });
    await order.locator('.checkout-submit').click();
    assert.equal(await customerName.getAttribute('required'), null);
    assert.equal(await order.locator('#name-error').count(), 0);
    assert.equal(await order.locator('#contact-error').innerText(), 'Укажите телефон или Telegram для связи.');
    await page.waitForFunction(() => document.activeElement?.id === 'customer-contact');
    await customerContact.fill('неверный контакт');
    await order.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.activeElement?.id === 'customer-contact');
    assert.match(await order.locator('#contact-error').innerText(), /номер телефона/);
    await customerContact.fill('+357 (99) 123-456');
    assert.equal(await order.locator('#contact-error').count(), 0);
    assert.equal(await order.locator('#address-error').innerText(), 'Укажите адрес доставки.');
    assert.equal(await deliveryAddress.getAttribute('aria-invalid'), 'true');
    assert.equal(await order.locator('#payment-error').innerText(), 'Выберите способ оплаты.');
    assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), 0);
    for (const [address, city, fee] of [['Кити, Main 5', 'Ларнака', '4,00'], ['Kiti, Main 5', 'Ларнака', '4,00'], ['Κίτι, Main 5', 'Ларнака', '4,00'], ['Пейя, Main 5', 'Пафос', '5,00']]) {
      await deliveryAddress.fill(address);
      assert.equal(await order.locator('#address-error').count(), 0);
      assert.equal(await order.locator('.address-delivery-label').innerText(), 'Доставка · ' + city);
      assert.equal((await order.locator('.address-delivery-price').innerText()).includes(fee), true);
    }
    await order.getByLabel('Куда доставить', { exact: true }).fill('Ларнака, Main 5, квартира 3');
    await order.locator('#address-error').waitFor({ state: 'hidden' });
    await order.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.activeElement?.id === 'day-2026-12-03');
    assert.equal(await order.locator('#date-error').innerText(), 'Выберите день доставки.');
    assert.equal(await order.locator('.delivery-days [role="radio"][aria-checked="true"]').count(), 0);
    assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), 0);
    await order.locator('.delivery-day').nth(2).click();
    assert.equal(await order.locator('#date-error').count(), 0);
    await order.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.activeElement?.id === 'payment-revolut');
    assert.equal(await order.getByRole('radiogroup', { name: 'Способ оплаты' }).getAttribute('aria-describedby'), 'payment-error');
    assert.equal(await order.locator('.payment-options #payment-error').isVisible(), true);
    const paymentErrorBounds = await order.locator('#payment-error').boundingBox();
    const contentBounds = await order.locator('.order-content').boundingBox();
    assert.equal(paymentErrorBounds.y >= contentBounds.y && paymentErrorBounds.y + paymentErrorBounds.height <= contentBounds.y + contentBounds.height, true);
    assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), 0);
    assert.equal(await page.evaluate(() => window.nativeValidationEvents), 0);
    assert.equal(await order.getByLabel('Инструкции для курьера', { exact: true }).count(), 0);
    assert.equal(await order.locator('.delivery-day').count(), 5);
    assert.equal(await order.locator('.delivery-day').first().textContent(), 'чт3дек');
    assert.equal(await order.locator('input[name="delivery-period"]').count(), 0);
    assert.equal(await order.locator('.delivery-time-notice').innerText(), 'Доставка во второй половине дня. Точное время согласуем с вами');
    await order.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    await order.locator('#payment-error').waitFor({ state: 'hidden' });
    await order.getByLabel('Пожелания', { exact: true }).fill('Отдельный пакет');
    assert.match(await order.locator('.checkout-submit').innerText(), /26,00/);
    await order.getByRole('button', { name: 'Назад', exact: true }).click();
    await order.getByRole('button', { name: /Продолжить/ }).click();
    assert.equal(await order.getByLabel('Пожелания', { exact: true }).inputValue(), 'Отдельный пакет');
    assert.equal(await order.locator('#day-2026-12-05').getAttribute('aria-checked'), 'true');
    assert.equal(await order.locator('.delivery-time-notice').isVisible(), true);
    await page.evaluate(() => window.addEventListener('menu:checkout', event => { window.checkoutResult = event.detail; }));
    await order.locator('.checkout-submit').click();
    const result = await page.evaluate(() => window.checkoutResult);
    assert.equal(result.total_minor, 2600);
    assert.equal(result.delivery_date, '2026-12-05');
    assert.equal(result.delivery_time_note, 'Доставка во второй половине дня. Точное время согласуем с вами');
    assert.equal('delivery_period' in result, false);
    assert.equal(result.courier_instructions, '');
    assert.equal(result.payment, 'cash');
    assert.deepEqual(result.customer, { name: '', contact: { type: 'phone', value: '+35799123456' } });
    assert.equal(await customerContact.inputValue(), '+357 (99) 123-456');
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('пока не настроена'));
    assert.equal(await order.locator('.checkout-message').getAttribute('role'), 'alert');

    // Usernames without @ work too; normalize on blur so typing and pasting stay natural.
    for (const contact of [' @guest_customer ', 'https://t.me/guest_customer/', 'guest_customer']) {
      await customerContact.fill(contact);
      await customerName.click();
      assert.equal(await customerContact.inputValue(), '@guest_customer');
      await order.locator('.checkout-submit').click();
      assert.deepEqual(await page.evaluate(() => window.checkoutResult.customer.contact), { type: 'telegram', value: '@guest_customer' });
    }
    await customerContact.fill('');
    await customerContact.pressSequentially('zakharlobanov');
    assert.equal(await customerContact.inputValue(), 'zakharlobanov');
    await customerContact.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.checkoutResult.customer.contact), { type: 'telegram', value: '@zakharlobanov' });
    await customerName.click();
    assert.equal(await customerContact.inputValue(), '@zakharlobanov');
    const validRequests = await page.evaluate(() => window.invalidCheckoutRequests);
    for (const contact of ['@', '123', 'https://example.com/guest_customer', 'https://t.me/+invite', '99123456 garbage', '<script>alert(1)</script>', ...['<', '>', '"', "'", '`', '&', '\u200b', '\u202e'].map(char => '@guest' + char + '_customer')]) {
      await customerContact.fill(contact);
      await order.locator('.checkout-submit').click();
      assert.equal(await customerContact.getAttribute('aria-invalid'), 'true');
      assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), validRequests);
    }
    await customerContact.fill('@guest_customer');
    assert.equal(await order.locator('#contact-error').count(), 0);
    await order.getByRole('button', { name: 'Назад', exact: true }).click();
    await order.getByRole('button', { name: /Продолжить/ }).click();
    assert.equal(await customerContact.inputValue(), '@guest_customer');
    assert.equal(await order.locator('.checkout-error').count(), 0);

    for (const width of [320, 414, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await order.evaluate(node => node.scrollWidth > node.clientWidth), false);
    }
    await page.keyboard.press('Escape');
    await page.locator('.order-button').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.activeElement === document.querySelector('.order-button'));
    await page.locator('#q').fill('');
    await page.locator('#category-hot').waitFor({ state: 'visible' });
    await page.locator('#category-hot').evaluate(section => {
      window.scrollTo(0, section.getBoundingClientRect().top + scrollY - document.querySelector('.catalog-controls').offsetHeight - 16);
    });
    await page.waitForFunction(() => document.querySelector('.category-tab[aria-current]')?.dataset.category === 'hot');
    await page.waitForFunction(() => Math.abs(document.querySelector('.catalog-controls').getBoundingClientRect().top - Math.max(0, document.querySelector('.site-header').getBoundingClientRect().bottom)) < 1);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'output/menu_delivery/menu.json'), 'utf8'));
    assert.equal(data.products.length, 304);
    assert.equal(data.products.every(product => product.description.length <= 120), true);
    // The editable index references the only CSS/JS files and canonical SVGs.
    assert.equal(/<style|<script(?![^>]*\bsrc=)/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), false);
    if (await page.locator('#menu-stats').count()) {
      assert.match(await page.locator('#menu-stats').innerText(), /304 блюд · 348 вариантов покупки · 14 категорий/);
    }
    assert.equal(await page.locator('link[rel="stylesheet"]').count(), 1);
    assert.equal(await page.locator('script[src]').count(), 1);
    const expectedIcons = data.categories.map(category => `${baseURL}/output/menu_delivery/${category.icon_svg}`).sort();
    assert.deepEqual(await page.locator('.category-heading > .category-icon').evaluateAll(icons => icons.map(icon => icon.style.getPropertyValue('--icon').match(/url\("(.+)"\)/)[1]).sort()), expectedIcons);
    assert.deepEqual(errors, []);
    // Removing optional review controls and header statistics must not stop startup.
    const minimalHTML = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8')
      .replace(/<input\b[^>]*id="issues"[^>]*>/g, '')
      .replace(/<p\b[^>]*id="menu-stats"[^>]*>.*?<\/p>/gs, '');
    await page.route('**/index.html', route => route.fulfill({ contentType: 'text/html', body: minimalHTML }));
    // The basket is saved between visits; this part starts with an empty one.
    await page.evaluate(() => localStorage.removeItem('fd-basket-v1'));
    await page.goto(`${baseURL}/index.html`);
    await page.waitForFunction(() => !document.querySelector('#q').disabled);
    assert.equal(await page.locator('#issues, #menu-stats').count(), 0);
    assert.equal(await page.locator('#catalog-error').isHidden(), true);
    await page.locator('#q').fill('Солянка');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    await page.locator('#dish-sheet').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#dish-sheet [data-slot="sheet-title"]').innerText(), 'Солянка');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => !!document.activeElement.closest('#dish-sheet')), true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть блюдо: Солянка');
    // Desktop keeps the always-open requests field; phones get the button instead.
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.getByLabel('Пожелания к блюду', { exact: true }).isVisible(), true);
    assert.equal(await page.locator('#dish-sheet .dish-notes-trigger').count(), 0);
    // A dish already in the basket can be removed with (−) from its sheet.
    assert.equal(await page.locator('#dish-sheet .quantity-minus').isDisabled(), true);
    await page.getByLabel('Пожелания к блюду', { exact: true }).fill('Погорячее');
    await page.locator('#dish-sheet .sheet-add').click();
    await page.locator('#dish-sheet').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.locator('#dish-quantity').innerText(), '1');
    // The saved request is visible in the sheet and can be edited or deleted there.
    const savedNote = page.locator('#dish-sheet .saved-note');
    assert.equal(await savedNote.locator('.saved-note-text').innerText(), 'Пожелание: Погорячее');
    await savedNote.getByRole('button', { name: 'Изменить пожелание', exact: true }).click();
    await savedNote.getByLabel('Пожелания к блюду', { exact: true }).fill('Отменить');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#dish-sheet').isVisible(), true);
    assert.equal(await savedNote.locator('.saved-note-text').innerText(), 'Пожелание: Погорячее');
    await savedNote.getByRole('button', { name: 'Изменить пожелание', exact: true }).click();
    await savedNote.getByLabel('Пожелания к блюду', { exact: true }).fill('Очень горячо');
    await savedNote.getByRole('button', { name: 'Сохранить', exact: true }).click();
    assert.equal(await savedNote.locator('.saved-note-text').innerText(), 'Пожелание: Очень горячо');
    await savedNote.getByRole('button', { name: 'Удалить пожелание', exact: true }).click();
    assert.equal(await savedNote.count(), 0);
    await page.locator('#dish-sheet .quantity-minus').click();
    assert.equal(await page.locator('#dish-quantity').innerText(), '0');
    assert.equal(await page.locator('#dish-sheet .quantity-minus').isDisabled(), true);
    assert.equal(await page.locator('#dish-sheet .sheet-add').innerText(), 'Удалить из корзины');
    await page.locator('#dish-sheet .quantity-plus').click();
    assert.match(await page.locator('#dish-sheet .sheet-add').innerText(), /^Сохранить/);
    await page.locator('#dish-sheet .quantity-minus').click();
    await page.locator('#dish-sheet .sheet-add').click();
    await page.locator('#dish-sheet').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.cart-badge:visible').count(), 0);
    assert.equal(await page.locator('.order-button').isHidden(), true);
    await page.setViewportSize({ width: 414, height: 1000 });
    // Same option and trimmed wishes merge; different wishes stay separate.
    for (const [index, notes] of [' без лука ', 'без лука', 'Соус отдельно'].entries()) {
      await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
      assert.equal(await page.locator('#dish-quantity').innerText(), String(Math.max(1, index)));
      assert.equal(await page.locator('#dish-sheet .quantity-minus').isDisabled(), index === 0);
      assert.equal(await page.locator('#dish-sheet .quantity-plus').isVisible(), true);
      assert.equal(await page.locator('#dish-sheet #dish-notes').count(), 0);
      // Saved requests show in the sheet; a new one only for added portions.
      assert.equal(await page.getByRole('button', { name: 'Добавить пожелание к блюду', exact: true }).isVisible(), !index);
      assert.equal(await page.locator('#dish-sheet .saved-note').count(), index ? 1 : 0);
      if (index) {
        assert.equal(await page.locator('#dish-sheet .saved-note-text').innerText(), 'Пожелание: без лука');
        assert.match(await page.locator('#dish-sheet .dish-notes-hint').innerText(), /увеличьте количество/);
      }
      const insideBadges = page.locator('#dish-sheet .cart-badge:visible');
      assert.equal(await insideBadges.count(), index ? 1 : 0);
      if (index) assert.equal(await insideBadges.innerText(), String(index));
      if (index) await page.locator('#dish-sheet .quantity-plus').click();
      await (await openDishNotes(page)).fill(notes);
      if (!index) {
        await page.getByLabel('Пожелания к блюду').press('Tab');
        assert.equal(await page.locator('#dish-sheet .quantity-plus').evaluate(node => node === document.activeElement), true);
      }
      await page.locator('#dish-sheet .sheet-add').click();
      await page.locator('.order-button').waitFor({ state: 'visible' });
    }
    assert.equal(await page.locator('.cart-badge:visible').innerText(), '3');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.locator('#dish-quantity').innerText(), '3');
    await page.locator('#dish-sheet .quantity-minus').click();
    await page.locator('#dish-sheet .sheet-add').click();
    assert.equal(await page.locator('.cart-badge:visible').innerText(), '2');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.locator('#dish-quantity').innerText(), '2');
    await page.locator('#dish-sheet .quantity-plus').click();
    await (await openDishNotes(page)).fill('Соус отдельно');
    await page.locator('#dish-sheet .sheet-add').click();
    await page.locator('.order-button').click();
    assert.equal(await page.locator('.cart-item').count(), 2);
    // Editing notes updates existing portions; equal variant + notes merge safely.
    const noteRows = page.locator('.cart-item');
    await noteRows.first().getByRole('button', { name: 'Изменить', exact: true }).click();
    assert.match(await noteRows.first().locator('.cart-notes-hint').innerText(), /2 шт/);
    assert.equal(await page.locator('.cart-continue').isDisabled(), true);
    await noteRows.first().getByLabel('Пожелания к блюду', { exact: true }).fill('Не сохранять');
    await noteRows.first().getByRole('button', { name: 'Отмена', exact: true }).click();
    assert.match(await noteRows.first().locator('.cart-notes-text').innerText(), /без лука/);
    await noteRows.first().getByRole('button', { name: 'Изменить', exact: true }).click();
    await noteRows.first().getByLabel('Пожелания к блюду', { exact: true }).fill('Отменить через Escape');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#order-sheet').isVisible(), true);
    assert.equal(await noteRows.first().locator('.cart-notes-editor').count(), 0);
    assert.match(await noteRows.first().locator('.cart-notes-text').innerText(), /без лука/);
    await noteRows.first().getByRole('button', { name: 'Изменить', exact: true }).click();
    await noteRows.first().getByRole('button', { name: 'Удалить пожелание', exact: true }).click();
    assert.equal(await noteRows.first().locator('.cart-notes-text').count(), 0);
    await noteRows.first().getByRole('button', { name: 'Добавить пожелание', exact: true }).click();
    await noteRows.first().getByLabel('Пожелания к блюду', { exact: true }).fill('  Без соли  ');
    await noteRows.first().getByRole('button', { name: 'Сохранить', exact: true }).click();
    assert.equal(await noteRows.first().locator('.cart-stepper output').innerText(), '2');
    assert.equal(await noteRows.count(), 2);
    await noteRows.last().getByRole('button', { name: 'Изменить', exact: true }).click();
    await noteRows.last().getByLabel('Пожелания к блюду', { exact: true }).fill('Без соли');
    await noteRows.last().getByRole('button', { name: 'Сохранить', exact: true }).click();
    assert.equal(await noteRows.count(), 1);
    assert.equal(await noteRows.locator('.cart-stepper output').innerText(), '3');
    assert.match(await page.locator('.cart-subtotal').innerText(), /33,00/);
    await page.waitForFunction(() => document.activeElement?.classList.contains('cart-notes-trigger'));
    await noteRows.getByRole('button', { name: 'Изменить', exact: true }).click();
    await noteRows.getByLabel('Пожелания к блюду', { exact: true }).fill('без лука');
    await noteRows.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await noteRows.locator('button[data-delta="-1"]').click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.locator('#dish-sheet .cart-badge:visible').innerText(), '2');
    await page.locator('#dish-sheet .quantity-plus').click();
    await (await openDishNotes(page)).fill('Соус отдельно');
    await page.locator('#dish-sheet .sheet-add').click();
    await page.locator('.order-button').click();
    await page.locator('.cart-continue').click();
    await page.getByLabel('Как к вам обращаться', { exact: true }).fill('Борис');
    await page.locator('.delivery-day').first().click();
    await page.getByLabel('Телефон или Telegram', { exact: true }).fill('@guest_customer');
    await page.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    const addressField = page.getByLabel('Куда доставить', { exact: true });
    await addressField.fill('Atlantis, Main 5');
    await page.locator('.checkout-submit').click();
    assert.equal(await addressField.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#address-error').innerText(), /Укажите населённый пункт или ближайший город/);
    await addressField.fill('Ларнака');
    await page.locator('.checkout-submit').click();
    assert.equal(await addressField.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#address-error').innerText(), /Добавьте улицу/);
    await addressField.fill('Ларнака, Main 5');
    await page.evaluate(() => window.addEventListener('menu:checkout', event => { window.checkoutResult = event.detail; }));
    await page.locator('.checkout-submit').click();
    const withNotes = await page.evaluate(() => window.checkoutResult);
    assert.equal(withNotes.total_minor, 3700);
    assert.deepEqual(withNotes.items.map(item => [item.quantity, item.notes]), [[2, 'без лука'], [1, 'Соус отдельно']]);
    await page.waitForFunction(() => !document.querySelector('.checkout-submit').disabled);
    await page.getByLabel('Пожелания', { exact: true }).fill('Позвонить в Telegram');
    const beforeSecurity = apiRequests.length;
    await page.evaluate(() => { window.securityAutoPass = false; window.expireSecurity(); });
    await page.locator('.checkout-submit').click();
    assert.match(await page.locator('.checkout-message').innerText(), /Пройдите проверку безопасности/);
    assert.equal(apiRequests.length, beforeSecurity);
    await page.waitForFunction(() => document.activeElement?.classList.contains('checkout-security'));
    await page.evaluate(() => window.failSecurity());
    await page.getByRole('button', { name: 'Повторить проверку', exact: true }).click();
    await page.getByRole('button', { name: 'Пройти тестовую проверку', exact: true }).click();
    apiMode = 'verification-failed';
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('устарела'));
    const usedToken = apiRequests.at(-1).body.turnstile_token;
    await page.getByRole('button', { name: 'Пройти тестовую проверку', exact: true }).click();
    apiMode = 'rate-limit';
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('3 заказа за 15 минут'));
    assert.notEqual(apiRequests.at(-1).body.turnstile_token, usedToken);
    assert.equal(await page.getByLabel('Куда доставить', { exact: true }).inputValue(), 'Ларнака, Main 5');
    assert.equal(await page.locator('.cart-item').count(), 2);
    assert.equal(await page.locator('#order-confirmation').count(), 0);
    await page.evaluate(() => { window.securityAutoPass = true; });
    await page.getByRole('button', { name: 'Назад', exact: true }).click();
    securityMode = 'unconfigured';
    await page.locator('.cart-continue').click();
    await page.waitForFunction(() => document.querySelector('.checkout-security').textContent.includes('пока не настроена'));
    const beforeUnconfigured = apiRequests.length;
    await page.locator('.checkout-submit').click();
    assert.equal(apiRequests.length, beforeUnconfigured);
    securityMode = 'ready';
    await page.getByRole('button', { name: 'Повторить проверку', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.checkout-security').textContent.includes('Проверка пройдена'));
    apiMode = 'network-error';
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('Не удалось подтвердить отправку'));
    const retryKey = apiRequests.at(-1).key;
    assert.equal(await page.getByLabel('Куда доставить', { exact: true }).inputValue(), 'Ларнака, Main 5');
    assert.equal(await page.getByLabel('Пожелания', { exact: true }).inputValue(), 'Позвонить в Telegram');
    assert.equal(await page.locator('.cart-item').count(), 2);
    assert.equal(await page.locator('#order-confirmation').count(), 0);
    apiMode = 'sent';
    const beforeSending = apiRequests.length;
    await page.locator('.checkout-submit').evaluate(button => { button.click(); button.click(); });
    assert.equal(await page.locator('.checkout-submit').isDisabled(), true);
    const confirmation = page.getByRole('dialog', { name: 'Заказ отправлен', exact: true });
    await confirmation.waitFor({ state: 'visible' });
    const tracking = confirmation.getByRole('link', { name: 'ОТСЛЕЖИВАТЬ В TELEGRAM', exact: true });
    assert.equal(await tracking.getAttribute('href'), 'https://t.me/TestZakharFoodBot?start=order_' + 'a'.repeat(32));
    assert.equal(await tracking.getAttribute('target'), '_blank');
    await page.locator('#order-sheet').waitFor({ state: 'hidden' });
    assert.equal(apiRequests.length, beforeSending + 1);
    assert.equal(apiRequests.at(-1).key, retryKey);
    assert.equal(await page.locator('.order-button').isHidden(), true);
    assert.equal(await page.locator('.cart-badge:visible').count(), 0);
    assert.equal(await confirmation.locator('.confirmation-item').count(), 2);
    for (const text of ['Борис', '@guest_customer', 'Ларнака, Main 5', 'Позвонить в Telegram', 'без лука', 'Соус отдельно', '37,00', '3 л', 'Наличные курьеру']) {
      assert.equal((await confirmation.innerText()).includes(text), true, text);
    }
    assert.match(await confirmation.locator('#confirmation-items-title').innerText(), /^Номер заказа № \d{6}$/);
    assert.equal((await confirmation.innerText()).includes('36a16711-5482-465c-9a05-38d32bd2ae57'), false);
    assert.equal((await confirmation.innerText()).includes('Тестовый заказ отправлен в Telegram'), false);
    assert.equal((await confirmation.innerText()).includes('Инструкции для курьера'), false);
    await page.waitForFunction(() => document.activeElement?.classList.contains('confirmation-title'));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => !!document.activeElement?.closest('#order-confirmation')), true);
    for (const width of [320, 414, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await confirmation.evaluate(node => node.scrollWidth > node.clientWidth), false);
      const bounds = await confirmation.boundingBox();
      assert.equal(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 1000, true);
      const footer = await confirmation.locator('.confirmation-footer').boundingBox();
      const trackingBounds = await tracking.boundingBox();
      assert.equal(trackingBounds.height >= 44, true);
      assert.equal(trackingBounds.width > footer.width * 0.8, true);
      assert.equal(trackingBounds.y >= 0 && trackingBounds.y + trackingBounds.height <= 1000, true);
      await fs.promises.mkdir(path.join(root, '.local'), { recursive: true });
      await page.screenshot({ path: path.join(root, '.local', `order-tracking-${width}.png`) });
      assert.equal(footer.y >= 0 && footer.y + footer.height <= 1000, true);
      const itemLayout = await confirmation.locator('.confirmation-item').first().evaluate(item => ({
        headingBottom: item.querySelector('.confirmation-item-heading').getBoundingClientRect().bottom,
        metaTop: item.querySelector('.confirmation-item-meta').getBoundingClientRect().top,
      }));
      assert.equal(itemLayout.metaTop >= itemLayout.headingBottom, true);
    }
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.sharedReceipt = data; } });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedReceipt = text; } } });
    });
    await confirmation.getByRole('button', { name: 'Поделиться', exact: true }).click();
    const shared = await page.evaluate(() => window.sharedReceipt);
    assert.match(shared.text, /ТЕСТОВЫЙ ЗАКАЗ ОТПРАВЛЕН/);
    const displayedNumber = (await confirmation.locator('#confirmation-items-title').innerText()).match(/\d{6}/)[0];
    assert.equal(shared.title, 'Заказ № ' + displayedNumber);
    assert.equal(shared.text.includes('№ ' + displayedNumber), true);
    for (const text of ['Солянка', '× 2', '× 1', '37,00', '3 л', 'Борис', '@guest_customer', 'Ларнака, Main 5', 'Позвонить в Telegram', 'без лука', 'Соус отдельно']) assert.equal(shared.text.includes(text), true, text);
    assert.equal('url' in shared, false);
    await page.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); });
    await confirmation.getByRole('button', { name: 'Поделиться', exact: true }).click();
    assert.equal(await page.evaluate(() => window.copiedReceipt), shared.text);
    assert.match(await confirmation.getByRole('status').innerText(), /скопированы/);
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new DOMException('Denied', 'NotAllowedError'); }; });
    await confirmation.getByRole('button', { name: 'Поделиться', exact: true }).click();
    const copyField = confirmation.getByLabel('Детали заказа для копирования', { exact: true });
    assert.equal(await copyField.inputValue(), shared.text);
    assert.equal(await copyField.getAttribute('readonly'), '');
    await page.evaluate(() => {
      window.copiedReceipt = '';
      Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Cancelled', 'AbortError'); } });
    });
    await confirmation.getByRole('button', { name: 'Поделиться', exact: true }).click();
    assert.equal(await page.evaluate(() => window.copiedReceipt), '');
    await confirmation.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await confirmation.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть блюдо: Солянка');
    await page.setViewportSize({ width: 414, height: 1000 });
    await add('Солянка', 1);
    await page.locator('.order-button').click();
    await page.locator('.cart-continue').click();
    for (const name of ['Как к вам обращаться', 'Телефон или Telegram', 'Куда доставить', 'Пожелания']) assert.equal(await page.getByLabel(name, { exact: true }).inputValue(), '');
    assert.equal(await page.locator('.payment-options [role="radio"][data-state="checked"]').count(), 0);
    assert.equal(await page.locator('.delivery-days [role="radio"][aria-checked="true"]').count(), 0);
    assert.equal(await page.locator('.checkout-error').count(), 0);
    await page.getByLabel('Как к вам обращаться', { exact: true }).fill('Новый клиент');
    await page.locator('.delivery-day').first().click();
    await page.getByLabel('Телефон или Telegram', { exact: true }).fill('+357 99 000 000');
    await page.getByLabel('Куда доставить', { exact: true }).fill('Пафос, Main 8');
    await page.getByRole('radio', { name: 'Револют', exact: true }).check();
    apiMode = 'held';
    await page.locator('.checkout-submit').click();
    while (!releaseApi) await new Promise(resolve => setTimeout(resolve, 10));
    await page.keyboard.press('Escape');
    await page.locator('#order-sheet').waitFor({ state: 'hidden' });
    // Items added during the request are not part of the sent snapshot and must survive.
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    await page.locator('#dish-sheet .quantity-plus').click();
    await page.locator('#dish-sheet .sheet-add').click();
    releaseApi();
    await confirmation.waitFor({ state: 'visible' });
    assert.notEqual(apiRequests.at(-1).key, retryKey);
    assert.equal(await confirmation.locator('.confirmation-item').count(), 1);
    assert.equal((await confirmation.innerText()).includes('Новый клиент'), true);
    assert.equal((await confirmation.innerText()).includes('Пафос, Main 8'), true);
    assert.equal((await confirmation.innerText()).includes('Револют · перевод не проверен'), true);
    assert.equal((await confirmation.innerText()).includes('Позвонить в Telegram'), false);
    await page.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement === document.querySelector('.order-button'));
    assert.equal(await page.locator('.cart-badge:visible').innerText(), '1');
    await page.locator('.order-button').click();
    await page.locator('.cart-item button[data-delta="-1"]').click();
    assert.equal(await page.locator('.cart-empty').isVisible(), true);
    assert.equal(await page.locator('.cart-continue').count(), 0);
    await page.locator('.cart-return').click();
    assert.equal(await page.locator('.order-button').isHidden(), true);
    assert.equal(await page.locator('.cart-badge:visible').count(), 0);
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть блюдо: Солянка');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    assert.equal(await page.locator('#dish-sheet .cart-badge:visible').count(), 0);
    await page.locator('#dish-sheet').waitFor({ state: 'visible' });
    await page.mouse.click(5, 5);
    await page.locator('#dish-sheet').waitFor({ state: 'hidden' });
    // A repeat submitted after a real page reload displays the saved receipt.
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('.category-tab').length === 14 && !document.querySelector('#q').disabled);
    await add('Солянка', 1);
    await page.locator('.order-button').click();
    await page.locator('.cart-continue').click();
    await page.getByLabel('Как к вам обращаться', { exact: true }).fill('Борис');
    await page.getByLabel('Телефон или Telegram', { exact: true }).fill('@guest_customer');
    await page.getByLabel('Куда доставить', { exact: true }).fill('Ларнака, Main 5');
    await page.locator('.delivery-day').first().click();
    await page.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    apiMode = 'duplicate';
    await page.locator('.checkout-submit').click();
    await confirmation.waitFor({ state: 'visible' });
    assert.match(await confirmation.locator('.confirmation-duplicate').innerText(), /Такой заказ уже был отправлен/);
    assert.equal((await confirmation.innerText()).includes('Пожелания из сохранённого заказа'), true);
    assert.equal(await page.locator('.order-button').isHidden(), true);
    await confirmation.getByRole('button', { name: 'Закрыть', exact: true }).click();
    assert.deepEqual(errors, []);
    // Native mobile gestures: dismiss only a dish sheet pulled down from the top.
    const mobile = await browser.newPage({
      viewport: { width: 414, height: 1000 }, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce',
    });
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.route('**/api/orders', route => route.abort());
    const touch = await mobile.context().newCDPSession(mobile);
    async function swipe(locator, dx, dy, { duration = 400, cancel = false } = {}) {
      const box = await locator.boundingBox();
      assert.ok(box);
      const x = box.x + Math.min(70, box.width / 2);
      const y = box.y + Math.min(20, box.height / 2);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      for (let step = 1; step <= 8; step++) {
        await new Promise(resolve => setTimeout(resolve, duration / 8));
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x: x + dx * step / 8, y: y + dy * step / 8, id: 1 }],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
    }
    async function openMobileDish(name) {
      await mobile.locator('#q').fill(name);
      await mobile.getByRole('button', { name: 'Открыть блюдо: ' + name, exact: true }).tap();
      await mobile.locator('#dish-sheet').waitFor({ state: 'visible' });
    }
    await mobile.goto(baseURL);
    await mobile.waitForFunction(() => !document.querySelector('#q').disabled);
    const mobileSheet = mobile.locator('#dish-sheet');
    await openMobileDish('Борщ');
    assert.equal(await mobileSheet.locator('#dish-notes').count(), 0);
    const mobileNotes = await openDishNotes(mobile);
    assert.equal(await mobileNotes.getAttribute('enterkeyhint'), 'next');
    await mobileNotes.fill('Без лука');
    await mobileNotes.press('Enter');
    assert.equal(await mobileSheet.locator('.quantity-plus').evaluate(node => node === document.activeElement), true);
    assert.equal(await mobileNotes.inputValue(), 'Без лука');
    assert.equal(await mobileSheet.locator('#dish-quantity').innerText(), '1');
    assert.equal(await mobile.locator('.order-button').isHidden(), true);
    await mobileSheet.locator('.sheet-body').evaluate(node => { node.scrollTop = 0; });
    await swipe(mobileSheet.locator('#sheet-title'), 0, 22);
    assert.equal(await mobileSheet.isVisible(), true);
    await swipe(mobileSheet.locator('#sheet-title'), 120, 12);
    assert.equal(await mobileSheet.isVisible(), true);
    await swipe(mobileSheet.locator('#sheet-title'), 0, 150, { cancel: true });
    assert.equal(await mobileSheet.isVisible(), true);
    assert.equal(await mobileSheet.evaluate(node => node.style.transform), 'translateY(0px)');
    const catalogY = await mobile.evaluate(() => scrollY);
    await swipe(mobileSheet.locator('#sheet-title'), 0, 180);
    await mobileSheet.waitFor({ state: 'hidden' });
    await mobile.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть блюдо: Борщ');
    assert.equal(await mobile.evaluate(() => scrollY), catalogY);
    assert.equal(await mobile.locator('.order-button').isHidden(), true);
    await openMobileDish('Блины с начинкой');
    const mobileBody = mobileSheet.locator('.sheet-body');
    await swipe(mobileSheet.locator('.dish-description'), 0, -200);
    assert.ok(await mobileBody.evaluate(node => node.scrollTop) > 20);
    const scrolled = await mobileBody.evaluate(node => node.scrollTop);
    await swipe(mobileBody, 0, 100);
    assert.equal(await mobileSheet.isVisible(), true);
    assert.ok(await mobileBody.evaluate(node => node.scrollTop) < scrolled);
    await mobileBody.evaluate(node => { node.scrollTop = 0; });
    await swipe(mobileSheet.locator('#sheet-title'), 0, 180);
    await mobileSheet.waitFor({ state: 'hidden' });
    await openMobileDish('Борщ');
    await swipe(mobileSheet.locator('.dish-notes-trigger'), 0, 100);
    assert.equal(await mobileSheet.isVisible(), true);
    await (await openDishNotes(mobile)).fill('Без лука');
    await mobileSheet.locator('.sheet-add').tap();
    await mobile.locator('.order-button').tap();
    const mobileCart = mobile.locator('#order-sheet');
    await swipe(mobile.locator('#order-title'), 0, 22);
    assert.equal(await mobileCart.isVisible(), true);
    await swipe(mobile.locator('#order-title'), 120, 12);
    assert.equal(await mobileCart.isVisible(), true);
    await swipe(mobile.locator('#order-title'), 0, 180, { cancel: true });
    assert.equal(await mobileCart.isVisible(), true);
    await mobile.setViewportSize({ width: 414, height: 460 });
    await mobileCart.locator('.order-content').evaluate(node => { node.scrollTop = 30; });
    assert.ok(await mobileCart.locator('.order-content').evaluate(node => node.scrollTop) > 0);
    await swipe(mobileCart.locator('.cart-item h3'), 0, 100);
    assert.equal(await mobileCart.isVisible(), true);
    await mobileCart.locator('.order-content').evaluate(node => { node.scrollTop = 0; });
    await mobile.setViewportSize({ width: 414, height: 1000 });
    await swipe(mobile.locator('#order-title'), 0, 180);
    await mobileCart.waitFor({ state: 'hidden' });
    await mobile.waitForFunction(() => document.activeElement?.classList.contains('order-button'));
    await mobile.locator('.order-button').tap();
    assert.match(await mobileCart.locator('.cart-notes-text').innerText(), /Без лука/);
    assert.equal(await mobileCart.locator('.cart-stepper output').innerText(), '1');
    await mobileCart.locator('.cart-continue').tap();
    await swipe(mobile.locator('#order-title'), 0, 180);
    assert.equal(await mobileCart.isVisible(), true);
    await mobile.keyboard.press('Escape');
    await mobile.setViewportSize({ width: 1280, height: 1000 });
    await openMobileDish('Борщ');
    await swipe(mobileSheet.locator('#sheet-title'), 0, 180);
    assert.equal(await mobileSheet.isVisible(), true);
    await mobile.keyboard.press('Escape');
    await mobile.locator('.order-button').tap();
    await swipe(mobile.locator('#order-title'), 0, 180);
    assert.equal(await mobileCart.isVisible(), true);
    assert.deepEqual(errors, []);
    await mobile.close();
    console.log('PASS: native mobile dish/cart swipe dismissal, cancelled/short/horizontal gestures, list scrolling, preserved cart/notes and focus restoration; checkout and desktop unchanged');
    // Catalog "+": one portion for a single-variant dish, the dish card for a dish with variants.
    const quick = await browser.newPage({ viewport: { width: 390, height: 844 } });
    quick.on('pageerror', error => errors.push(error.message));
    await quick.goto(baseURL);
    await quick.waitForFunction(() => !document.querySelector('#q').disabled);
    await quick.locator('#q').fill('Борщ');
    const borschtCard = quick.locator('#search-results .product-card').filter({ has: quick.getByRole('heading', { name: 'Борщ', exact: true }) });
    const borschtAdd = borschtCard.getByRole('button', { name: 'Добавить в корзину: Борщ', exact: true });
    const addBounds = await borschtAdd.boundingBox();
    assert.equal(addBounds.width >= 44 && addBounds.height >= 44, true);
    await borschtAdd.click();
    await borschtAdd.click();
    assert.equal(await quick.locator('#dish-sheet').count(), 0);
    assert.equal(await borschtCard.locator('.cart-badge').innerText(), '2');
    assert.match(await quick.locator('.order-button').innerText(), /18,00/);
    await quick.locator('#q').fill('Солянка');
    await quick.getByRole('button', { name: 'Выбрать вариант: Солянка', exact: true }).click();
    await quick.locator('#dish-sheet').waitFor({ state: 'visible' });
    assert.match(await quick.locator('#dish-sheet .sheet-add').innerText(), /^В корзину\s*·\s*11,00/);
    await quick.keyboard.press('Escape');
    await quick.locator('#dish-sheet').waitFor({ state: 'hidden' });
    await quick.waitForFunction(() => document.activeElement?.classList.contains('product-add'));
    await quick.close();
    console.log('PASS: catalog round "+" adds single dishes and opens variant choice; theme switcher in header');
    await page.route('**/menu.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.reload();
    await page.locator('#catalog-error').waitFor({ state: 'visible' });
    assert.match(await page.locator('#catalog-error').innerText(), /Не удалось загрузить меню/);
    assert.equal(await page.locator('#catalog').getAttribute('aria-busy'), 'false');
    console.log('PASS: site navigation, delivery and FAQ, theme switcher, browser back, direct links, preserved search/cart, responsive header, catalog and checkout');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
