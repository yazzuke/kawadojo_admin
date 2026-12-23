import { useMemo, useState } from 'react';
import { ArrowRight, Layers, Loader2, Search, Undo2 } from 'lucide-react';
import type { ProductMaster } from '../services/productMasterService';

interface Props {
  masters: ProductMaster[];
  loading: boolean;
  current: ProductMaster | null; // Ficha que tiene hoy
  chosen: ProductMaster | null;  // Ficha nueva (todavía sin guardar)
  productId: string;
  condition: string;
  price: number;
  suffix: string;
  photoCount: number;
  usePhotos: boolean;
  onChoose: (m: ProductMaster) => void;
  onUndo: () => void;
  onSuffix: (v: string) => void;
  onPrice: (price: number) => void;
  onUsePhotos: (v: boolean) => void;
}

const money = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const stockOf = (m: ProductMaster) => m.products.filter(p => p.in_stock).length;

// Al editar una unidad: muestra su ficha y deja pasarla a otra (ej. se creó como Separador B y era el A)
export default function MasterSwitcher({
  masters, loading, current, chosen, productId, condition, price, suffix, photoCount, usePhotos,
  onChoose, onUndo, onSuffix, onPrice, onUsePhotos,
}: Props) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');

  const results = useMemo(() => {
    const words = plain(term).split(/\s+/).filter(Boolean);
    const list = masters.filter(m => m.id !== current?.id);
    if (!words.length) return [];
    return list.filter(m => {
      const code = plain(m.oem_code || '');
      const text = `${plain(m.name)} ${code} ${code.replace(/-/g, '')}`;
      return words.every(w => text.includes(w));
    }).slice(0, 15);
  }, [masters, term, current]);

  // Precios que ya tienen las otras unidades de la ficha nueva, en la misma condición
  const prices = useMemo(() => {
    if (!chosen) return [];
    const others = chosen.products.filter(p => p.id !== productId && p.condition === condition && p.price > 0);
    return [...new Set(others.map(p => p.price))].sort((a, b) => b - a).slice(0, 4);
  }, [chosen, productId, condition]);

  const pick = (m: ProductMaster) => {
    onChoose(m);
    setOpen(false);
    setTerm('');
  };

  return (
    <div className="p-4 rounded-lg border border-kawa-green/30 bg-kawa-green/5 space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Layers size={16} className="text-kawa-green" />
        <span className="font-semibold text-kawa-green">Ficha</span>
        <span className={chosen ? 'text-gray-500 line-through' : 'text-white'}>
          {loading ? 'Cargando…' : current?.name ?? 'Sin ficha'}
        </span>
        {!chosen && current?.oem_code && <span className="font-mono text-xs text-gray-400">{current.oem_code}</span>}
        {chosen && (
          <>
            <ArrowRight size={14} className="text-gray-500" />
            <span className="text-white">{chosen.name}</span>
            {chosen.oem_code && <span className="font-mono text-xs text-kawa-green">{chosen.oem_code}</span>}
          </>
        )}
        <div className="ml-auto flex gap-3">
          {chosen && (
            <button type="button" onClick={onUndo} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white">
              <Undo2 size={12} /> Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            disabled={loading || !masters.length}
            className="text-xs font-semibold text-kawa-green hover:text-kawa-green-light disabled:opacity-50"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : open ? 'Cerrar' : 'Cambiar ficha'}
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              autoFocus
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault(); // Que Enter no guarde el producto
                if (results.length === 1) pick(results[0]);
              }}
              placeholder="Busca por nombre o código: separador a 300, 13089-0021"
              className="w-full pl-9 pr-3 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-kawa-green"
            />
          </div>
          {results.length > 0 && (
            <div className="max-h-60 overflow-y-auto rounded-lg border border-gray-800 divide-y divide-gray-800 bg-kawa-black">
              {results.map(m => (
                <button key={m.id} type="button" onClick={() => pick(m)} className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gray-800">
                  <span className="flex-1 text-gray-100">{m.name}</span>
                  {m.oem_code && <span className="font-mono text-xs text-kawa-green">{m.oem_code}</span>}
                  <span className="text-xs text-gray-500 whitespace-nowrap">{stockOf(m)} en stock</span>
                </button>
              ))}
            </div>
          )}
          {term.trim() && !results.length && (
            <p className="text-xs text-gray-400">No hay otra ficha con eso. Créala primero en Catálogo.</p>
          )}
        </div>
      )}

      {chosen && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Lote y unidad</label>
              <input
                value={suffix}
                onChange={(e) => onSuffix(e.target.value)}
                placeholder="Ej: 081-01"
                className="w-full px-3 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-kawa-green"
              />
            </div>
            <div className="text-xs text-gray-400 self-end space-y-1">
              <p>Precio actual: <span className="text-white">{money(price)}</span></p>
              {prices.length ? (
                <p className="flex flex-wrap items-center gap-1.5">
                  Otras de esta ficha:
                  {prices.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onPrice(p)}
                      disabled={p === price}
                      title="Usar este precio"
                      className="px-2 py-0.5 rounded border border-kawa-green/40 text-kawa-green hover:bg-kawa-green/20 disabled:opacity-50"
                    >
                      {money(p)}
                    </button>
                  ))}
                </p>
              ) : <p>Esta ficha no tiene otras unidades con precio.</p>}
            </div>
          </div>
          {photoCount > 0 ? (
            <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
              <input type="checkbox" checked={usePhotos} onChange={(e) => onUsePhotos(e.target.checked)} className="w-4 h-4 accent-[#62BE1B]" />
              Cambiar las fotos por las de la ficha nueva ({photoCount})
            </label>
          ) : (
            <p className="text-xs text-yellow-400">La ficha nueva no tiene fotos: quedan las que ya tiene esta unidad. Cámbialas abajo si no corresponden.</p>
          )}
          <p className="text-[11px] text-gray-500">
            Nombre, descripción, categoría, tag, código OEM y motos ya quedaron con los de la ficha nueva. Revisa el precio y dale Guardar.
          </p>
        </div>
      )}
    </div>
  );
}
