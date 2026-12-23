import type { BatchItem, BatchQuote } from '../types/batch';

export type BatchSort = 'order' | 'code' | 'name';

export interface CodeGroup {
  key: string;         // Código sin guiones, o el nombre si no tiene código
  code: string | null;
  name: string;        // Nombre sin lote
  items: BatchItem[];
}

export interface QuoteCheckRow { code: string; name: string; ordered: number; here: number }

// El código de la unidad o, si no tiene, el de su ficha
export const codeOf = (item: BatchItem) => item.product.oem_code || item.product.master?.oem_code || null;
export const codeKey = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const baseName = (item: BatchItem) =>
  item.product.master?.name || item.product.name.replace(/[\s-]+0\d{2}[a-z]?(?:-\d+[a-z]*)?$/i, '').trim();

// Busca por nombre o código, con o sin guion
export const matches = (item: BatchItem, term: string) => {
  const words = plain(term).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const code = plain(codeOf(item) || '');
  const text = `${plain(item.product.name)} ${code} ${code.replace(/-/g, '')}`;
  return words.every(w => text.includes(w));
};

// Las unidades ya llegan del servidor en el orden guardado (o el de Impex)
export const sortItems = (items: BatchItem[], sort: BatchSort) => {
  if (sort === 'order') return items;
  const byName = (a: BatchItem, b: BatchItem) => a.product.name.localeCompare(b.product.name, 'es', { numeric: true });
  if (sort === 'name') return [...items].sort(byName);
  // Las que no tienen código van al final
  return [...items].sort((a, b) => (codeOf(a) || '~').localeCompare(codeOf(b) || '~') || byName(a, b));
};

export const groupByCode = (items: BatchItem[]): CodeGroup[] => {
  const groups = new Map<string, CodeGroup>();
  for (const item of items) {
    const code = codeOf(item);
    const key = code ? codeKey(code) : `n:${plain(baseName(item))}`;
    const g = groups.get(key);
    if (g) g.items.push(item);
    else groups.set(key, { key, code, name: baseName(item), items: [item] });
  }
  return [...groups.values()];
};

export const unitsOf = (items: BatchItem[]) => items.reduce((sum, i) => sum + i.quantity, 0);

// Lo que se pidió en la cotización contra lo que hay en el lote, código por código
export const checkQuote = (quote: BatchQuote, items: BatchItem[]): QuoteCheckRow[] => {
  const rows = new Map<string, QuoteCheckRow>();
  for (const l of quote.lines) {
    const row = rows.get(codeKey(l.part_no));
    if (row) row.ordered += l.quantity;
    else rows.set(codeKey(l.part_no), { code: l.part_no, name: l.name || 'Sin nombre', ordered: l.quantity, here: 0 });
  }
  for (const g of groupByCode(items)) {
    const row = rows.get(g.key);
    if (row) row.here += unitsOf(g.items);
    else rows.set(g.key, { code: g.code || 'Sin código', name: g.name, ordered: 0, here: unitsOf(g.items) });
  }
  return [...rows.values()];
};
