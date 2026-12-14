import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, CheckCircle2, Copy, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import {
  customerQuoteService, cop, quoteMessage, quoteTotals, CHANNELS, ITEM_STATUS, QUOTE_STATUS,
  type CustomerQuote, type ItemStatus, type QuoteItem, type QuoteStatus,
} from '../../services/customerQuoteService';
import { apiError } from '../../services/productMasterService';

interface Props {
  initial: CustomerQuote;
  motos: Array<{ id: string; name: string }>;
  onBack: () => void;
  onSaved: (q: CustomerQuote) => void;
}

const inputCls = 'w-full bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:border-kawa-green outline-none';
const cellCls = 'w-full bg-transparent border border-gray-800 hover:border-gray-600 focus:border-kawa-green text-sm rounded px-2 py-1 outline-none';
const labelCls = 'block text-[11px] uppercase tracking-wider text-gray-500 mb-1';

const blankItem = (): QuoteItem => ({
  requested_text: '', quantity: 1, status: 'pendiente', product_ids: [], master_id: null, impex_part_id: null,
  part_no: null, name: null, unit_price: null, reference_price: null, code_verified: false, note: null,
});

// Revisa y ajusta la cotización: lo que hay en stock con precio, lo demás pendiente para analizar
export default function QuoteEditor({ initial, motos, onBack, onSaved }: Props) {
  const [quote, setQuote] = useState<CustomerQuote>(initial);
  const [saving, setSaving] = useState(false);
  const [pendingPrices, setPendingPrices] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const isNew = !quote.id;
  const totals = useMemo(() => quoteTotals(quote.items), [quote.items]);

  const set = <K extends keyof CustomerQuote>(k: K, v: CustomerQuote[K]) => setQuote(q => ({ ...q, [k]: v }));
  const setItem = (i: number, patch: Partial<QuoteItem>) =>
    setQuote(q => ({ ...q, items: q.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));
  const removeItem = (i: number) => setQuote(q => ({ ...q, items: q.items.filter((_, j) => j !== i) }));
  const addItem = () => setQuote(q => ({ ...q, items: [...q.items, blankItem()] }));

  const save = async () => {
    if (!quote.items.length) { toast.error('La cotización no tiene piezas'); return; }
    if (quote.items.some(it => !(it.requested_text || it.name)?.trim())) { toast.error('Hay una línea sin texto'); return; }
    const payload = { ...quote, items: quote.items.map(it => ({ ...it, requested_text: it.requested_text || it.name || '' })) };
    try {
      setSaving(true);
      const saved = quote.id ? await customerQuoteService.update(quote.id, payload) : await customerQuoteService.create(payload);
      setQuote(saved);
      toast.success(isNew ? `Cotización ${saved.quote_number} guardada` : 'Cotización guardada');
      onSaved(saved);
    } catch (err) {
      toast.error(apiError(err, 'No se pudo guardar'));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(quoteMessage(quote, pendingPrices));
      toast.success('Copiada para WhatsApp');
    } catch {
      toast.error('El navegador no dejó copiar');
    }
  };

  const parsePrice = (v: string) => {
    const n = Number(v.replace(/[^\d]/g, ''));
    return v.trim() === '' ? null : n;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Cotizaciones</button>
        <h2 className="text-xl font-bold text-white">{quote.quote_number || 'Nueva cotización'}</h2>
        {quote.quote_number && <span className={`text-[11px] border rounded-full px-2 py-0.5 ${QUOTE_STATUS[quote.status].cls}`}>{QUOTE_STATUS[quote.status].label}</span>}
        <div className="flex-1" />
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <input type="checkbox" checked={pendingPrices} onChange={e => setPendingPrices(e.target.checked)} className="accent-[#62BE1B]" />
          Copiar con precio aproximado de lo pendiente
        </label>
        <button onClick={copy} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-kawa-green/50 text-kawa-green text-sm hover:bg-kawa-green/10">
          <Copy size={15} /> Copiar para WhatsApp
        </button>
        <button onClick={save} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-kawa-green text-black font-bold text-sm hover:bg-kawa-green-light disabled:opacity-50">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Guardar
        </button>
      </div>

      {/* Datos del cliente */}
      <div className="bg-kawa-gray border border-gray-800 rounded-xl p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div><label className={labelCls}>Cliente</label><input value={quote.customer_name || ''} onChange={e => set('customer_name', e.target.value || null)} className={inputCls} /></div>
        <div><label className={labelCls}>Contacto</label><input value={quote.customer_contact || ''} onChange={e => set('customer_contact', e.target.value || null)} placeholder="Teléfono o @usuario" className={inputCls} /></div>
        <div>
          <label className={labelCls}>Canal</label>
          <select value={quote.channel || ''} onChange={e => set('channel', e.target.value || null)} className={inputCls}>
            <option value="">—</option>
            {CHANNELS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Moto</label>
          <select value={quote.moto_model_id || ''} onChange={e => {
            const m = motos.find(x => x.id === e.target.value);
            setQuote(q => ({ ...q, moto_model_id: m?.id || null, moto_text: m ? (q.moto_text && q.moto_text.toLowerCase().includes(m.name.toLowerCase()) ? q.moto_text : m.name) : q.moto_text }));
          }} className={inputCls}>
            <option value="">{quote.moto_text || '—'}</option>
            {motos.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Estado</label>
          <select value={quote.status} onChange={e => set('status', e.target.value as QuoteStatus)} className={inputCls}>
            {(Object.keys(QUOTE_STATUS) as QuoteStatus[]).map(s => <option key={s} value={s}>{QUOTE_STATUS[s].label}</option>)}
          </select>
        </div>
        {quote.ai_notes && (
          <p className="sm:col-span-2 lg:col-span-5 text-xs text-purple-200 bg-purple-500/10 border border-purple-500/20 rounded-lg px-3 py-2">IA: {quote.ai_notes}</p>
        )}
        {quote.request_text && (
          <div className="sm:col-span-2 lg:col-span-5">
            <button onClick={() => setShowRequest(s => !s)} className="text-[11px] text-gray-400 hover:text-white">{showRequest ? 'Ocultar' : 'Ver'} el mensaje del cliente</button>
            {showRequest && <pre className="mt-2 whitespace-pre-wrap text-xs text-gray-300 bg-[#151515] border border-gray-800 rounded-lg p-3 max-h-64 overflow-y-auto font-sans">{quote.request_text}</pre>}
          </div>
        )}
      </div>

      {/* Totales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label={`En stock · ${totals.inStockCount} piezas`} value={cop(totals.inStock)} tone="green" />
        <Stat label={`Pendientes · ${totals.pendingCount} piezas`} value={totals.pending ? `≈ ${cop(totals.pending)}` : '—'} tone="yellow" hint="Precio de referencia de Impex, sin confirmar" />
        <Stat label="Descartadas" value={String(quote.items.filter(i => i.status === 'descartada').length)} />
        <Stat label="Líneas" value={String(quote.items.length)} />
      </div>

      {/* Piezas */}
      <div className="bg-kawa-gray border border-gray-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-gray-500 border-b border-gray-800">
              <th className="px-3 py-2 w-[22%]">Pidió</th>
              <th className="px-3 py-2">Pieza</th>
              <th className="px-3 py-2 w-32">Código</th>
              <th className="px-3 py-2 w-16">Cant.</th>
              <th className="px-3 py-2 w-32">Estado</th>
              <th className="px-3 py-2 w-32 text-right">Precio c/u</th>
              <th className="px-3 py-2 w-28 text-right">Subtotal</th>
              <th className="px-3 py-2 w-8"></th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((it, i) => (
              <tr key={i} className={`border-b border-gray-800/60 align-top ${it.status === 'descartada' ? 'opacity-50' : ''}`}>
                <td className="px-3 py-2">
                  <input value={it.requested_text} onChange={e => setItem(i, { requested_text: e.target.value })} placeholder="Lo que pidió el cliente" className={`${cellCls} text-gray-400`} />
                </td>
                <td className="px-3 py-2">
                  <input value={it.name || ''} onChange={e => setItem(i, { name: e.target.value || null })} placeholder="Sin ligar" className={`${cellCls} text-white`} />
                  {it.note && (
                    <p className="text-[11px] text-gray-500 mt-1 flex gap-1"><AlertTriangle size={11} className="shrink-0 mt-0.5 text-yellow-500/70" />{it.note}</p>
                  )}
                  {!!it.sold_out && <p className="text-[11px] text-red-300 mt-1">{it.sold_out} de las unidades ofrecidas ya no están en stock</p>}
                  {it.available !== undefined && it.available > 0 && it.status !== 'en_stock' && (
                    <p className="text-[11px] text-kawa-green mt-1">Hay {it.available} en stock</p>
                  )}
                </td>
                <td className="px-3 py-2">
                  <input value={it.part_no || ''} onChange={e => setItem(i, { part_no: e.target.value || null, code_verified: false })} className={`${cellCls} font-mono text-xs text-gray-200`} />
                  {it.code_verified && <p className="text-[10px] text-kawa-green mt-1 flex items-center gap-1"><CheckCircle2 size={10} /> Verificado en Impex</p>}
                </td>
                <td className="px-3 py-2">
                  <input type="number" min={1} value={it.quantity} onChange={e => setItem(i, { quantity: Math.max(1, Number(e.target.value) || 1) })} className={`${cellCls} text-white`} />
                </td>
                <td className="px-3 py-2">
                  <select value={it.status} onChange={e => setItem(i, { status: e.target.value as ItemStatus })} className={`w-full text-xs border rounded-full px-2 py-1 outline-none bg-transparent ${ITEM_STATUS[it.status].cls}`}>
                    {(Object.keys(ITEM_STATUS) as ItemStatus[]).map(s => <option key={s} value={s} className="bg-[#1e1e1e] text-white">{ITEM_STATUS[s].label}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <input
                    inputMode="numeric"
                    value={it.unit_price === null ? '' : it.unit_price.toLocaleString('es-CO')}
                    onChange={e => setItem(i, { unit_price: parsePrice(e.target.value) })}
                    placeholder={it.status === 'pendiente' ? 'por analizar' : ''}
                    className={`${cellCls} text-right font-mono ${it.status === 'en_stock' ? 'text-kawa-green' : 'text-gray-300'}`}
                  />
                  {it.status === 'pendiente' && it.reference_price ? <p className="text-[10px] text-gray-500 mt-1 text-right">ref. Impex {cop(it.reference_price)}</p> : null}
                </td>
                <td className="px-3 py-2 text-right font-mono text-gray-200 whitespace-nowrap">{it.unit_price ? cop(it.unit_price * it.quantity) : '—'}</td>
                <td className="px-3 py-2">
                  <button onClick={() => removeItem(i)} className="p-1.5 text-gray-500 hover:text-red-400" title="Quitar"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={addItem} className="w-full flex items-center justify-center gap-2 py-2.5 text-sm text-gray-400 hover:text-white border-t border-gray-800">
          <Plus size={15} /> Agregar pieza
        </button>
      </div>

      <div>
        <label className={labelCls}>Notas</label>
        <textarea value={quote.notes || ''} onChange={e => set('notes', e.target.value || null)} rows={2} className={inputCls} />
      </div>
    </div>
  );
}

function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: 'green' | 'yellow'; hint?: string }) {
  return (
    <div className="bg-kawa-gray border border-gray-800 rounded-xl px-4 py-3" title={hint}>
      <p className="text-[11px] uppercase tracking-wider text-gray-500">{label}</p>
      <p className={`text-lg font-bold font-mono ${tone === 'green' ? 'text-kawa-green' : tone === 'yellow' ? 'text-yellow-300' : 'text-white'}`}>{value}</p>
    </div>
  );
}
