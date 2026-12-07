const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const webRoot = path.join(root, 'dist');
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
    const errors = [];
    let apiMode = 'unconfigured';
    const apiRequests = [];
    await page.route('**/api/orders', async route => {
      apiRequests.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() });
      if (apiMode === 'network-error') return route.abort('failed');
      if (apiMode === 'sent') {
        await new Promise(resolve => setTimeout(resolve, 150));
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: '36a16711-5482-465c-9a05-38d32bd2ae57', test: true, status: 'sent' }) });
      }
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Тестовая отправка пока не настроена.' }) });
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-02T10:00:00Z'));
    await page.goto(baseURL);
    await page.waitForFunction(() => document.querySelectorAll('.category-tab').length === 14 && !document.querySelector('#q').disabled);
    assert.equal(await page.locator('#catalog-error').isHidden(), true);
    assert.equal(await page.locator('.category-tab').count(), 14);
    assert.equal(await page.locator('.category-heading > img.category-icon').count(), 14);
    await page.waitForFunction(() => [...document.querySelectorAll('.category-heading > img')].every(image => image.complete && image.naturalWidth > 0));
    const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
    assert.deepEqual(await navigation.getByRole('link').allTextContents(), ['Меню', 'Доставка', 'FAQ']);
    assert.equal(await page.locator('#catalog-page').isVisible(), true);
    assert.equal(await page.locator('.allergen-notice').isVisible(), false);
    await page.locator('#q').fill('Солянка');
    await navigation.getByRole('link', { name: 'Доставка', exact: true }).click();
    await page.locator('#delivery-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').isVisible(), false);
    assert.match(await page.locator('#delivery-page').innerText(), /Никосия и Ларнака — 4 €.*Лимассол и Пафос — 5 €/);
    assert.equal(await navigation.locator('[aria-current="page"]').innerText(), 'Доставка');
    await page.goBack();
    await page.locator('#catalog-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').inputValue(), 'Солянка');
    await navigation.getByRole('link', { name: 'FAQ', exact: true }).click();
    await page.locator('#faq-page').waitFor({ state: 'visible' });
    await page.locator('.allergen-notice').getByRole('button').click();
    await page.locator('.allergen-notice a[href="#research-sources"]').click();
    await page.waitForFunction(() => document.querySelector('#research-sources').dataset.state === 'open');
    assert.equal(await navigation.locator('[aria-current="page"]').innerText(), 'FAQ');
    await page.getByRole('link', { name: 'Войти в личный кабинет', exact: true }).click();
    await page.locator('#login-page').waitFor({ state: 'visible' });
    assert.equal(await page.getByLabel('Номер телефона', { exact: true }).isVisible(), true);
    assert.equal(await page.getByRole('button', { name: 'Получить код', exact: true }).isDisabled(), true);
    await page.waitForFunction(() => document.querySelector('.account-link img').naturalWidth > 0);
    await page.reload();
    await page.locator('#login-page').waitFor({ state: 'visible' });
    for (const width of [320, 414, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const account = await page.locator('.account-link').boundingBox();
      assert.equal(account.width >= 44 && account.height >= 44, true);
    }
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
    await navigation.getByRole('link', { name: 'Доставка', exact: true }).click();
    await page.locator('#delivery-page').waitFor({ state: 'visible' });
    assert.match(await page.locator('.order-button').innerText(), /31,50/);
    await navigation.getByRole('link', { name: 'Меню', exact: true }).click();
    await page.locator('#catalog-page').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#q').inputValue(), 'Пюре');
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
    const deliveryAddress = order.getByLabel('Куда доставить', { exact: true });
    const customerName = order.getByLabel('Как к вам обращаться', { exact: true });
    const customerContact = order.getByLabel('Телефон или Telegram', { exact: true });
    assert.equal(await order.locator('.checkout-error').count(), 0);
    assert.equal(await customerName.getAttribute('aria-invalid'), null);
    assert.equal(await customerContact.getAttribute('aria-invalid'), null);
    assert.equal(await deliveryAddress.getAttribute('aria-invalid'), null);
    await deliveryAddress.fill('Atlantis');
    await order.getByLabel('Инструкции для курьера', { exact: true }).click();
    assert.equal(await order.locator('.checkout-error').count(), 0);
    await deliveryAddress.fill('');
    await page.evaluate(() => {
      window.invalidCheckoutRequests = 0;
      window.nativeValidationEvents = 0;
      window.addEventListener('menu:checkout', () => window.invalidCheckoutRequests++);
      document.addEventListener('invalid', () => window.nativeValidationEvents++, true);
    });
    await order.locator('.checkout-submit').click();
    assert.equal(await order.locator('#name-error').innerText(), 'Укажите, как к вам обращаться.');
    assert.equal(await order.locator('#contact-error').innerText(), 'Укажите телефон или Telegram для связи.');
    await page.waitForFunction(() => document.activeElement?.id === 'customer-name');
    await customerName.fill('  Анна  ');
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
    await order.getByLabel('Куда доставить', { exact: true }).fill('Ларнака, Main 5, квартира 3');
    await order.locator('#address-error').waitFor({ state: 'hidden' });
    await order.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.activeElement?.id === 'payment-revolut');
    assert.equal(await order.getByRole('radiogroup', { name: 'Способ оплаты' }).getAttribute('aria-describedby'), 'payment-error');
    assert.equal(await order.locator('.payment-options #payment-error').isVisible(), true);
    const paymentErrorBounds = await order.locator('#payment-error').boundingBox();
    const contentBounds = await order.locator('.order-content').boundingBox();
    assert.equal(paymentErrorBounds.y >= contentBounds.y && paymentErrorBounds.y + paymentErrorBounds.height <= contentBounds.y + contentBounds.height, true);
    assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), 0);
    assert.equal(await page.evaluate(() => window.nativeValidationEvents), 0);
    await order.getByLabel('Инструкции для курьера', { exact: true }).fill('Вход со двора');
    assert.equal(await order.locator('#courier-instructions').evaluate(node => node.tagName), 'INPUT');
    assert.equal(await order.locator('.delivery-day').count(), 5);
    assert.equal(await order.locator('.delivery-day').first().textContent(), 'чт3дек');
    await order.locator('.delivery-day').nth(2).click();
    assert.equal(await order.locator('input[name="delivery-period"]').count(), 0);
    assert.equal(await order.locator('.delivery-time-notice').innerText(), 'Доставка после 18:00 зимой');
    await order.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    await order.locator('#payment-error').waitFor({ state: 'hidden' });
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
    assert.deepEqual(result.customer, { name: 'Анна', contact: { type: 'phone', value: '+35799123456' } });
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
    for (const contact of ['@', '123', 'https://example.com/guest_customer', 'https://t.me/+invite', '99123456 garbage']) {
      await customerContact.fill(contact);
      await order.locator('.checkout-submit').click();
      assert.equal(await customerContact.getAttribute('aria-invalid'), 'true');
      assert.equal(await page.evaluate(() => window.invalidCheckoutRequests), validRequests);
    }
    await customerContact.fill('@guest_customer');
    assert.equal(await order.locator('#contact-error').count(), 0);
    await order.getByRole('button', { name: /В корзину/ }).click();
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
    assert.deepEqual(await page.locator('.category-heading > img').evaluateAll(images => images.map(image => image.src).sort()), expectedIcons);
    assert.deepEqual(errors, []);
    // Removing optional review controls and header statistics must not stop startup.
    const minimalHTML = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8')
      .replace(/<input\b[^>]*id="issues"[^>]*>/g, '')
      .replace(/<p\b[^>]*id="menu-stats"[^>]*>.*?<\/p>/gs, '');
    await page.route('**/index.html', route => route.fulfill({ contentType: 'text/html', body: minimalHTML }));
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
    // Same option and trimmed wishes merge; different wishes stay separate.
    for (const notes of [' без лука ', 'без лука', 'Соус отдельно']) {
      await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
      assert.equal(await page.locator('.quantity-compact').innerText(), '1×');
      assert.equal(await page.getByLabel('Пожелания к блюду').inputValue(), '');
      await page.getByLabel('Пожелания к блюду').fill(notes);
      await page.locator('#dish-sheet .sheet-add').click();
      await page.locator('.order-button').waitFor({ state: 'visible' });
    }
    assert.equal(await page.locator('.cart-badge:visible').innerText(), '3');
    await page.locator('.order-button').click();
    assert.equal(await page.locator('.cart-item').count(), 2);
    await page.locator('.cart-continue').click();
    await page.getByLabel('Как к вам обращаться', { exact: true }).fill('Борис');
    await page.getByLabel('Телефон или Telegram', { exact: true }).fill('@guest_customer');
    await page.getByRole('radio', { name: 'Наличные курьеру', exact: true }).check();
    const addressField = page.getByLabel('Куда доставить', { exact: true });
    await addressField.fill('Atlantis, Main 5');
    await page.locator('.checkout-submit').click();
    assert.equal(await addressField.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#address-error').innerText(), /Укажите один город доставки/);
    await addressField.fill('Ларнака');
    await page.locator('.checkout-submit').click();
    assert.equal(await addressField.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#address-error').innerText(), /Добавьте к городу улицу/);
    await addressField.fill('Ларнака, Main 5');
    await page.evaluate(() => window.addEventListener('menu:checkout', event => { window.checkoutResult = event.detail; }));
    await page.locator('.checkout-submit').click();
    const withNotes = await page.evaluate(() => window.checkoutResult);
    assert.equal(withNotes.total_minor, 3700);
    assert.deepEqual(withNotes.items.map(item => [item.quantity, item.notes]), [[2, 'без лука'], [1, 'Соус отдельно']]);
    await page.waitForFunction(() => !document.querySelector('.checkout-submit').disabled);
    apiMode = 'sent';
    const beforeSending = apiRequests.length;
    await page.locator('.checkout-submit').evaluate(button => { button.click(); button.click(); });
    assert.equal(await page.locator('.checkout-submit').isDisabled(), true);
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('отправлен в Telegram'));
    assert.equal(apiRequests.length, beforeSending + 1);
    const firstKey = apiRequests.at(-1).key;
    assert.equal(await page.locator('.checkout-message').getAttribute('role'), 'status');
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => !document.querySelector('.checkout-submit').disabled);
    assert.equal(apiRequests.at(-1).key, firstKey);
    await page.getByLabel('Пожелания', { exact: true }).fill('Тестовое изменение');
    apiMode = 'network-error';
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('Не удалось подтвердить отправку'));
    const retryKey = apiRequests.at(-1).key;
    assert.notEqual(retryKey, firstKey);
    assert.equal(await page.getByLabel('Куда доставить', { exact: true }).inputValue(), 'Ларнака, Main 5');
    apiMode = 'sent';
    await page.locator('.checkout-submit').click();
    await page.waitForFunction(() => document.querySelector('.checkout-message').textContent.includes('отправлен в Telegram'));
    assert.equal(apiRequests.at(-1).key, retryKey);
    await page.getByRole('button', { name: /В корзину/ }).click();
    for (let i = 0; i < 3; i++) await page.locator('.cart-item button[data-delta="-1"]').first().click();
    assert.equal(await page.locator('.cart-empty').isVisible(), true);
    assert.equal(await page.locator('.cart-continue').count(), 0);
    await page.locator('.cart-return').click();
    assert.equal(await page.locator('.order-button').isHidden(), true);
    assert.equal(await page.locator('.cart-badge:visible').count(), 0);
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Открыть блюдо: Солянка');
    await page.getByRole('button', { name: 'Открыть блюдо: Солянка', exact: true }).click();
    await page.locator('#dish-sheet').waitFor({ state: 'visible' });
    await page.mouse.click(5, 5);
    await page.locator('#dish-sheet').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    // Failed data requests show feedback instead of a permanently empty catalog.
    await page.route('**/menu.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.reload();
    await page.locator('#catalog-error').waitFor({ state: 'visible' });
    assert.match(await page.locator('#catalog-error').innerText(), /Не удалось загрузить меню/);
    assert.equal(await page.locator('#catalog').getAttribute('aria-busy'), 'false');
    console.log('PASS: site navigation, delivery and FAQ, sources link, sign-in preview, browser back, direct links, preserved search/cart, responsive header, catalog and checkout');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
