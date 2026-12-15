// Precios con buen ROI: ganancia sobre el costo puesto en Colombia (compra + envío + aduana + manejo).
// El estándar de Kawadojo: menos de 20% es poco, de 20% a 40% está bien, desde 40% es lo ideal.

export const ROI_MIN = 20;
export const ROI_GOOD = 40;

export type RoundMode = 'calculado' | 'mil';

export const ROUND_MODES: Array<{ value: RoundMode; label: string; example: string }> = [
  { value: 'calculado', label: 'Bien calculado', example: '98.600' },
  { value: 'mil', label: 'Al millar', example: '99.000' },
];

export const roi = (cost: number, price: number) => (cost > 0 ? ((price - cost) / cost) * 100 : 0);

export const roiTone = (r: number) => (r < ROI_MIN ? 'text-red-400' : r < ROI_GOOD ? 'text-yellow-300' : 'text-kawa-green');

// Sube a la centena y evita que termine en 000 o 900: "98.600" se ve calculado, no redondeado a ojo
export function roundPrice(n: number, mode: RoundMode): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (mode === 'mil') return Math.ceil(n / 1000) * 1000;
  let p = Math.ceil(n / 100) * 100;
  while ([0, 9].includes(Math.floor(p / 100) % 10)) p += 100;
  return p;
}

// Precio para llegar a la meta de ROI con ese costo
export const suggestedPrice = (cost: number, targetRoi: number, mode: RoundMode) =>
  roundPrice(cost * (1 + targetRoi / 100), mode);

export const cop = (n: number) => `$${Math.round(n).toLocaleString('es-CO')}`;
