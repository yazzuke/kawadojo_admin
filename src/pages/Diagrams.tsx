import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Boxes, Check, ExternalLink, FileSearch, Loader2, Trash2, X } from 'lucide-react';
import { diagramService, type DiagramCross, type DiagramRow, type KitGroup } from '../services/diagramService';
import { apiError } from '../services/productMasterService';

const inputCls = 'bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:border-kawa-green outline-none';
const STATUS: Record<DiagramCross['status'], { label: string; cls: string }> = {
  nueva: { label: 'Lista para guardar', cls: 'text-kawa-green' },
  distinta: { label: 'Distinta a la guardada', cls: 'text-orange-300' },
  revisar: { label: 'Revisar', cls: 'text-yellow-400' },
  igual: { label: 'Guardada', cls: 'text-gray-400' },
  sin_diagrama: { label: 'Sin diagrama', cls: 'text-gray-500' },
};
const ORDER: DiagramCross['status'][] = ['nueva', 'distinta', 'revisar', 'igual', 'sin_diagrama'];

// Diagramas de Kawasaki: se pega el link y el sistema lee códigos y cantidades, y los cruza con las fichas
export default function DiagramsPage() {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const stop = useRef(false);
  const [diagrams, setDiagrams] = useState<DiagramRow[]>([]);
  const [cross, setCross] = useState<DiagramCross[]>([]);
  const [groups, setGroups] = useState<KitGroup[]>([]);
  const [units, setUnits] = useState<Record<string, string>>({}); // Lo que se va a guardar en cada ficha
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [d, c, g] = await Promise.all([diagramService.list(), diagramService.cross(), diagramService.kitGroups()]);
      setDiagrams(d);
      setCross([...c].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)));
      setGroups(g);
      setUnits(Object.fromEntries(c.map(r => [r.master_id, String(r.suggested ?? r.units_per_bike ?? '')])));
      setMarked(new Set(c.filter(r => r.status === 'nueva').map(r => r.master_id)));
    } catch (err) {
      toast.error(apiError(err, 'No se pudieron cargar los diagramas'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); return () => { stop.current = true; }; }, [load]);

  const read = async () => {
    stop.current = false;
    setProgress({ done: 0, total: 0, failed: 0 });
    let done = 0;
    let failed = 0;
    try {
      const found = await diagramService.inspect(url.trim());
      const pending = found.diagrams.filter(d => found.kind === 'diagram' || !d.imported);
      if (!pending.length) { toast.success('Esa moto ya estaba completa'); return; }
      setProgress({ done, total: pending.length, failed });
      // De a uno, para no cargar la página de Kawasaki
      for (const d of pending) {
        if (stop.current) break;
        try { await diagramService.import(d.url); done++; } catch (err) { failed++; if (pending.length === 1) throw err; }
        setProgress({ done, total: pending.length, failed });
      }
      if (done) toast.success(`${done} ${done === 1 ? 'diagrama leído' : 'diagramas leídos'}`);
      if (failed) toast.error(`${failed} no se pudieron leer. Dale "Leer" otra vez y sigue con los que faltan`);
      if (!failed && !stop.current) setUrl('');
    } catch (err) {
      toast.error(apiError(err, 'No se pudo leer ese link'));
    } finally {
      setProgress(null);
      if (done) load();
    }
  };

  const save = async () => {
    const items = cross.filter(r => marked.has(r.master_id)).map(r => ({ master_id: r.master_id, units_per_bike: Number(units[r.master_id]) || null }));
    if (items.some(i => !i.units_per_bike)) { toast.error('Hay fichas marcadas sin cantidad'); return; }
    try {
      setSaving(true);
      const res = await diagramService.apply(items);
      toast.success(`Cantidad guardada en ${res.updated} fichas`);
      load();
    } catch (err) {
      toast.error(apiError(err, 'No se pudo guardar'));
    } finally {
      setSaving(false);
    }
  };

  const bikes = useMemo(() => {
    const map = new Map<string, DiagramRow[]>();
    diagrams.forEach(d => { const k = `${d.model_name} ${d.year} · ${d.model_code}`; map.set(k, [...(map.get(k) ?? []), d]); });
    return [...map];
  }, [diagrams]);

  const removeBike = async (label: string, list: DiagramRow[]) => {
    if (!confirm(`¿Quitar los ${list.length} diagramas de ${label}? Las cantidades que ya guardaste en las fichas no se tocan.`)) return;
    try {
      for (const d of list) await diagramService.remove(d.id);
      toast.success('Diagramas quitados');
    } catch (err) {
      toast.error(apiError(err, 'No se pudieron quitar todos'));
    }
    load();
  };

  const toggle = (id: string) => setMarked(prev => { const next = new Set(prev); if (!next.delete(id)) next.add(id); return next; });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><FileSearch size={22} className="text-kawa-green" /> Diagramas</h1>
        <p className="text-sm text-gray-400 mt-1 max-w-2xl">
          Pega el link de un diagrama de Kawasaki, o el de toda la moto. Se leen los códigos y las cantidades y se cruzan con tus fichas, para saber cuántas lleva la moto.
        </p>
      </div>

      <form onSubmit={e => { e.preventDefault(); read(); }} className="bg-kawa-gray border border-gray-800 rounded-xl p-4 space-y-3">
        <label htmlFor="diagram-url" className="block text-xs text-gray-400">Link de kawasaki.com</label>
        <div className="flex flex-wrap gap-2">
          <input id="diagram-url" type="url" required value={url} onChange={e => setUrl(e.target.value)} disabled={!!progress} className={`${inputCls} flex-1 min-w-60`} placeholder="https://www.kawasaki.com/en-us/owner-center/parts/2017/EX300AHF" />
          <button type="submit" disabled={!!progress} className="flex items-center gap-2 bg-kawa-green text-black text-sm font-bold px-4 py-2 rounded-lg hover:bg-kawa-green-light disabled:opacity-50">
            {progress && <Loader2 size={15} className="animate-spin" />} Leer
          </button>
          {progress && progress.total > 1 && <button type="button" onClick={() => { stop.current = true; }} className="flex items-center gap-1 text-sm text-gray-300 border border-gray-700 px-3 py-2 rounded-lg"><X size={14} /> Parar</button>}
        </div>
        {progress && progress.total > 1 && (
          <div>
            <progress value={progress.done + progress.failed} max={progress.total} className="w-full accent-[#62be1b]" aria-label="Diagramas leídos" />
            <p className="text-xs text-gray-400">{progress.done} de {progress.total}{progress.failed ? ` · ${progress.failed} con error` : ''}</p>
          </div>
        )}
        {bikes.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {bikes.map(([label, list]) => (
              <span key={label} className="inline-flex items-center gap-2 text-xs text-gray-300 border border-gray-700 rounded-full pl-3 pr-1.5 py-1">
                {label} · {list.length} {list.length === 1 ? 'diagrama' : 'diagramas'}
                <button type="button" onClick={() => removeBike(label, list)} aria-label={`Quitar ${label}`} title="Quitar" className="p-1 text-gray-500 hover:text-red-400"><Trash2 size={12} /></button>
              </span>
            ))}
          </div>
        )}
      </form>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-kawa-green" /></div>
      ) : (
        <>
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-lg font-bold text-white">Cuántas lleva la moto</h2>
              <button onClick={save} disabled={saving || !marked.size} className="flex items-center gap-2 bg-kawa-green text-black text-sm font-bold px-4 py-2 rounded-lg hover:bg-kawa-green-light disabled:opacity-50">
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Guardar {marked.size} marcadas
              </button>
            </div>
            <div className="overflow-x-auto border border-gray-800 rounded-xl" tabIndex={0} role="region" aria-label="Cuántas lleva la moto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 bg-[#1a1a1a]">
                  <tr><th scope="col" className="p-3 w-10"><span className="sr-only">Marcar</span></th><th scope="col" className="p-3">Ficha</th><th scope="col" className="p-3">Lleva</th><th scope="col" className="p-3">Stock</th><th scope="col" className="p-3">Estado</th><th scope="col" className="p-3">Según Kawasaki</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {cross.map(r => (
                    <tr key={r.master_id} className="align-top">
                      <td className="p-3"><input type="checkbox" checked={marked.has(r.master_id)} onChange={() => toggle(r.master_id)} aria-label={`Marcar ${r.name}`} className="accent-[#62be1b]" /></td>
                      <th scope="row" className="p-3 font-normal text-white min-w-52">{r.name}<span className="block font-mono text-xs text-kawa-green">{r.oem_code}</span></th>
                      <td className="p-3">
                        <input type="number" min={1} max={99} value={units[r.master_id] ?? ''} aria-label={`Cuántas lleva: ${r.name}`}
                          onChange={e => { const v = e.target.value; setUnits(prev => ({ ...prev, [r.master_id]: v })); setMarked(prev => new Set(prev).add(r.master_id)); }}
                          className={`${inputCls} w-16 px-2 py-1`} />
                      </td>
                      <td className="p-3 text-gray-300">{r.stock}{r.incoming ? ` +${r.incoming}` : ''}</td>
                      <td className={`p-3 min-w-40 ${STATUS[r.status].cls}`}>
                        {STATUS[r.status].label}
                        {r.status === 'distinta' && <span className="block text-xs">Guardada: {r.units_per_bike}</span>}
                        {r.reasons.map(x => <span key={x} className="block text-xs">{x}</span>)}
                      </td>
                      <td className="p-3 text-xs text-gray-400 min-w-56">
                        {r.sources.map(s => (
                          <a key={s.diagram_id} href={s.url} target="_blank" rel="noopener noreferrer" className="block hover:text-white">
                            {s.quantity ?? '?'} × {s.name} · {s.diagram}, {s.model} {s.year} <ExternalLink size={10} className="inline" />
                          </a>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {groups.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-1">Kits que puedes armar</h2>
              <p className="text-sm text-gray-400 mb-3">Piezas tuyas que salen en el mismo diagrama. Revisa cuáles van juntas antes de crear el kit.</p>
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
                {groups.map(g => (
                  <div key={g.diagram_id} className="bg-kawa-gray border border-gray-800 rounded-xl p-4 flex flex-col gap-3">
                    <div>
                      <h3 className="text-white font-semibold">{g.diagram}</h3>
                      <p className="text-xs text-gray-400">{g.model} {g.year} · {g.complete ? `alcanza para ${g.kits_possible}` : 'faltan piezas'}</p>
                    </div>
                    <ul className="text-xs text-gray-300 space-y-1 flex-1">
                      {g.pieces.map(p => (
                        <li key={p.master_id} className="flex justify-between gap-2"><span>{p.quantity} × {p.name}</span><span className={p.missing ? 'text-red-300 whitespace-nowrap' : 'text-gray-500 whitespace-nowrap'}>{p.missing ? `faltan ${p.missing}` : `${p.stock} disp.`}</span></li>
                      ))}
                    </ul>
                    <button onClick={() => navigate('/kits', { state: { draft: { name: `Kit ${g.diagram} ${g.model}`, items: g.pieces.map(p => ({ master_id: p.master_id, quantity: p.quantity })) } } })}
                      className="flex items-center justify-center gap-2 text-sm font-semibold border border-kawa-green text-kawa-green rounded-lg px-3 py-2 hover:bg-kawa-green hover:text-black">
                      <Boxes size={15} /> Armar kit con estas
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
