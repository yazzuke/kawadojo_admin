import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, ImagePlus, Loader2, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import {
  customerQuoteService, cop, QUOTE_STATUS,
  type CustomerQuote, type QuoteStatus,
} from '../services/customerQuoteService';
import { apiError } from '../services/productMasterService';
import { modelService } from '../services/modelService';
import { imageToDataUrl } from '../Utils/imageResize';
import QuoteEditor from '../components/customerQuotes/QuoteEditor';

const emptyQuote = (): CustomerQuote => ({
  customer_name: null, customer_contact: null, channel: 'whatsapp', moto_model_id: null, moto_text: null,
  request_text: null, status: 'borrador', notes: null, ai_notes: null, items: [],
});

const MAX_IMAGES = 4;

// Cotizaciones a clientes: pegas lo que te piden y la IA busca cada pieza en la tienda
export default function CustomerQuotesPage() {
  const [quotes, setQuotes] = useState<CustomerQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<QuoteStatus | ''>('');
  const [term, setTerm] = useState('');
  const [editing, setEditing] = useState<CustomerQuote | null>(null);
  const [motos, setMotos] = useState<Array<{ id: string; name: string }>>([]);

  // Nueva cotización con IA
  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [motoHint, setMotoHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setQuotes(await customerQuoteService.list({ status, q: term.trim() }));
    } catch (err) {
      toast.error(apiError(err, 'No se pudieron cargar las cotizaciones'));
    } finally {
      setLoading(false);
    }
  }, [status, term]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    modelService.getAll().then(list => setMotos(list.map(m => ({ id: m.id, name: m.name })))).catch(() => { /* sin motos */ });
  }, []);

  const addImages = async (files: Blob[]) => {
    const room = MAX_IMAGES - images.length;
    if (room <= 0) { toast.error(`Máximo ${MAX_IMAGES} pantallazos`); return; }
    try {
      const urls = await Promise.all(files.filter(f => f.type.startsWith('image/')).slice(0, room).map(f => imageToDataUrl(f)));
      setImages(prev => [...prev, ...urls]);
    } catch {
      toast.error('No se pudo leer la imagen. Si es HEIC, mándala como pantallazo o JPG.');
    }
  };

  // Pegar un pantallazo con Ctrl+V en el cuadro de texto
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.items).filter(i => i.type.startsWith('image/')).map(i => i.getAsFile()).filter((f): f is File => !!f);
    if (files.length) { e.preventDefault(); addImages(files); }
  };

  const analyze = async () => {
    if (!text.trim() && !images.length) { toast.error('Pega el mensaje del cliente o un pantallazo'); return; }
    try {
      setAnalyzing(true);
      const draft = await customerQuoteService.analyze({ text, images, moto: motoHint || undefined });
      const inStock = draft.items.filter(i => i.status === 'en_stock').length;
      toast.success(`${draft.items.length} piezas: ${inStock} en stock, ${draft.items.length - inStock} pendientes`);
      setEditing({ ...emptyQuote(), ...draft, request_text: text || null });
      setText(''); setImages([]); setMotoHint('');
    } catch (err) {
      toast.error(apiError(err, 'La IA no pudo leer el pedido'));
    } finally {
      setAnalyzing(false);
    }
  };

  const open = async (q: CustomerQuote) => {
    try { setEditing(await customerQuoteService.get(q.id!)); } catch (err) { toast.error(apiError(err, 'No se pudo abrir')); }
  };

  const remove = async (q: CustomerQuote) => {
    if (!confirm(`¿Borrar la cotización ${q.quote_number}?`)) return;
    try { await customerQuoteService.remove(q.id!); toast.success('Cotización borrada'); load(); } catch (err) { toast.error(apiError(err, 'No se pudo borrar')); }
  };

  if (editing) {
    return (
      <div className="p-1">
        <QuoteEditor
          key={editing.id || 'nueva'}
          initial={editing}
          motos={motos}
          onBack={() => { setEditing(null); load(); }}
          onSaved={q => setEditing(q)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Cotizaciones clientes</h1>
        <p className="text-gray-400 mt-1">Pega lo que te pide el cliente y la IA busca cada pieza en la tienda: lo que está en stock sale con precio y lo demás queda pendiente para analizar.</p>
      </div>

      {/* Nueva con IA */}
      <div className="bg-kawa-gray border border-purple-500/30 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-white font-semibold"><Sparkles size={18} className="text-purple-300" /> Cotizar con IA</div>
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onPaste={onPaste}
          rows={6}
          placeholder={'Pega aquí el mensaje del cliente, o un pantallazo con Ctrl+V.\n\nNinja 300 - Listado Empaques, Retenes y Orings\nEMPAQUES: Empaque de culata, Empaque de cilindro...'}
          className="w-full bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg px-3 py-2 focus:border-purple-400 outline-none"
        />
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((src, i) => (
              <div key={i} className="relative group">
                <img src={src} alt="" className="h-24 rounded-lg border border-gray-700 object-cover" />
                <button onClick={() => setImages(prev => prev.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100"><X size={12} /></button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => fileInput.current?.click()} className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white px-3 py-2 border border-gray-700 rounded-lg">
            <ImagePlus size={15} /> Subir pantallazo
          </button>
          <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={e => { addImages(Array.from(e.target.files || [])); e.target.value = ''; }} />
          <select value={motoHint} onChange={e => setMotoHint(e.target.value)} className="bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg px-3 py-2 outline-none">
            <option value="">Moto: que la saque la IA</option>
            {motos.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
          </select>
          <div className="flex-1" />
          <button onClick={() => setEditing(emptyQuote())} className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white px-3 py-2 border border-gray-700 rounded-lg">
            <Plus size={15} /> A mano
          </button>
          <button onClick={analyze} disabled={analyzing} className="flex items-center gap-2 bg-purple-500 text-white font-bold px-4 py-2 rounded-lg hover:bg-purple-400 disabled:opacity-50 text-sm">
            {analyzing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {analyzing ? 'Buscando las piezas...' : 'Cotizar con IA'}
          </button>
        </div>
        {analyzing && <p className="text-[11px] text-gray-500">Lee el pedido, busca cada pieza en fichas, inventario y piezas de Impex, y revisa en Impex los códigos que no tengas. Puede tardar un minuto.</p>}
      </div>

      {/* Lista */}
      <div className="bg-kawa-gray border border-gray-800 rounded-xl">
        <div className="p-3 flex flex-wrap gap-2 items-center border-b border-gray-800">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Cliente, número, pieza o código..." className="w-full bg-[#1e1e1e] border border-gray-700 text-white text-sm rounded-lg pl-9 pr-3 py-2 focus:border-kawa-green outline-none" />
          </div>
          {(['', 'borrador', 'enviada', 'aceptada', 'perdida'] as const).map(s => (
            <button
              key={s || 'todas'}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 rounded-full text-xs border ${status === s ? 'border-kawa-green bg-kawa-green/15 text-kawa-green' : 'border-gray-700 text-gray-300 hover:border-gray-500'}`}
            >
              {s ? QUOTE_STATUS[s].label : 'Todas'}
            </button>
          ))}
          {loading && <Loader2 size={16} className="animate-spin text-gray-400" />}
        </div>
        <div className="divide-y divide-gray-800">
          {quotes.map(q => (
            <div key={q.id} onClick={() => open(q)} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/[0.02] cursor-pointer">
              <FileText size={18} className="text-gray-500" />
              <div className="min-w-[180px]">
                <p className="text-white font-semibold">{q.quote_number} <span className="text-gray-400 font-normal">· {q.customer_name || 'Sin nombre'}</span></p>
                <p className="text-[11px] text-gray-500">
                  {q.created_at ? new Date(q.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }) : ''}
                  {q.moto_text ? ` · ${q.moto_text}` : ''} · {q.items.length} piezas
                </p>
              </div>
              <span className={`text-[11px] border rounded-full px-2 py-0.5 ${QUOTE_STATUS[q.status].cls}`}>{QUOTE_STATUS[q.status].label}</span>
              <div className="flex-1" />
              <div className="text-right text-xs">
                <p className="text-kawa-green font-mono">{q.in_stock_count} en stock · {cop(q.in_stock_total)}</p>
                {!!q.pending_count && <p className="text-yellow-300">{q.pending_count} pendientes</p>}
              </div>
              <button onClick={e => { e.stopPropagation(); remove(q); }} className="p-1.5 text-gray-500 hover:text-red-400" title="Borrar"><Trash2 size={14} /></button>
            </div>
          ))}
          {!loading && quotes.length === 0 && <p className="text-center text-gray-500 py-10 text-sm">Todavía no hay cotizaciones{status || term ? ' con esos filtros' : ''}</p>}
        </div>
      </div>
    </div>
  );
}
