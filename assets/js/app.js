import { renderCatalog } from './render.js?v=20261203-4';
import { initCategories } from './categories.js?v=20261203-6';
import { initDishSheet } from './dish.js?v=20261203-4';
import { initSiteNavigation } from './navigation.js?v=20261203-4';

initSiteNavigation();

async function start() {
  const catalog = document.querySelector('#catalog');
  let menuLoaded = false;
  try {
    const menuURL = new URL(document.body.dataset.menuUrl, document.baseURI);
    const response = await fetch(menuURL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Menu request failed: ${response.status}`);
    const menu = await response.json();
    menuLoaded = true;
    const stats = document.querySelector('#menu-stats');
    if (stats) {
      const variants = menu.products.reduce((count, product) => count + product.variants.length, 0);
      stats.textContent = `${menu.products.length} блюд · ${variants} вариантов покупки · ${menu.categories.length} категорий`;
    }
    renderCatalog(menu, menuURL);
    initCategories();
    initDishSheet(menu.products, menu.service.delivery_zones);
    document.querySelector('#q').disabled = false;
    const issues = document.querySelector('#issues');
    if (issues) issues.disabled = false;
    document.querySelector('#catalog-error').hidden = true;
  } catch (error) {
    console.error('Не удалось открыть меню:', error);
    document.querySelector('#count').textContent = '';
    const message = document.querySelector('#catalog-error');
    message.textContent = menuLoaded
      ? 'Часть функций каталога недоступна. Обновите страницу или попробуйте позже.'
      : 'Не удалось загрузить меню. Обновите страницу или попробуйте позже.';
    message.hidden = false;
  } finally {
    catalog.setAttribute('aria-busy', 'false');
  }
}

start();
