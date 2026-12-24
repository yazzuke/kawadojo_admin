import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Loader2, Plus, Trash2, Wand2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { batchesService } from '../services/batchesService';
import { apiError } from '../services/productMasterService';
import type { QuoteMatchGroup, QuoteMatchPlan } from '../types/batch';

interface Props { batchId: string; onClose: () => void; onDone: () => void }

const money = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
const units = (n: number) => `${n} ${n === 1 ? 'unidad' : 'unidades'}`;
const priced = (g: QuoteMatchGroup) => g.kind === 'ficha' || g.kind === 'add';
const pricesNow = (g: QuoteMatchGroup) => [...new Set(g.changes.map(c => c.price).filter(p => p > 0))];

const LOOK = {
  remove: { title: 'Quitar', box: 'border-red-500/40 bg-red-500/5' },
  add: { title: 'Agregar', box: 'border-kawa-green/40 bg-kawa-green/5' },
  ficha: { title: 'Cambiar', box: 'border-blue-500/40 bg-blue-500/5' },
  code: { title: 'Corregir código', box: 'border-gray-700 bg-white/5' },
};

// Vista previa para dejar el lote igual a la cotización de Impex: qué se cambia, se quita y se agrega.
// Nada se guarda hasta que se confirma
export default function BatchMatchModal({ batchId, onClose, onDone }: Props) {
  const [plan, setPlan] = useState<QuoteMatchPlan | null>(null);
  const [error, setError] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set()); // Unidades desmarcadas
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [relink, setRelink] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    batchesService.getQuoteMatch(batchId)
      .then(p => {
        if (!alive) return;
        // El precio que ya tienen; las nuevas, el de Impex o el de otras unidades de su ficha
        setPrices(Object.fromEntries(p.groups.filter(priced).map(g => {
          const now = pricesNow(g);
          return [g.key, String((now.length === 1 ? now[0] : g.kind === 'add' ? g.prices[0] : '') || '')];
        })));
        setPlan(p);
      })
      .catch((err: unknown) => { if (alive) setError(apiError(err, 'No se pudo comparar con la cotización')); });
    return () => { alive = false; };
  }, [batchId]);

  const groups = plan?.groups ?? [];
  const chosenOf = (g: QuoteMatchGroup) => g.changes.filter(c => !off.has(c.item_id));
  const count = (kinds: string[]) => groups.filter(g => kinds.includes(g.kind)).reduce((sum, g) => sum + chosenOf(g).length, 0);
  const total = count(['ficha', 'code', 'add', 'remove']);
  const removing = count(['remove']);
  const wrongLinks = groups.filter(g => g.relink && chosenOf(g).length);
  const noPrice = groups.some(g => g.kind === 'add' && chosenOf(g).length > 0 && !Number(prices[g.key]));
  const summary = [
    count(['ficha', 'code']) && `corregir ${count(['ficha', 'code'])}`,
    removing && `quitar ${removing}`,
    count(['add']) && `agregar ${count(['add'])}`,
  ].filter(Boolean).join(', ');

  const toggle = (ids: string[], on: boolean) => setOff(prev => {
    const next = new Set(prev);
    ids.forEach(id => { if (on) next.delete(id); else next.add(id); });
    return next;
  });

  const close = () => { if (!saving) onClose(); };

  const apply = async () => {
    setSaving(true);
    try {
      const items = groups.flatMap(g => chosenOf(g).map(c => ({
        item_id: c.item_id,
        price: priced(g) ? Number(prices[g.key]) || undefined : undefined,
      })));
      const r = await batchesService.applyQuoteMatch(batchId, items, relink && wrongLinks.length > 0);
      const did = (n: number, verb: string) => n > 0 && `${units(n)} ${verb}${n === 1 ? '' : 's'}`;
      toast.success([did(r.changed, 'corregida'), did(r.removed, 'quitada'), did(r.added, 'agregada')].filter(Boolean).join(' · ') || 'Listo');
      if (r.removed < removing) toast.error('Alguna unidad no se quitó porque ya está en una orden');
      onDone();
    } catch (err: unknown) {
      toast.error(apiError(err, 'No se pudo cuadrar el lote'));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={close}>
      <div
        role="dialog" aria-modal="true" aria-label="Cuadrar con Impex"
        className="bg-kawa-gray border border-gray-800 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 p-4 border-b border-gray-800">
          <Wand2 size={18} className="text-kawa-green" />
          <h2 className="text-lg font-semibold text-white flex-1">Cuadrar con {plan?.quote_number ?? 'Impex'}</h2>
          <button type="button" onClick={close} aria-label="Cerrar" className="text-gray-400 hover:text-white"><X size={20} /></button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-sm">
          {error && <p className="text-red-400">{error}</p>}
          {!plan && !error && <p className="flex items-center gap-2 text-gray-400"><Loader2 size={16} className="animate-spin" /> Comparando…</p>}
          {plan?.problem && <p className="text-yellow-400">{plan.problem}</p>}
          {plan && !plan.problem && !groups.length && <p className="text-gray-300">No hay nada que corregir.</p>}
          {plan?.warnings.map(w => (
            <p key={w} className="flex gap-2 text-yellow-400"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> {w}</p>
          ))}

          {groups.map(g => {
            const on = chosenOf(g).length;
            const now = pricesNow(g);
            const code = g.from_code ?? 'Sin código';
            return (
              <div key={g.key} className={`rounded-lg border p-3 space-y-2 ${on ? LOOK[g.kind].box : 'border-gray-800 opacity-60'}`}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox" checked={on > 0} aria-label={`${LOOK[g.kind].title} ${g.to_code ?? code}`}
                    onChange={() => toggle(g.changes.map(c => c.item_id), on === 0)}
                    className="mt-1 w-4 h-4 accent-[#62BE1B]"
                  />
                  {g.photo && <img src={g.photo} alt="" className="w-12 h-12 rounded object-cover bg-gray-900" />}
                  <div className="flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 text-white font-semibold">
                      {g.kind === 'remove' && <Trash2 size={14} className="text-red-400" />}
                      {g.kind === 'add' && <Plus size={14} className="text-kawa-green" />}
                      {LOOK[g.kind].title} {units(on || g.changes.length)}
                      {g.kind !== 'add' && <span className="font-mono text-xs text-gray-400">{code}</span>}
                      {g.kind !== 'add' && g.to_code && <ArrowRight size={14} className="text-gray-500" />}
                      {g.to_code && <span className="font-mono text-xs text-kawa-green">{g.to_code}</span>}
                    </p>
                    {g.part_name && <p className="text-gray-400">En Impex: {g.part_name}</p>}
                    {g.master && <p className="text-gray-400">Ficha: <span className="text-gray-200">{g.master.name}</span></p>}
                    {g.cost !== null && <p className="text-gray-400">Costo de cada una: <span className="text-gray-200">{money(g.cost)}</span></p>}
                    {g.kind === 'remove' && <p className="text-red-300 text-xs">Se borran del inventario y no se pueden recuperar.</p>}
                    {g.kind === 'add' && <p className="text-gray-400 text-xs">Quedan {plan?.incoming ? 'en camino' : 'disponibles'}. Si alguna la pasaste a otro lote, desmárcala para no repetirla.</p>}
                    {g.notes.map(n => <p key={n} className="text-yellow-400 text-xs">{n}</p>)}
                  </div>
                </div>

                <ul className="pl-7 space-y-1 text-xs">
                  {g.changes.map(c => (
                    <li key={c.item_id}>
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox" checked={!off.has(c.item_id)}
                          onChange={(e) => toggle([c.item_id], e.target.checked)}
                          className="mt-0.5 accent-[#62BE1B]"
                        />
                        <span className="text-gray-100">
                          {c.product_name && (
                            <span className={g.kind === 'code' ? '' : 'line-through text-gray-400'}>{c.product_name}</span>
                          )} {c.new_name}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>

                {priced(g) && on > 0 && (
                  <div className="pl-7 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                    <label className="flex items-center gap-2">
                      Precio de venta
                      <input
                        inputMode="numeric"
                        value={prices[g.key] ? Number(prices[g.key]).toLocaleString('es-CO') : ''}
                        onChange={(e) => setPrices({ ...prices, [g.key]: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                        placeholder={g.kind === 'add' ? 'Falta el precio' : 'El que tiene'}
                        className={`w-28 px-2 py-1 bg-kawa-black border rounded text-white focus:outline-none focus:border-kawa-green ${g.kind === 'add' && !Number(prices[g.key]) ? 'border-yellow-500' : 'border-gray-700'}`}
                      />
                    </label>
                    {g.prices.map(p => (
                      <button key={p} type="button" onClick={() => setPrices({ ...prices, [g.key]: String(p) })} className="px-2 py-1 rounded border border-kawa-green/40 text-kawa-green hover:bg-kawa-green/20">
                        {money(p)}
                      </button>
                    ))}
                    {g.kind === 'ficha' && <span>Hoy: {now.map(money).join(' / ')}</span>}
                  </div>
                )}
              </div>
            );
          })}

          {wrongLinks.length > 0 && (
            <label className="flex items-start gap-3 text-gray-200 cursor-pointer">
              <input type="checkbox" checked={relink} onChange={(e) => setRelink(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#62BE1B]" />
              <span>
                Corregir también la pieza en Impex ({[...new Set(wrongLinks.map(g => g.to_code))].join(', ')})
                <span className="block text-xs text-gray-400">Tiene la ficha equivocada; sin esto el próximo lote sale mal otra vez.</span>
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 p-4 border-t border-gray-800">
          <p className="flex-1 text-xs text-gray-400">{noPrice ? 'Falta el precio de las unidades nuevas.' : total ? `Vas a ${summary}.` : ''}</p>
          <button type="button" onClick={close} disabled={saving} className="px-4 py-2 text-sm text-gray-300 hover:text-white">Cancelar</button>
          <button
            type="button" onClick={apply} disabled={saving || !total || noPrice}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-kawa-green text-black text-sm font-semibold hover:bg-kawa-green-light disabled:opacity-50"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? 'Aplicando…' : 'Confirmar y aplicar'}
          </button>
        </div>
      </div>
    </div>
  );
}
