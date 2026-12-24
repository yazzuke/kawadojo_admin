import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Wand2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { batchesService } from '../services/batchesService';
import { apiError } from '../services/productMasterService';
import type { QuoteMatchPlan } from '../types/batch';

interface Props { batchId: string; onClose: () => void; onDone: () => void }

const money = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;

// Vista previa de lo que se corrige para que el lote quede igual a la cotización de Impex
export default function BatchMatchModal({ batchId, onClose, onDone }: Props) {
  const [plan, setPlan] = useState<QuoteMatchPlan | null>(null);
  const [error, setError] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set());          // Grupos que no se aplican
  const [prices, setPrices] = useState<Record<string, string>>({}); // Precio nuevo; vacío = dejar el que tiene
  const [relink, setRelink] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    batchesService.getQuoteMatch(batchId)
      .then(p => { if (alive) setPlan(p); })
      .catch((err: unknown) => { if (alive) setError(apiError(err, 'No se pudo comparar con la cotización')); });
    return () => { alive = false; };
  }, [batchId]);

  const groups = plan?.groups ?? [];
  const chosen = groups.filter(g => !off.has(g.key));
  const units = chosen.reduce((sum, g) => sum + g.changes.length, 0);
  const wrongLinks = chosen.filter(g => g.relink);

  const toggle = (key: string) => setOff(prev => {
    const next = new Set(prev);
    if (!next.delete(key)) next.add(key);
    return next;
  });

  const close = () => { if (!saving) onClose(); };

  const apply = async () => {
    setSaving(true);
    try {
      const items = chosen.flatMap(g => {
        const price = Number(prices[g.key]) || undefined;
        return g.changes.map(c => ({ item_id: c.item_id, price: g.kind === 'ficha' ? price : undefined }));
      });
      const r = await batchesService.applyQuoteMatch(batchId, items, relink && wrongLinks.length > 0);
      toast.success(`${r.changed} ${r.changed === 1 ? 'unidad corregida' : 'unidades corregidas'}`);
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

          {groups.map(g => {
            const on = !off.has(g.key);
            const current = [...new Set(g.changes.map(c => c.price))];
            return (
              <div key={g.key} className={`rounded-lg border p-3 space-y-2 ${on ? 'border-kawa-green/40 bg-kawa-green/5' : 'border-gray-800 opacity-60'}`}>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={on} onChange={() => toggle(g.key)} className="mt-1 w-4 h-4 accent-[#62BE1B]" />
                  <span className="flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2 text-white font-semibold">
                      {g.changes.length} {g.changes.length === 1 ? 'unidad' : 'unidades'}
                      <span className="font-mono text-xs text-gray-400">{g.from_code ?? 'Sin código'}</span>
                      <ArrowRight size={14} className="text-gray-500" />
                      <span className="font-mono text-xs text-kawa-green">{g.to_code}</span>
                    </span>
                    <span className="block text-gray-400">En Impex: {g.part_name ?? 'sin nombre'}</span>
                    {g.note && <span className="block text-yellow-400 text-xs">{g.note}</span>}
                  </span>
                </label>

                <ul className="pl-7 space-y-1 text-xs">
                  {g.changes.map(c => (
                    <li key={c.item_id} className="text-gray-400">
                      {c.new_name
                        ? <><span className="line-through">{c.product_name}</span> <span className="text-gray-100">{c.new_name}</span></>
                        : <span className="text-gray-200">{c.product_name}</span>}
                    </li>
                  ))}
                </ul>

                {g.kind === 'ficha' && on && (
                  <div className="pl-7 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                    <label className="flex items-center gap-2">
                      Precio de venta
                      <input
                        inputMode="numeric"
                        value={prices[g.key] ?? ''}
                        onChange={(e) => setPrices({ ...prices, [g.key]: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                        placeholder={current.length === 1 ? String(current[0]) : 'El que tiene'}
                        className="w-28 px-2 py-1 bg-kawa-black border border-gray-700 rounded text-white focus:outline-none focus:border-kawa-green"
                      />
                    </label>
                    {g.prices.map(p => (
                      <button key={p} type="button" onClick={() => setPrices({ ...prices, [g.key]: String(p) })} className="px-2 py-1 rounded border border-kawa-green/40 text-kawa-green hover:bg-kawa-green/20">
                        {money(p)}
                      </button>
                    ))}
                    <span>Vacío: queda en {current.map(money).join(' / ')}</span>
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

        <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-800">
          <button type="button" onClick={close} disabled={saving} className="px-4 py-2 text-sm text-gray-300 hover:text-white">Cancelar</button>
          <button
            type="button" onClick={apply} disabled={saving || !units}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-kawa-green text-black text-sm font-semibold hover:bg-kawa-green-light disabled:opacity-50"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? 'Corrigiendo…' : `Corregir ${units} ${units === 1 ? 'unidad' : 'unidades'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
