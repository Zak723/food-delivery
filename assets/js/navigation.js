import { initScrollHeader } from './scroll-header.js?v=20261203-4';

export function initSiteNavigation() {
  const pages = new Map([...document.querySelectorAll('[data-page]')].map(page => [page.dataset.page, page]));
  const links = [...document.querySelectorAll('.site-nav a, .account-link')];
  const intro = document.querySelector('#catalog-intro');
  const siteTitle = document.title;
  const labels = { catalog: 'Каталог', delivery: 'Доставка', faq: 'FAQ', login: 'Вход' };
  const scrollPositions = new Map();
  let current = null;
  const resetHeader = initScrollHeader(document.querySelector('.site-header'), () => current === 'catalog');

  function showPage(focusHeading = false) {
    const hash = location.hash.slice(1);
    const route = hash === 'research-sources' ? 'faq' : pages.has(hash) ? hash : 'catalog';
    document.documentElement.dataset.page = route;
    if (current && current !== route) scrollPositions.set(current, scrollY);
    for (const [name, page] of pages) page.hidden = name !== route;
    intro.hidden = route !== 'catalog';
    for (const link of links) {
      if (link.hash === '#' + route) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.title = route === 'catalog' ? siteTitle : labels[route] + ' — ' + siteTitle;
    if (current !== route) window.scrollTo({ top: scrollPositions.get(route) || 0, behavior: 'instant' });
    current = route;
    resetHeader();
    if (focusHeading) {
      const heading = route === 'catalog' ? intro.querySelector('h1') : pages.get(route).querySelector('h1');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (hash === 'research-sources') {
      const sources = document.querySelector('#research-sources');
      sources.open = true;
      sources.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  // The form is a preview until a real sign-in service is connected.
  document.querySelector('.login-form').addEventListener('submit', event => event.preventDefault());
  window.addEventListener('hashchange', () => showPage(true));
  showPage();
}
