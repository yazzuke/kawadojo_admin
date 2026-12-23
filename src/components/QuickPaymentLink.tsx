import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { RefreshCw, Trash2 } from 'lucide-react';
import api from '../services/api';
import PaymentLinkBox from './PaymentLinkBox';
import { mercadoPagoFee, type MpFeeConfig } from '../Utils/mercadoPagoFee';

interface QuickLink {
  reference: string;
  concept: string;
  base: number;
  fee: number;
  total: number;
  payment_url: string;
  created_at: string;
  status?: string; // El de MercadoPago; 'unpaid' si nadie ha intentado pagar
}

// Los últimos links quedan guardados en este navegador; si ya los pagaron lo dice MercadoPago
const STORAGE_KEY = 'kawa-quick-links';
const loadLinks = (): QuickLink[] => {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const cop = (n: number) => `$${n.toLocaleString('es-CO')}`;

const STATUS: Record<string, { label: string; tone: string }> = {
  approved: { label: 'Pagado', tone: 'text-kawa-green' },
  rejected: { label: 'Tarjeta rechazada', tone: 'text-red-400' },
  in_process: { label: 'En revisión', tone: 'text-yellow-300' },
  pending: { label: 'En revisión', tone: 'text-yellow-300' },
  refunded: { label: 'Devuelto', tone: 'text-gray-400' },
  charged_back: { label: 'Contracargo', tone: 'text-red-400' },
};
const statusOf = (status?: string) => STATUS[status ?? ''] ?? { label: 'Sin pagar', tone: 'text-gray-400' };

// Link de pago por un valor cualquiera, con el recargo de MercadoPago ya sumado
export default function QuickPaymentLink() {
  const [mpFee, setMpFee] = useState<MpFeeConfig | null>(null);
  const [amount, setAmount] = useState('');
  const [concept, setConcept] = useState('');
  const [chargeFee, setChargeFee] = useState(true);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [links, setLinks] = useState<QuickLink[]>(loadLinks);
  const [openRef, setOpenRef] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
  }, [links]);

  const check = useCallback(async (list: QuickLink[]) => {
    const waiting = list.filter((l) => l.status !== 'approved');
    if (!waiting.length) return true;
    const results = await Promise.allSettled(
      waiting.map((l) => api.get(`/payments/mercadopago/links/${l.reference}`).then((r) => [l.reference, r.data.data.status] as const)),
    );
    const found = new Map(results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
    setLinks((prev) => prev.map((l) => (found.has(l.reference) ? { ...l, status: found.get(l.reference) } : l)));
    return found.size === waiting.length;
  }, []);

  useEffect(() => {
    api.get('/orders/payment-options')
      .then((res) => setMpFee(res.data.mercadopago ? { rate: res.data.mercadopago_fee_rate, fixed: res.data.mercadopago_fee_fixed } : null))
      .catch(() => setMpFee(null));
    check(loadLinks());
  }, [check]);

  const base = Number(amount);
  const fee = chargeFee ? mercadoPagoFee(base, mpFee) : 0;
  const ready = base >= 1000 && concept.trim() !== '' && mpFee !== null;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    try {
      const res = await api.post('/payments/mercadopago/links', { amount: base, concept: concept.trim(), charge_mp_fee: chargeFee });
      const link: QuickLink = { ...res.data.data, created_at: new Date().toISOString() };
      setLinks((prev) => [link, ...prev].slice(0, 10));
      setOpenRef(link.reference);
      setAmount('');
      setConcept('');
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'No se pudo crear el link');
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setChecking(true);
    if (!(await check(links))) toast.error('No se pudieron revisar todos los links');
    setChecking(false);
  };

  const input = 'w-full bg-kawa-black border border-gray-700 text-white rounded-lg px-3 py-2 text-sm focus:border-kawa-green focus:outline-none';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={create} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-xs text-gray-400">
            Cuánto quieres recibir
            <input
              inputMode="numeric"
              value={base > 0 ? cop(base) : ''}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="$100.000"
              className={`${input} mt-1`}
            />
          </label>
          <label className="block text-xs text-gray-400">
            Qué estás cobrando
            <input value={concept} onChange={(e) => setConcept(e.target.value)} maxLength={120} placeholder="Abono radiador Ninja 300" className={`${input} mt-1`} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input type="checkbox" checked={chargeFee} onChange={(e) => setChargeFee(e.target.checked)} className="accent-[#62BE1B]" />
          El cliente paga la comisión de MercadoPago
        </label>
        <div className="bg-kawa-black rounded-lg p-3 text-sm space-y-1">
          <div className="flex justify-between text-gray-400"><span>Valor</span><span className="text-white">{cop(base)}</span></div>
          <div className="flex justify-between text-gray-400"><span>Comisión MercadoPago</span><span className="text-white">{chargeFee ? cop(fee) : 'La asumes tú'}</span></div>
          <div className="flex justify-between font-bold text-white border-t border-gray-800 pt-1"><span>El cliente paga</span><span className="text-kawa-green">{cop(base + fee)}</span></div>
        </div>
        <button type="submit" disabled={!ready || busy} className="w-full bg-kawa-green text-black font-bold px-4 py-2.5 rounded-lg hover:bg-kawa-green-light disabled:opacity-50 text-sm">
          {busy ? 'Creando...' : 'Crear link'}
        </button>
        <p className="text-xs text-gray-500">
          Este link no aparta piezas ni cuenta como venta. Si es una pieza del inventario, cóbrala desde <Link to="/orders" className="text-kawa-green hover:underline">Órdenes</Link>.
        </p>
      </form>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-gray-300">Últimos links (en este navegador)</p>
          {links.length > 0 && (
            <button onClick={refresh} disabled={checking} className="text-xs text-gray-400 hover:text-kawa-green inline-flex items-center gap-1 disabled:opacity-50">
              <RefreshCw size={13} className={checking ? 'animate-spin' : ''} /> Revisar pagos
            </button>
          )}
        </div>
        {links.length === 0 ? (
          <p className="text-sm text-gray-500">Aquí quedan los links que vayas creando y si ya los pagaron.</p>
        ) : (
          <ul className="divide-y divide-gray-800">
            {links.map((l) => {
              const st = statusOf(l.status);
              const open = openRef === l.reference;
              return (
                <li key={l.reference} className="py-2">
                  <div className="flex items-center gap-3">
                    <button onClick={() => setOpenRef(open ? null : l.reference)} aria-expanded={open} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm text-white truncate">{l.concept}</span>
                        <span className={`block text-xs ${st.tone}`}>{st.label} · {new Date(l.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                      </span>
                      <span className="text-sm font-medium text-white">{cop(l.total)}</span>
                    </button>
                    <button
                      onClick={() => setLinks((prev) => prev.filter((x) => x.reference !== l.reference))}
                      aria-label={`Quitar ${l.concept} de la lista`}
                      title="Quitar de la lista (el link sigue sirviendo)"
                      className="text-gray-600 hover:text-red-400"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {open && (
                    <div className="mt-3">
                      <PaymentLinkBox url={l.payment_url} concept={l.concept} total={l.total} fee={l.fee} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
