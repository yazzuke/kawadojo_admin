import { toast } from 'react-hot-toast';
import { Copy, MessageCircle } from 'lucide-react';

interface Props {
  url: string;
  orderNumber?: string;
  concept?: string; // Qué se cobra, cuando el link no es de una orden
  total: number;
  fee?: number; // Recargo de MercadoPago incluido en el total
  customerName?: string | null;
  phone?: string | null;
}

// Link de MercadoPago listo para mandárselo al cliente
export default function PaymentLinkBox({ url, orderNumber, concept, total, fee = 0, customerName, phone }: Props) {
  const breakdown = fee > 0
    ? `${concept ? 'Valor' : 'Pedido'}: $${(total - fee).toLocaleString('es-CO')}\nCosto MercadoPago: $${fee.toLocaleString('es-CO')}\n`
    : '';
  const message = `Hola${customerName ? ` ${customerName.split(' ')[0]}` : ''}, este es el link para pagar ${concept ? `en Kawadojo (${concept})` : `tu pedido ${orderNumber} de Kawadojo`}:\n${breakdown}Total: $${total.toLocaleString('es-CO')}\n${url}`;
  const digits = (phone || '').replace(/\D/g, '');
  const wa = digits.length === 10 ? `57${digits}` : digits;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error('No se pudo copiar. Selecciona el link y cópialo a mano.');
    }
  };

  return (
    <div className="space-y-3">
      <input readOnly value={url} onFocus={e => e.target.select()} className="w-full bg-black border border-gray-700 text-gray-200 rounded px-3 py-2 text-xs font-mono" />
      <div className="flex flex-wrap gap-2">
        <button onClick={() => copy(url, 'Link copiado')} className="flex-1 flex items-center justify-center gap-2 bg-kawa-green text-black font-bold px-4 py-2 rounded-lg hover:bg-kawa-green-light text-sm">
          <Copy size={16} /> Copiar link
        </button>
        <a href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-2 border border-kawa-green/50 text-kawa-green px-4 py-2 rounded-lg hover:bg-kawa-green/10 text-sm">
          <MessageCircle size={16} /> Enviar por WhatsApp
        </a>
      </div>
    </div>
  );
}
