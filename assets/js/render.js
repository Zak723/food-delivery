import { moneyLabel, portionLabel } from './format.js';

const reviewLabels = {
  ambiguous_meat_variant: 'Уточнить «свинина/свинина»',
  unusual_volume_unit: 'В источнике указан 1 литр: подтвердить',
  possible_same_product_different_pack: 'Уточнить фасовку двух тыквенных кексов',
  seasonal_availability_unconfirmed: 'Проверить сезонную доступность',
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function categoryIcon(category, menuURL) {
  const image = element('img', 'category-icon');
  image.src = new URL(category.icon_svg, menuURL).href;
  image.width = 32;
  image.height = 32;
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  return image;
}

function renderProduct(product, categories, allergens, menuURL) {
  const card = element('article');
  card.dataset.productId = product.id;
  card.dataset.cats = product.category_ids.join(' ');
  const meta = element('div', 'meta');
  for (const id of product.category_ids) {
    const category = categories.get(id);
    const label = element('span', 'category-label');
    label.append(categoryIcon(category, menuURL), element('span', '', category.name));
    meta.append(label);
  }
  const list = element('ul');
  for (const variant of product.variants) {
    const row = element('li', 'variant-row');
    const info = element('span', '', variant.name);
    const missingPortion = !variant.portion || variant.portion.unit === 'serving';
    info.append(element('small', missingPortion ? 'portion-missing' : '', portionLabel(variant.portion)));
    const price = element('div', 'variant-price');
    const badge = element('span', 'cart-badge');
    badge.dataset.variantId = variant.id;
    badge.hidden = true;
    price.append(element('b', '', moneyLabel(variant.price_minor)), badge);
    const names = variant.allergen_estimate.items.map(item => allergens.get(item.allergen_id));
    names.sort((a, b) => a.replaceAll('ё', 'е').localeCompare(b.replaceAll('ё', 'е'), 'ru'));
    row.append(info, price, element('small', 'allergen-text', 'Аллергены: ' + (names.join(', ') || 'состав нужно уточнить')));
    list.append(row);
  }
  const flags = element('div', 'flags');
  for (const flag of product.review_flags) {
    if (reviewLabels[flag]) flags.append(element('span', 'flag', reviewLabels[flag]));
  }
  card.append(meta, element('h2', '', product.name), element('p', 'dish-description', product.description), list, flags);
  return card;
}

export function renderCatalog(menu, menuURL) {
  const categories = new Map(menu.categories.map(category => [category.id, category]));
  const allergens = new Map(menu.allergen_taxonomy.map(allergen => [allergen.id, allergen.name]));
  const cards = new Map(menu.products.map(product => [product.id, renderProduct(product, categories, allergens, menuURL)]));
  const sections = document.createDocumentFragment();
  const tabs = document.createDocumentFragment();
  for (const category of menu.categories) {
    const section = element('section', 'category-section');
    section.id = `category-${category.id}`;
    section.dataset.category = category.id;
    section.setAttribute('aria-labelledby', `category-title-${category.id}`);
    const heading = element('h2', 'category-heading');
    heading.id = `category-title-${category.id}`;
    heading.append(categoryIcon(category, menuURL), element('span', '', category.name));
    const grid = element('div', 'grid');
    for (const product of menu.products) {
      if (product.category_ids.includes(category.id)) grid.append(cards.get(product.id).cloneNode(true));
    }
    section.append(heading, grid);
    sections.append(section);
    const tab = element('a', 'category-tab', category.name);
    tab.dataset.category = category.id;
    tab.href = `#${section.id}`;
    tabs.append(tab);
  }
  document.querySelector('#catalog').replaceChildren(sections);
  document.querySelector('.category-tabs').replaceChildren(tabs);
}
