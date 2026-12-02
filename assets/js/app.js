import { renderCatalog } from './render.js';
import { initCategories } from './categories.js';
import { initDishSheet } from './dish.js';

async function start() {
  const catalog = document.querySelector('#catalog');
  try {
    const menuURL = new URL(document.body.dataset.menuUrl, document.baseURI);
    const response = await fetch(menuURL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Menu request failed: ${response.status}`);
    const menu = await response.json();
    const stats = document.querySelector('#menu-stats');
    if (stats) {
      const variants = menu.products.reduce((count, product) => count + product.variants.length, 0);
      stats.textContent = `${menu.products.length} блюд · ${variants} вариантов покупки · ${menu.categories.length} категорий`;
    }
    renderCatalog(menu, menuURL);
    initCategories();
    initDishSheet(menu.products, menu.service.delivery_zones);
    document.querySelector('#q').disabled = false;
    document.querySelector('#issues').disabled = false;
  } catch (error) {
    console.error('Не удалось открыть меню:', error);
    document.querySelector('#count').textContent = '';
    const message = document.querySelector('#catalog-error');
    message.textContent = 'Не удалось загрузить меню. Обновите страницу или попробуйте позже.';
    message.hidden = false;
  } finally {
    catalog.setAttribute('aria-busy', 'false');
  }
}

start();
