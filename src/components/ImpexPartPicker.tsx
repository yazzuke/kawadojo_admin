import { useEffect, useMemo, useState } from 'react';
import { Layers, Loader2, Search, X } from 'lucide-react';
import { impexService } from '../services/Impex';
import type { SavedImpexPart } from '../types/impex';

interface Props {
  picked: SavedImpexPart | null;
  onPick: (part: SavedImpexPart | null) => void;
}

const partName = (p: SavedImpexPart) => p.name_es || p.name_en || p.name_ja || p.part_no;

// Busca en las piezas guardadas de Impex para llenar una ficha nueva con su nombre, código, categoría y motos
export default function ImpexPartPicker({ picked, onPick }: Props) {
  const [parts, setParts] = useState<SavedImpexPart[] | null>(null);
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    impexService.getSavedParts().then(r => setParts(r.data)).catch(() => setParts([]));
  }, []);

  const results = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!parts || !t) return [];
    const digits = t.replace(/[^0-9a-z]/g, '');
    return parts
      .filter(p => partName(p).toLowerCase().includes(t)
        || (digits.length >= 3 && (p.part_no_raw || p.part_no).toLowerCase().replace(/[^0-9a-z]/g, '').includes(digits))
        || (p.compatibility || []).some(c => c.moto_models.name.toLowerCase().includes(t)))
      // Primero las que todavía no tienen ficha
      .sort((a, b) => Number(!!a.master_id) - Number(!!b.master_id))
      .slice(0, 12);
  }, [parts, term]);

  if (picked) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm bg-blue-500/10 border border-blue-500/30 rounded-lg px-3 py-2">
        <span className="text-blue-200">Llenada desde Impex:</span>
        <span className="text-white">{partName(picked)}</span>
        <span className="font-mono text-[11px] text-kawa-green/80 bg-kawa-green/10 border border-kawa-green/20 rounded px-1.5 py-px">{picked.part_no}</span>
        <span className="text-[11px] text-gray-400">Al crearla, la pieza de Impex queda ligada a esta ficha.</span>
        <button onClick={() => onPick(null)} className="ml-auto text-gray-400 hover:text-white" title="Empezar en blanco"><X size={16} /></button>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={term}
          onChange={e => { setTerm(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Llenar desde Impex: busca por nombre, código o moto (ej. disco clutch ninja 400, 13088-0592)"
          className="w-full bg-[#1e1e1e] border border-blue-500/40 text-white text-sm rounded-lg pl-9 pr-9 py-2 focus:border-blue-400 outline-none"
        />
        {parts === null && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-gray-500" />}
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-20 mt-1 w-full bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-xl max-h-80 overflow-y-auto">
          {results.map(p => (
            <button
              key={p.id}
              onMouseDown={e => e.preventDefault()}
              onClick={() => { onPick(p); setTerm(''); setOpen(false); }}
              className="w-full text-left px-3 py-2 hover:bg-[#2a2a2a] border-b border-gray-800/60 last:border-0"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-100 truncate">{partName(p)}</span>
                <span className="shrink-0 font-mono text-[11px] text-kawa-green/80">{p.part_no}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                {p.category?.name && <span className="text-gray-400">{p.category.name}</span>}
                {(p.compatibility || []).map(c => <span key={c.moto_models.id} className="px-1.5 rounded bg-blue-500/10 text-blue-300">{c.moto_models.name}</span>)}
                {p.master && <span className="flex items-center gap-1 text-yellow-300"><Layers size={10} /> Ya tiene ficha: {p.master.name}</span>}
              </div>
            </button>
          ))}
        </div>
      )}
      {open && term.trim() && parts && results.length === 0 && (
        <p className="absolute z-20 mt-1 w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-400">
          No está en tus piezas guardadas de Impex. Búscala primero en Impex → Consulta API y guárdala.
        </p>
      )}
    </div>
  );
}
