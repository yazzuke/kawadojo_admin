import api from './api';

export type QuoteStatus = 'borrador' | 'enviada' | 'aceptada' | 'perdida';
export type ItemStatus = 'en_stock' | 'pendiente' | 'descartada';

export interface QuoteItem {
  id?: string;
  requested_text: string;
  quantity: number;
  status: ItemStatus;
  product_ids: string[];
  master_id: string | null;
  impex_part_id: string | null;
  part_no: string | null;
  name: string | null;
  unit_price: number | null;
  reference_price: number | null;
  code_verified: boolean;
  note: string | null;
  available?: number; // Solo en el borrador de la IA
  sold_out?: number;  // Unidades ofrecidas que ya se vendieron
}

export interface CustomerQuote {
  id?: string;
  quote_number?: string;
  customer_name: string | null;
  customer_contact: string | null;
  channel: string | null;
  moto_model_id: string | null;
  moto_text: string | null;
  request_text: string | null;
  status: QuoteStatus;
  notes: string | null;
  ai_notes: string | null;
  created_at?: string;
  items: QuoteItem[];
  in_stock_total?: number;
  pending_total?: number;
  in_stock_count?: number;
  pending_count?: number;
}

export interface QuoteDraft {
  customer_name: string | null;
  moto_model_id: string | null;
  moto_text: string | null;
  ai_notes: string | null;
  items: QuoteItem[];
}

export const customerQuoteService = {
  // La IA lee el pedido (texto y/o pantallazos) y propone la cotización; no guarda nada
  async analyze(payload: { text: string; images: string[]; moto?: string }): Promise<QuoteDraft> {
    return (await api.post('/customer-quotes/analyze', payload, { timeout: 180_000 })).data.data;
  },
  async list(params: { status?: string; q?: string }): Promise<CustomerQuote[]> {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v));
    return (await api.get('/customer-quotes', { params: clean })).data.data;
  },
  async get(id: string): Promise<CustomerQuote> {
    return (await api.get(`/customer-quotes/${id}`)).data.data;
  },
  async create(quote: CustomerQuote): Promise<CustomerQuote> {
    return (await api.post('/customer-quotes', quote)).data.data;
  },
  async update(id: string, quote: Partial<CustomerQuote>): Promise<CustomerQuote> {
    return (await api.put(`/customer-quotes/${id}`, quote)).data.data;
  },
  async remove(id: string) {
    await api.delete(`/customer-quotes/${id}`);
  },
};

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; cls: string }> = {
  borrador: { label: 'Borrador', cls: 'bg-gray-500/15 text-gray-300 border-gray-500/30' },
  enviada: { label: 'Enviada', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  aceptada: { label: 'Aceptada', cls: 'bg-kawa-green/15 text-kawa-green border-kawa-green/30' },
  perdida: { label: 'Perdida', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
};

export const ITEM_STATUS: Record<ItemStatus, { label: string; cls: string }> = {
  en_stock: { label: 'En stock', cls: 'bg-kawa-green/15 text-kawa-green border-kawa-green/30' },
  pendiente: { label: 'Pendiente', cls: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  descartada: { label: 'Descartada', cls: 'bg-gray-500/15 text-gray-400 border-gray-500/30' },
};

export const CHANNELS = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'messenger', label: 'Messenger' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'mercadolibre', label: 'MercadoLibre' },
  { value: 'otro', label: 'Otro' },
];

export const quoteTotals = (items: QuoteItem[]) => items.reduce((t, it) => {
  const sub = (it.unit_price || 0) * it.quantity;
  if (it.status === 'en_stock') { t.inStock += sub; t.inStockCount++; }
  if (it.status === 'pendiente') { t.pending += sub; t.pendingCount++; }
  return t;
}, { inStock: 0, pending: 0, inStockCount: 0, pendingCount: 0 });

export const cop = (n: number | null | undefined) => `$${Math.round(n || 0).toLocaleString('es-CO')}`;

// Texto para mandarle al cliente por WhatsApp
export function quoteMessage(q: Pick<CustomerQuote, 'moto_text' | 'items'>, withPendingPrices: boolean) {
  const line = (it: QuoteItem, price: boolean) => {
    const name = it.name || it.requested_text;
    const code = it.part_no ? ` (${it.part_no})` : '';
    const qty = it.quantity > 1 ? ` x${it.quantity}` : '';
    return `• ${name}${code}${qty}${price && it.unit_price ? `: ${cop(it.unit_price * it.quantity)}` : ''}`;
  };
  const stock = q.items.filter(i => i.status === 'en_stock');
  const pending = q.items.filter(i => i.status === 'pendiente');
  const t = quoteTotals(q.items);
  const out = [`*Cotización Kawadojo*${q.moto_text ? ` · ${q.moto_text}` : ''}`];
  if (stock.length) {
    out.push('', '✅ *Disponibles para envío inmediato*', ...stock.map(i => line(i, true)), `*Total: ${cop(t.inStock)}*`);
  }
  if (pending.length) {
    out.push('', `⏳ *Por confirmar*${withPendingPrices ? ' (precio aproximado, por importación)' : ' (te confirmo precio y tiempo de llegada)'}`,
      ...pending.map(i => line(i, withPendingPrices)));
  }
  return out.join('\n');
}
