import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Wand2 } from 'lucide-react';
import type { BatchItem, BatchQuote } from '../types/batch';
import { checkQuote } from '../Utils/batchView';
import BatchMatchModal from './BatchMatchModal';

// Compara el lote con la cotización de Impex de la que salió
export default function BatchQuoteCheck({ batchId, quote, items, onChanged }: { batchId: string; quote: BatchQuote; items: BatchItem[]; onChanged: () => void }) {
  const rows = useMemo(() => checkQuote(quote, items), [quote, items]);
  const wrong = rows.filter(r => r.ordered !== r.here);
  const [open, setOpen] = useState(false);
  const [matching, setMatching] = useState(false);

  return (
    <div className={`rounded-lg border text-sm ${wrong.length ? 'border-yellow-600/50 bg-yellow-500/5' : 'border-kawa-green/30 bg-kawa-green/5'}`}>
      <div className="flex items-center gap-2 pr-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex-1 flex items-center gap-2 px-3 py-2 text-left">
        {wrong.length ? <AlertTriangle size={16} className="text-yellow-400 shrink-0" /> : <CheckCircle2 size={16} className="text-kawa-green shrink-0" />}
        <span className="text-gray-200 flex-1">
          {wrong.length
            ? `${wrong.length} ${wrong.length === 1 ? 'código no coincide' : 'códigos no coinciden'} con ${quote.quote_number}`
            : `Todo coincide con ${quote.quote_number}: ${rows.length} códigos`}
        </span>
        {open ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
      </button>
      {wrong.length > 0 && (
        <button type="button" onClick={() => setMatching(true)} className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-kawa-green text-black text-xs font-semibold hover:bg-kawa-green-light whitespace-nowrap">
          <Wand2 size={14} /> Cuadrar con Impex
        </button>
      )}
      </div>
      {matching && <BatchMatchModal batchId={batchId} onClose={() => setMatching(false)} onDone={() => { setMatching(false); onChanged(); }} />}
      {open && (
        <div className="overflow-x-auto border-t border-gray-800">
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-500 text-left">
                <th className="px-3 py-1.5 font-medium">Código</th>
                <th className="px-3 py-1.5 font-medium">Pieza</th>
                <th className="px-3 py-1.5 font-medium text-right">Pedidas</th>
                <th className="px-3 py-1.5 font-medium text-right">En el lote</th>
                <th className="px-3 py-1.5 font-medium">Resultado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const diff = r.here - r.ordered;
                return (
                  <tr key={r.code + r.name} className="border-t border-gray-800/60">
                    <td className="px-3 py-1.5 font-mono text-xs text-kawa-green whitespace-nowrap">{r.code}</td>
                    <td className="px-3 py-1.5 text-gray-300">{r.name}</td>
                    <td className="px-3 py-1.5 text-right text-white">{r.ordered}</td>
                    <td className="px-3 py-1.5 text-right text-white">{r.here}</td>
                    <td className={`px-3 py-1.5 whitespace-nowrap ${diff ? 'text-yellow-400' : 'text-gray-500'}`}>
                      {diff === 0 ? 'Bien' : diff < 0 ? `Faltan ${-diff}` : r.ordered ? `Sobran ${diff}` : 'No estaba en la cotización'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
