// Texto para copiar una pieza y mandarla rápido por WhatsApp o Messenger.
// El formato lo escoge el usuario y queda guardado en este navegador.

export interface CopyablePart {
  name: string;
  code: string;
  price: number;
  models: string[];
}

export const COPY_FIELDS: Array<{ key: string; label: string }> = [
  { key: '{nombre}', label: 'Nombre' },
  { key: '{codigo}', label: 'Código OEM' },
  { key: '{precio}', label: 'Precio' },
  { key: '{motos}', label: 'Motos' },
];

export const COPY_PRESETS: Array<{ label: string; template: string }> = [
  { label: 'Completo', template: '{nombre}\nCódigo: {codigo}\nPrecio: {precio}' },
  { label: 'Una línea', template: '{nombre} ({codigo}): {precio}' },
  { label: 'Con motos', template: '{nombre}\nCódigo: {codigo}\nSirve para: {motos}\nPrecio: {precio}' },
  { label: 'Para WhatsApp', template: '*{nombre}*\nCódigo original Kawasaki: {codigo}\nPrecio: *{precio}*' },
];

export const DEFAULT_TEMPLATE = COPY_PRESETS[0].template;
const STORAGE_KEY = 'impex.copyTemplate';

export function loadTemplate(): string {
  try { return localStorage.getItem(STORAGE_KEY) || DEFAULT_TEMPLATE; } catch { return DEFAULT_TEMPLATE; }
}

export function saveTemplate(template: string) {
  try { localStorage.setItem(STORAGE_KEY, template); } catch { /* sin localStorage */ }
}

const price = (n: number) => (n > 0 ? `$${Math.round(n).toLocaleString('es-CO')}` : 'por cotizar');

export function formatPart(template: string, p: CopyablePart): string {
  return template
    .replace(/\{nombre\}/g, p.name)
    .replace(/\{codigo\}/g, p.code || '—')
    .replace(/\{precio\}/g, price(p.price))
    .replace(/\{motos\}/g, p.models.length ? p.models.join(', ') : '—')
    // Una línea que quedó vacía (ej. "Sirve para: —" no aplica) se deja; solo se limpian espacios al final
    .split('\n').map(l => l.trimEnd()).join('\n')
    .trim();
}

// Varias piezas: una debajo de otra, separadas por una línea en blanco
export function formatParts(template: string, parts: CopyablePart[]): string {
  return parts.map(p => formatPart(template, p)).join('\n\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
