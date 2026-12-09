import { useMemo, useState } from 'react';
import { X, Copy, Check, Download, Loader2, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import type { Product } from '../types/product';

// Cilindradas que sí son parte del nombre (Ninja 300, Versys 650...): nunca se quitan
const ENGINE_SIZES = new Set(['125', '150', '200', '250', '300', '400', '500', '600', '636', '650', '750', '800', '900', '1000']);

/** Nombre sin el lote interno ("… 009 NUEVO SELLADO 020-02"). Igual que withoutLot() de la tienda. */
function withoutLot(name: string): string {
  let s = name.replace(/\(DUPL\)/gi, ' ');
  s = s.replace(/(^|\s)-?0\d{2}[A-Z]?(\s*-\s*\d{1,3}[A-Z]?)?(?=\s|$)/gi, ' ');
  s = s.replace(/([A-Za-z]\d{3})-0\d$/, '$1');
  s = s.replace(/\s+/g, ' ').trim();
  const tail = s.match(/\s(\d{1,3})(\s*-\s*\d{1,3}|\s0\d)?$/);
  if (tail && !ENGINE_SIZES.has(tail[1])) s = s.slice(0, tail.index).trim();
  return s || name.trim();
}

/** Sin "NUEVO SELLADO" / "USADO": en Marketplace eso va en el título con otras palabras */
const withoutCondition = (name: string) =>
  name.replace(/\bnuevo\s+sellado\b/gi, ' ').replace(/\b(sellado|nuevo|usado)\b/gi, ' ').replace(/\s+/g, ' ').trim();

const TITLE_MAX = 99;

// Precio como lo escribes en tus publicaciones: $379,000.00
const fbPrice = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function buildTitle(p: Product): string {
  const name = withoutCondition(withoutLot(p.name));
  const state = p.condition === 'nuevo' ? 'Nuevo' : 'Usado';
  const tail = p.is_original ? `Kawasaki Original · ${state}` : `Kawasaki · ${state}`;
  const full = `${name} | ${tail}`;
  return full.length <= TITLE_MAX ? full : `${name.slice(0, TITLE_MAX - tail.length - 4).trim()}… | ${tail}`;
}

function buildDescription(p: Product): string {
  const name = withoutCondition(withoutLot(p.name));
  const kind =
    p.condition === 'nuevo'
      ? p.is_original ? 'OEM NUEVOS SELLADOS' : 'NUEVO'
      : p.is_original ? 'ORIGINAL USADO EN EXCELENTE ESTADO' : 'USADO EN EXCELENTE ESTADO';
  return [
    'Encuentra todos los repuestos para tu moto Kawasaki, Originales en excelente estado en:',
    '👉 kawadojo.com 👈',
    '+200 Clientes en todo Colombia.',
    'Disponible para entrega inmediata!',
    name,
    p.oem_code?.trim() || '',
    kind,
    ...p.compatible_models.map((m) => `🏍️ KAWASAKI ${m.name}`),
    `💸 ${fbPrice(p.price)}`,
    '🏠 Domicilio CONTRA ENTREGA Gratis en Localidades Cercanas (Bogotá).',
    '📍 Me ubico en Bogotá. Puede pasar a recogerlo a mi domicilio o solicitar envío contra-entrega. 🚚 Para el resto de ciudades (envíos nacionales), el flete corre por cuenta del comprador ✓.',
    'Entrego probado.',
    '✅ Cuento con Excelentes Referencias.. ⚠️ No ronque que está a buen precio y es original.',
    'Medios de Pago: Efectivo, Nequi, Daviplata o Davivienda. MercadoPago, Tarjeta de Credito',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Etiquetas de Marketplace (máximo 20): lo que la gente escribe al buscar */
function buildTags(p: Product): string[] {
  const name = withoutCondition(withoutLot(p.name));
  const part = name.split(/\s+(?=ninja|z\d|versys|klx|kle|er-?6|vulcan)/i)[0].trim();
  const tags = [
    part,
    p.oem_code?.trim() || '',
    'Kawasaki',
    'Repuestos Kawasaki',
    p.is_original ? 'Original Kawasaki' : '',
    ...p.compatible_models.map((m) => `Kawasaki ${m.name}`),
    ...p.compatible_models.map((m) => `${part} ${m.name}`),
  ].filter(Boolean);
  return [...new Set(tags.map((t) => t.slice(0, 50)))].slice(0, 20);
}

function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error('No se pudo copiar');
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        done ? 'bg-kawa-green text-black' : 'bg-gray-800 text-white hover:bg-gray-700'
      }`}
    >
      {done ? <Check size={15} /> : <Copy size={15} />}
      {done ? 'Copiado' : label}
    </button>
  );
}

function Field({ label, hint, value, children }: { label: string; hint?: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="bg-black/40 border border-gray-800 rounded-xl p-3">
      <div className="flex items-center justify-between gap-3 mb-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">{label}</p>
        <CopyButton text={value} />
      </div>
      {children ?? <p className="text-white break-words">{value}</p>}
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

/** Todo listo para pegar en una publicación de Facebook Marketplace, campo por campo, con las fotos en JPG. */
export default function MarketplaceModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const [title, setTitle] = useState(() => buildTitle(product));
  const [description, setDescription] = useState(() => buildDescription(product));
  const tags = useMemo(() => buildTags(product), [product]);
  const images = product.images.slice(0, 10);
  const [downloading, setDownloading] = useState<string | null>(null);

  const downloadImage = async (imageId: string, n: number) => {
    const res = await api.get(`/products/${product.id}/images/${imageId}/jpg`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${product.slug || 'repuesto'}-${n}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadOne = async (imageId: string, n: number) => {
    setDownloading(imageId);
    try {
      await downloadImage(imageId, n);
    } catch {
      toast.error('No se pudo bajar la foto');
    } finally {
      setDownloading(null);
    }
  };

  const downloadAll = async () => {
    setDownloading('all');
    try {
      for (const [i, img] of images.entries()) {
        await downloadImage(img.id, i + 1);
      }
      toast.success(`${images.length} fotos descargadas`);
    } catch {
      toast.error('No se pudieron bajar todas las fotos');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-kawa-gray border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-kawa-gray border-b border-gray-800 px-5 py-4 flex items-start justify-between gap-4 z-10">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Store size={20} className="text-kawa-green" /> Publicar en Marketplace
            </h2>
            <p className="text-sm text-gray-400">
              Copia cada campo y pégalo en Facebook en el mismo orden. Puedes cambiar el título y la descripción antes de copiar.
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X size={22} />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {!product.in_stock && (
            <p className="text-sm text-orange-300 bg-orange-500/10 border border-orange-500/30 rounded-lg px-3 py-2">
              Esta unidad está agotada. Publícala solo si la puedes volver a conseguir.
            </p>
          )}

          {/* Fotos */}
          <div className="bg-black/40 border border-gray-800 rounded-xl p-3">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Fotos ({images.length} de máximo 10)
              </p>
              {images.length > 0 && (
                <button
                  type="button"
                  onClick={downloadAll}
                  disabled={downloading !== null}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-kawa-green text-black hover:bg-kawa-green-light disabled:opacity-50"
                >
                  {downloading === 'all' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                  Bajar todas en JPG
                </button>
              )}
            </div>
            {images.length === 0 ? (
              <p className="text-sm text-gray-500">Esta unidad no tiene fotos.</p>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => downloadOne(img.id, i + 1)}
                    disabled={downloading !== null}
                    title="Bajar esta foto en JPG"
                    className="relative aspect-square rounded-lg overflow-hidden border border-gray-800 hover:border-kawa-green group"
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center">
                      {downloading === img.id ? <Loader2 size={18} className="animate-spin text-white" /> : <Download size={18} className="text-white" />}
                    </span>
                    <span className="absolute bottom-1 left-1 text-[10px] font-bold bg-black/70 text-white px-1 rounded">{i + 1}</span>
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs text-gray-500 mt-2">Se guardan en tu carpeta de Descargas, listas para arrastrar a "Agregar fotos".</p>
          </div>

          <Field label="Título" value={title} hint={`${title.length} de ${TITLE_MAX} caracteres`}>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))}
              className="w-full bg-black/50 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-kawa-green"
            />
          </Field>

          <Field label="Precio" value={String(product.price)} hint="Solo el número, sin puntos ni signo." />

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-black/40 border border-gray-800 rounded-xl p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">Categoría</p>
              <p className="text-white">Autopartes</p>
            </div>
            <div className="bg-black/40 border border-gray-800 rounded-xl p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">Estado</p>
              <p className="text-white">{product.condition === 'nuevo' ? 'Nuevo' : 'Usado - Buen estado'}</p>
            </div>
          </div>

          <Field label="Descripción" value={description}>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={12}
              className="w-full bg-black/50 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-kawa-green"
            />
          </Field>

          <div className="bg-black/40 border border-gray-800 rounded-xl p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Etiquetas de productos ({tags.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <CopyButton key={tag} text={tag} label={tag} />
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              En Facebook se escriben de a una y se da Enter. Toca una para copiarla.
            </p>
          </div>

          <Field
            label="SKU"
            value={product.slug}
            hint="Solo lo ves tú en Facebook. Sirve para saber qué unidad de la tienda es cada publicación."
          />
        </div>
      </div>
    </div>
  );
}
