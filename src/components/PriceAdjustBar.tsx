import { TrendingUp } from 'lucide-react';
import { ROI_GOOD, ROI_MIN, ROUND_MODES, cop, type RoundMode } from '../Utils/pricing';

interface Props {
  targetRoi: number;
  onTargetRoi: (v: number) => void;
  roundMode: RoundMode;
  onRoundMode: (m: RoundMode) => void;
  below: number;          // Piezas por debajo de la meta
  increase: number;       // Cuánto más vendería el lote con los precios nuevos
  onRaiseBelow: () => void;
  onResetPrices: () => void;
  changed: number;        // Piezas con precio cambiado
}

// Barra para ajustar precios a la meta de ROI (ganancia sobre el costo puesto aquí)
export default function PriceAdjustBar({ targetRoi, onTargetRoi, roundMode, onRoundMode, below, increase, onRaiseBelow, onResetPrices, changed }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
      <span className="flex items-center gap-1.5 text-gray-300 font-semibold"><TrendingUp size={14} className="text-kawa-green" /> Meta ROI</span>
      <input type="range" min={10} max={100} step={5} value={targetRoi} onChange={e => onTargetRoi(Number(e.target.value))} className="accent-[#62BE1B] w-32" />
      <span className={`font-mono font-bold ${targetRoi < ROI_MIN ? 'text-red-400' : targetRoi < ROI_GOOD ? 'text-yellow-300' : 'text-kawa-green'}`}>{targetRoi}%</span>
      <select value={roundMode} onChange={e => onRoundMode(e.target.value as RoundMode)} className="bg-kawa-black border border-gray-700 rounded-lg px-2 py-1 text-gray-200 outline-none">
        {ROUND_MODES.map(m => <option key={m.value} value={m.value}>{m.label} ({m.example})</option>)}
      </select>
      <span className="text-gray-500">{below ? `${below} piezas bajo la meta` : 'Todas cumplen la meta'}</span>
      <div className="flex-1" />
      {changed > 0 && (
        <>
          <span className="text-kawa-green">+{cop(increase)} en ventas</span>
          <button onClick={onResetPrices} className="text-gray-400 hover:text-white">Volver a los precios de antes</button>
        </>
      )}
      <button
        onClick={onRaiseBelow}
        disabled={!below}
        className="px-3 py-1.5 rounded-lg bg-kawa-green/15 border border-kawa-green/40 text-kawa-green font-semibold hover:bg-kawa-green/25 disabled:opacity-40"
      >
        Subir las que están bajo la meta
      </button>
    </div>
  );
}
