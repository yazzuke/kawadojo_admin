import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, TrendingUp, X } from 'lucide-react';
import api from '../services/api';
import { apiError } from '../services/productMasterService';
import PriceAdjustBar from './PriceAdjustBar';
import { ROI_GOOD, cop, roi, roiTone, suggestedPrice, type RoundMode } from '../Utils/pricing';

interface PricingItem {
  product_id: string;
  name: string;
  oem_code: string | null;
  condition: string | null;
  landed: number;
  price: number;
  impex_price: number | null;
  sold: boolean;
}

interface BatchPricing {
  batch_number: string;
  costs: { purchase_total_cost: number; shipping_cost: number; customs_fees: number; additional_fees: number; total_cost: number };
  items: PricingItem[];
}

interface Props {
  batchId: string;
  onClose: () => void;
  onSaved: () => void;
}

// Repreciar un lote ya creado: con el costo real (cuando llega la aduana o el envío salió caro) sube los precios a la meta de ROI
export default function RepriceBatchModal({ batchId, onClose, onSaved }: Props) {
  const [data, setData] = useState<BatchPricing | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [targetRoi, setTargetRoi] = useState(ROI_GOOD);
  const [roundMode, setRoundMode] = useState<RoundMode>('calculado');
  const [syncMaster, setSyncMaster] = useState(true);
  const [syncImpex, setSyncImpex] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/batches/${batchId}/pricing`)
      .then(res => setData(res.data.data))
      .catch(err => { toast.error(apiError(err, 'No se pudo cargar el lote')); onClose(); });
  }, [batchId, onClose]);

  const items = data?.items ?? [];
  const open = items.filter(i => !i.sold);
  const priceOf = (it: PricingItem) => prices[it.product_id] ?? it.price;
  const below = open.filter(it => roi(it.landed, priceOf(it)) < targetRoi).length;
  const changedItems = open.filter(it => priceOf(it) !== it.price);
  const increase = changedItems.reduce((s, it) => s + priceOf(it) - it.price, 0);

  const raiseBelow = () => setPrices(prev => {
    const next = { ...prev };
    for (const it of open) {
      const current = next[it.product_id] ?? it.price;
      const target = suggestedPrice(it.landed, targetRoi, roundMode);
      if (roi(it.landed, current) < targetRoi && target > current) next[it.product_id] = target;
    }
    return next;
  });

  const save = async () => {
    if (!changedItems.length) { toast.error('No cambiaste ningún precio'); return; }
    try {
      setSaving(true);
      const res = await api.put(`/batches/${batchId}/pricing`, {
        prices: changedItems.map(it => ({ product_id: it.product_id, price: priceOf(it) })),
        sync_master: syncMaster,
        sync_impex: syncImpex,
      });
      const r = res.data.data as { updated: number; master_units: number; impex_parts: number };
      toast.success(`${r.updated} precios subidos${r.master_units ? ` · ${r.master_units} unidades más de las mismas fichas` : ''}${r.impex_parts ? ` · ${r.impex_parts} en Impex` : ''}`);
      onSaved();
    } catch (err) {
      toast.error(apiError(err, 'No se pudieron guardar los precios'));
    } finally {
      setSaving(false);
    }
  };

  const c = data?.costs;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-kawa-gray border border-gray-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-3 px-5 py-4 border-b border-gray-800">
          <div className="mr-auto">
            <h2 className="text-lg font-bold text-white flex items-center gap-2"><TrendingUp size={20} className="text-kawa-green" /> Repreciar {data?.batch_number ?? 'lote'}</h2>
            {c && (
              <p className="text-xs text-gray-400 mt-1">
                Compra {cop(c.purchase_total_cost)} · envío {cop(c.shipping_cost)} · aduana {cop(c.customs_fees)} · manejo {cop(c.additional_fees)} ={' '}
                <span className="text-white font-semibold">{cop(c.total_cost)}</span>
                <span className="block text-gray-500">Si la aduana o el envío cambiaron, corrígelos primero en "Editar" del lote.</span>
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white"><X size={18} /></button>
        </div>

        {!data ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-kawa-green" /></div>
        ) : (
          <>
            <div className="px-5 py-3 border-b border-gray-800">
              <PriceAdjustBar
                targetRoi={targetRoi}
                onTargetRoi={setTargetRoi}
                roundMode={roundMode}
                onRoundMode={setRoundMode}
                below={below}
                increase={increase}
                changed={changedItems.length}
                onRaiseBelow={raiseBelow}
                onResetPrices={() => setPrices({})}
              />
            </div>
            <div className="overflow-y-auto flex-1">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-kawa-gray">
                  <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500 border-b border-gray-800">
                    <th className="px-4 py-2">Producto</th>
                    <th className="px-2 py-2 text-right">Puesto aquí</th>
                    <th className="px-2 py-2 text-right">Precio</th>
                    <th className="px-4 py-2 text-right">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(it => {
                    const r = roi(it.landed, priceOf(it));
                    const target = suggestedPrice(it.landed, targetRoi, roundMode);
                    return (
                      <tr key={it.product_id} className={`border-b border-gray-800/60 ${it.sold ? 'opacity-50' : ''}`}>
                        <td className="px-4 py-2">
                          <p className="text-white">{it.name}</p>
                          <p className="text-[11px] text-gray-500 font-mono">
                            {it.oem_code || 'sin código'}
                            {it.sold && <span className="font-sans text-gray-400"> · vendido, no se cambia</span>}
                            {!it.sold && it.impex_price ? <span className="font-sans"> · ref. Impex {cop(it.impex_price)}</span> : null}
                          </p>
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-gray-300">{cop(it.landed)}</td>
                        <td className="px-2 py-2 text-right">
                          <input
                            inputMode="numeric"
                            disabled={it.sold}
                            value={Math.round(priceOf(it)).toLocaleString('es-CO')}
                            onChange={e => {
                              const n = Number(e.target.value.replace(/[^0-9]/g, ''));
                              setPrices(prev => ({ ...prev, [it.product_id]: Number.isFinite(n) ? n : 0 }));
                            }}
                            className={`w-28 bg-transparent border rounded px-2 py-1 text-right font-mono outline-none focus:border-kawa-green ${priceOf(it) !== it.price ? 'border-kawa-green/50 text-kawa-green' : 'border-gray-800 text-gray-200'}`}
                          />
                          {priceOf(it) !== it.price && <span className="block text-[10px] text-gray-600 line-through">{cop(it.price)}</span>}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-xs whitespace-nowrap">
                          <span className={roiTone(r)}>{r.toFixed(0)}%</span>
                          {!it.sold && r < targetRoi && (
                            <button onClick={() => setPrices(prev => ({ ...prev, [it.product_id]: target }))} className="block ml-auto text-[10px] text-kawa-green hover:underline">
                              → {cop(target)}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-t border-gray-800">
              <div className="mr-auto space-y-1 text-[11px] text-gray-400">
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={syncMaster} onChange={e => setSyncMaster(e.target.checked)} className="accent-[#62BE1B]" /> Mismo precio a las otras unidades de esa ficha en stock</label>
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={syncImpex} onChange={e => setSyncImpex(e.target.checked)} className="accent-[#62BE1B]" /> Actualizar el precio de referencia en Impex</label>
              </div>
              <button onClick={onClose} className="text-sm text-gray-300 hover:text-white px-4 py-2 border border-gray-700 rounded-lg">Cancelar</button>
              <button onClick={save} disabled={saving || !changedItems.length} className="flex items-center gap-2 bg-kawa-green text-black font-bold px-4 py-2 rounded-lg hover:bg-kawa-green-light text-sm disabled:opacity-40">
                {saving && <Loader2 size={16} className="animate-spin" />} Guardar {changedItems.length || ''} precios
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
