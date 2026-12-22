import  { useState, useEffect } from 'react';
import api from '../services/api';
import { toast } from 'react-hot-toast';
import { X, Search, Plus, Trash2, Boxes } from 'lucide-react';
import { kitService, type Kit } from '../services/kitService';
import PaymentLinkBox from './PaymentLinkBox';
import { mercadoPagoFee, type MpFeeConfig } from '../Utils/mercadoPagoFee';

interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onSuccess: () => void;
}

interface SelectedItem {
  product_id: string;
  name: string;
  quantity: number;
  negotiated_price: number;
  stock: number;
  kit?: string; // Nombre del kit si la pieza entró como parte de un combo
}

export default function CreateOrderModal({ isOpen, onClose, user, onSuccess }: CreateOrderModalProps) {
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [shippingCost, setShippingCost] = useState(0); 
  const [status, setStatus] = useState('paid');
  const [paymentMethod, setPaymentMethod] = useState('transfer');
  const [adminNotes, setAdminNotes] = useState('Venta cerrada por WhatsApp');
  const [kits, setKits] = useState<Kit[]>([]);
  const [addingKit, setAddingKit] = useState(false);
  // Cobro por link de MercadoPago
  const [chargeFee, setChargeFee] = useState(true);
  const [mpFee, setMpFee] = useState<MpFeeConfig | null>(null);
  const [created, setCreated] = useState<{ order_number: string; total: number; payment_fee: number; payment_url: string | null } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    api.get('/orders/payment-options')
      .then(res => setMpFee(res.data.mercadopago ? { rate: res.data.mercadopago_fee_rate, fixed: res.data.mercadopago_fee_fixed } : null))
      .catch(() => setMpFee(null));
  }, [isOpen]);

  // Kits que se pueden armar con el inventario de hoy
  useEffect(() => {
    if (!isOpen) return;
    kitService.list().then(list => setKits(list.filter(k => k.active))).catch(() => setKits([]));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    
    const searchProds = async () => {
      setSearching(true);
      try {
        const res = await api.get(`/products?search=${searchTerm}&in_stock=true&limit=20`);
        setProducts(res.data.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setSearching(false);
      }
    };

    const delay = setTimeout(searchProds, 300);
    return () => clearTimeout(delay);
  }, [searchTerm, isOpen]);

  if (!isOpen || !user) return null;

  const addItem = (prod: any) => {
    if (prod.in_stock === false) {
      toast.error('No hay stock disponible');
      return;
    }
    if (selectedItems.find(i => i.product_id === prod.id)) {
      toast.error('El producto ya está en la lista');
      return;
    }
    setSelectedItems([...selectedItems, {
      product_id: prod.id,
      name: prod.name,
      quantity: 1,
      negotiated_price: prod.price,
      stock: 1 // Tratamos stock como 1 para la venta (asumen q hay 1 si in_stock es true)
    }]);
    setSearchTerm(''); // clear search
  };

  // Agrega todas las piezas del kit (las de lotes más viejos) con el precio del combo repartido
  const addKit = async (kitId: string) => {
    if (!kitId) return;
    try {
      setAddingKit(true);
      const pick = await kitService.pick(kitId, 1);
      const repeated = pick.items.filter(i => selectedItems.some(s => s.product_id === i.product_id));
      if (repeated.length) {
        toast.error('Algunas piezas del kit ya están en la lista. Quítalas primero.');
        return;
      }
      setSelectedItems(items => [
        ...items,
        ...pick.items.map(i => ({ product_id: i.product_id, name: i.name, quantity: 1, negotiated_price: i.negotiated_price, stock: 1, kit: pick.kit.name })),
      ]);
      setAdminNotes(n => (n.includes(pick.kit.name) ? n : `${n}${n ? ' · ' : ''}Kit: ${pick.kit.name}`));
      toast.success(`Kit agregado: ${pick.items.length} piezas por $${pick.total.toLocaleString('es-CO')}`);
    } catch (error: unknown) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'No se pudo agregar el kit');
    } finally {
      setAddingKit(false);
    }
  };

  const updateItem = (id: string, field: keyof SelectedItem, value: number) => {
    setSelectedItems(items => items.map(i => {
      if (i.product_id === id) {
        return { ...i, [field]: value };
      }
      return i;
    }));
  };

  const removeItem = (id: string) => {
    setSelectedItems(items => items.filter(i => i.product_id !== id));
  };

  const byLink = status === 'mercadopago';

  const close = () => {
    setCreated(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (selectedItems.length === 0) {
      toast.error('Agrega al menos un producto');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/orders/manual', {
        user_id: user.id,
        items: selectedItems,
        shipping_cost: Number(shippingCost),
        status: byLink ? 'awaiting_payment' : status,
        payment_method: byLink ? 'mercadopago' : paymentMethod,
        charge_mp_fee: chargeFee,
        admin_notes: adminNotes
      });
      toast.success('Orden creada exitosamente');
      // La próxima orden empieza en blanco
      setSelectedItems([]);
      setShippingCost(0);
      setAdminNotes('Venta cerrada por WhatsApp');
      onSuccess();
      if (byLink) setCreated(res.data.data);
      else onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al crear la orden');
    } finally {
      setLoading(false);
    }
  };

  const subtotal = selectedItems.reduce((sum, i) => sum + (i.negotiated_price * i.quantity), 0);
  const base = subtotal + Number(shippingCost);
  const fee = byLink && chargeFee ? mercadoPagoFee(base, mpFee) : 0;
  const total = base + fee;

  if (created) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <div className="bg-kawa-gray border border-gray-800 rounded-xl w-full max-w-lg p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">{created.order_number} creada</h2>
              <p className="text-sm text-gray-400">{user.name} · <span className="text-kawa-green font-mono">${created.total.toLocaleString('es-CO')}</span></p>
            </div>
            <button onClick={close} className="text-gray-400 hover:text-white"><X size={22} /></button>
          </div>
          {created.payment_url ? (
            <>
              <PaymentLinkBox url={created.payment_url} orderNumber={created.order_number} total={created.total} fee={created.payment_fee} customerName={user.name} phone={user.phone} />
              <p className="text-xs text-gray-500">Cuando pague, la orden pasa sola a "Pagada". Las piezas quedan reservadas; si no paga, cancela la orden para que vuelvan a stock.</p>
            </>
          ) : (
            <p className="text-sm text-yellow-300">La orden quedó creada, pero MercadoPago no devolvió el link. Ábrela en Órdenes y dale "Generar link de pago".</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-kawa-gray border border-gray-800 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="p-4 border-b border-gray-800 flex justify-between items-center bg-[#1e1e1e] rounded-t-xl">
          <div>
            <h2 className="text-xl font-bold text-white">🛒 Crear Orden Manual</h2>
            <p className="text-gray-400 text-sm">Cliente: <span className="text-kawa-green">{user.name}</span></p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          
          {/* Lado Izquierdo: Buscador de Productos */}
          <div className="w-full lg:w-1/2 border-r border-gray-800 flex flex-col p-4 bg-[#161616]">
            {kits.length > 0 && (
              <div className="mb-3 flex items-center gap-2">
                <Boxes size={18} className="text-kawa-green shrink-0" />
                <select
                  value=""
                  disabled={addingKit}
                  onChange={e => addKit(e.target.value)}
                  className="flex-1 bg-[#1e1e1e] border border-gray-700 text-white rounded-lg px-3 py-2 text-sm focus:border-kawa-green focus:outline-none disabled:opacity-50"
                >
                  <option value="">{addingKit ? 'Agregando kit...' : 'Agregar kit…'}</option>
                  {kits.map(k => (
                    <option key={k.id} value={k.id} disabled={k.kits_possible < 1}>
                      {k.name} · ${k.price.toLocaleString('es-CO')} · {k.kits_possible ? `${k.kits_possible} disp.` : 'no alcanza'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative mb-4">
              <input
                type="text"
                placeholder="Buscar repuestos en inventario..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-[#1e1e1e] border border-gray-700 text-white rounded-lg pl-10 pr-4 py-2 focus:border-kawa-green focus:outline-none"
              />
              <Search className="absolute left-3 top-2.5 text-gray-500 w-5 h-5" />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-2">
              {searching ? (
                <p className="text-center text-gray-500 py-4">Buscando...</p>
              ) : products.length === 0 ? (
                <p className="text-center text-gray-500 py-4">No se encontraron productos</p>
              ) : (
                products.map(p => (
                  <div key={p.id} className="bg-[#1e1e1e] border border-gray-800 p-3 rounded-lg flex justify-between items-center hover:border-gray-600 transition-colors">
                    <div>
                      <p className="text-white text-sm font-bold line-clamp-1">{p.name}</p>
                      <p className="text-gray-400 text-xs">Disp: {p.in_stock ? 'Sí' : 'No'} | ${p.price?.toLocaleString('es-CO')}</p>
                    </div>
                    <button
                      onClick={() => addItem(p)}
                      disabled={p.in_stock === false}
                      className="bg-gray-800 hover:bg-kawa-green hover:text-black text-white p-2 rounded transition-colors disabled:opacity-30"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Lado Derecho: Carrito y Check-out */}
          <div className="w-full lg:w-1/2 flex flex-col p-4 bg-[#111]">
            <h3 className="text-white font-bold mb-4">Resumen de Venta</h3>
            
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4">
              {selectedItems.length === 0 ? (
                <p className="text-center text-gray-500 py-8 border-2 border-dashed border-gray-800 rounded-lg">No hay piezas agregadas</p>
              ) : (
                selectedItems.map(item => (
                  <div key={item.product_id} className="bg-[#1e1e1e] border border-gray-700 p-3 rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="text-white text-sm font-bold line-clamp-2">{item.name}</p>
                        {item.kit && <p className="text-[11px] text-kawa-green">Parte de: {item.kit}</p>}
                      </div>
                      <button onClick={() => removeItem(item.product_id)} className="text-red-500 hover:text-red-400">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-24">
                        <label className="block text-xs text-gray-400 mb-1">Cant.</label>
                        {/* Cada repuesto es una pieza única: siempre 1 */}
                        <div className="w-full bg-black border border-gray-800 text-gray-400 rounded px-2 py-1 text-sm text-center" title="Cada repuesto es una pieza única">1</div>
                      </div>
                      <div className="flex-1">
                        <label className="block text-xs text-gray-400 mb-1">Precio Final Negociado (COP)</label>
                        <div className="relative">
                          <span className="absolute left-2 top-1.5 text-gray-500">$</span>
                          <input
                            type="number"
                            value={item.negotiated_price}
                            onChange={e => updateItem(item.product_id, 'negotiated_price', Number(e.target.value))}
                            className="w-full bg-black border border-gray-700 text-white rounded pl-6 pr-2 py-1 text-sm font-mono focus:border-kawa-green focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-gray-800 pt-4 space-y-3">
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">Costo Envío (COP)</label>
                  <input
                    type="number"
                    value={shippingCost}
                    onChange={e => setShippingCost(Number(e.target.value))}
                    className="w-full bg-[#1e1e1e] border border-gray-700 text-white rounded px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">Estado de la Orden</label>
                  <select
                    value={status}
                    onChange={e => setStatus(e.target.value)}
                    className="w-full bg-[#1e1e1e] border border-gray-700 text-white rounded px-3 py-2 text-sm"
                  >
                    <option value="paid">Pagada (Cerrada)</option>
                    <option value="pending">Pendiente (Reservada)</option>
                    {mpFee && <option value="mercadopago">Cobrar con link de MercadoPago</option>}
                  </select>
                </div>
              </div>

              {status === 'paid' && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Método de Pago</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                    className="w-full bg-[#1e1e1e] border border-gray-700 text-white rounded px-3 py-2 text-sm"
                  >
                    <option value="transfer">Transferencia (Bancolombia / Nequi)</option>
                    <option value="cash">Efectivo</option>
                  </select>
                </div>
              )}

              {byLink && (
                <label className="flex items-start gap-2 text-sm text-gray-300 cursor-pointer">
                  <input type="checkbox" checked={chargeFee} onChange={e => setChargeFee(e.target.checked)} className="mt-1 accent-[#62BE1B]" />
                  <span>
                    El cliente paga el recargo de MercadoPago{fee > 0 && <span className="text-kawa-green font-mono"> +${fee.toLocaleString('es-CO')}</span>}
                    <span className="block text-xs text-gray-500">El link acepta tarjetas de crédito, débito y prepago.</span>
                  </span>
                </label>
              )}

              <div>
                <label className="block text-xs text-gray-400 mb-1">Notas (Opcional)</label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={e => setAdminNotes(e.target.value)}
                  className="w-full bg-[#1e1e1e] border border-gray-700 text-gray-300 rounded px-3 py-2 text-sm"
                />
              </div>

              {byLink && (
                <div className="space-y-1 text-sm text-gray-400 px-3">
                  <div className="flex justify-between"><span>Subtotal</span><span className="text-white">${subtotal.toLocaleString('es-CO')}</span></div>
                  <div className="flex justify-between"><span>Envío</span><span className="text-white">${Number(shippingCost).toLocaleString('es-CO')}</span></div>
                  <div className="flex justify-between"><span>Costo MercadoPago</span><span className="text-white">{fee > 0 ? `$${fee.toLocaleString('es-CO')}` : 'Lo asumes tú'}</span></div>
                </div>
              )}

              <div className="bg-black/50 p-3 rounded-lg flex justify-between items-center border border-gray-800 mt-2">
                <span className="text-gray-300 font-bold">TOTAL VENTA</span>
                <span className="text-kawa-green text-xl font-bold font-mono">${total.toLocaleString('es-CO')}</span>
              </div>

              <button
                onClick={handleSubmit}
                disabled={loading || selectedItems.length === 0}
                className="w-full py-3 bg-kawa-green text-black font-bold rounded-lg hover:bg-green-500 transition-colors disabled:opacity-50 mt-2"
              >
                {loading ? 'Procesando...' : byLink ? 'Crear orden y generar link' : 'Confirmar Venta Manual'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
