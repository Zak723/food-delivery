const euro = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'EUR' });

export const moneyLabel = amount => euro.format(amount / 100);

export function portionLabel(portion) {
  if (!portion) return 'Вес / объём / количество не указаны';
  if (portion.unit === 'serving') return '1 порция · вес не указан';
  if (portion.min === 1000 && portion.max === 1000) {
    if (portion.unit === 'ml') return '1 л';
    if (portion.unit === 'g') return '1 кг';
  }
  const amount = portion.min === portion.max ? String(portion.min) : `${portion.min}–${portion.max}`;
  return `${amount} ${{ g: 'г', ml: 'мл', piece: 'шт.', serving: 'порция' }[portion.unit]}`;
}
