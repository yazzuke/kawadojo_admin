import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { ProductMaster } from '../services/productMasterService';
import { searchMasters } from '../Utils/masterSearch';

const MAX = 30;

// Buscador de fichas por nombre o código. Queda abierto para agregar varias seguidas
export default function MasterPicker({ masters, onPick }: { masters: ProductMaster[]; onPick: (id: string) => void }) {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const found = useMemo(() => searchMasters(masters, term), [masters, term]);
  const shown = found.slice(0, MAX);
  const current = Math.min(active, shown.length - 1);

  useEffect(() => {
    list.current?.children[current]?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const pick = (m: ProductMaster) => {
    onPick(m.id);
    setTerm('');
    setActive(0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive(Math.max(0, Math.min(shown.length - 1, current + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && shown[current]) pick(shown[current]);
    }
  };

  return (
    <div>
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={term}
          onChange={e => { setTerm(e.target.value); setActive(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          role="combobox" aria-expanded={open} aria-controls="fichas-encontradas" aria-label="Agregar ficha"
          placeholder="Agregar ficha: busca por nombre o código"
          className="w-full bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg pl-9 pr-3 py-2 focus:border-kawa-green outline-none"
        />
      </div>
      {open && (
        <div className="mt-1 border border-gray-700 rounded-lg bg-[#1a1a1a] overflow-hidden">
          {/* Sin perder el foco al hacer clic o mover la barra */}
          <div ref={list} id="fichas-encontradas" role="listbox" onMouseDown={e => e.preventDefault()} className="max-h-64 overflow-y-auto divide-y divide-gray-800">
            {shown.map((m, i) => (
              <button
                key={m.id} type="button" role="option" aria-selected={i === current} tabIndex={-1}
                onClick={() => pick(m)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gray-800 ${i === current ? 'bg-gray-800' : ''}`}
              >
                <span className="flex-1 min-w-0 text-gray-100">{m.name}</span>
                {m.oem_code && <span className="font-mono text-xs text-kawa-green whitespace-nowrap">{m.oem_code}</span>}
                <span className="text-xs text-gray-500 whitespace-nowrap">{m.products.filter(p => p.in_stock && !p.is_incoming).length} en stock</span>
              </button>
            ))}
          </div>
          {!shown.length && <p className="px-3 py-2 text-xs text-gray-400">No hay otra ficha con eso. Créala primero en Catálogo.</p>}
          {found.length > MAX && <p className="px-3 py-1.5 text-[11px] text-gray-500 border-t border-gray-800">{found.length - MAX} más: escribe para encontrarla.</p>}
        </div>
      )}
    </div>
  );
}
