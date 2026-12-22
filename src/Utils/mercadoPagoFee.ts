// Mismo cálculo del servidor y de la tienda: que después de lo que descuenta MercadoPago llegue completo `base`.
// La tarifa la da el servidor en /orders/payment-options.
export interface MpFeeConfig { rate: number; fixed: number }

export const mercadoPagoFee = (base: number, fee: MpFeeConfig | null) =>
  fee && base > 0 ? Math.ceil((base + fee.fixed) / (1 - fee.rate) / 1000) * 1000 - base : 0;
