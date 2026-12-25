import api from './api';
import type { Kit, KitComponent } from './kitService';

export interface DiagramRow {
  id: string;
  source_url: string;
  model_code: string;
  model_name: string;
  year: number;
  name: string;
  image_url: string | null;
  imported_at: string;
  _count: { items: number };
}

export interface DiagramDetail extends Omit<DiagramRow, '_count'> {
  items: Array<{
    id: string;
    ref: string;
    part_no: string;
    name: string;
    quantity: number | null; // null: Kawasaki no da un número fijo
    remarks: string | null;
    impex_part_id: string | null;
    masters: Array<{ master_id: string; name: string; units_per_bike: number | null; stock: number; incoming: number }>;
  }>;
}

export interface DiagramCross {
  master_id: string;
  name: string;
  oem_code: string;
  units_per_bike: number | null; // Lo guardado en la ficha
  stock: number;
  incoming: number;
  suggested: number | null; // Solo viene cuando no hay duda
  status: 'nueva' | 'distinta' | 'igual' | 'revisar' | 'sin_diagrama';
  reasons: string[];
  sources: Array<{ diagram_id: string; diagram: string; model: string; model_code: string; year: number; name: string; quantity: number | null; url: string }>;
}

export interface KitGroup {
  diagram_id: string;
  diagram: string;
  model: string;
  year: number;
  url: string;
  complete: boolean;
  kits_possible: number;
  pieces: Array<{ master_id: string; name: string; oem_code: string; quantity: number; stock: number; incoming: number; missing: number }>;
}

export type KitPreview = Omit<Kit, 'components'> & { components: Array<KitComponent & { quantity_known: boolean; missing: number }> };

/** Borrador que se le pasa a la pantalla de Kits: navigate('/kits', { state: { draft } }) */
export interface KitDraft { name: string; description?: string; items: Array<{ master_id: string; quantity: number }> }

export const diagramService = {
  async list(): Promise<DiagramRow[]> {
    return (await api.get('/diagrams')).data.data;
  },
  async get(id: string): Promise<DiagramDetail> {
    return (await api.get(`/diagrams/${id}`)).data.data;
  },
  // Dice si el link es de un diagrama o de toda la moto (no guarda nada)
  async inspect(url: string): Promise<{ kind: 'diagram' | 'model'; diagrams: Array<{ id: string; name: string | null; url: string; imported: boolean }> }> {
    return (await api.post('/diagrams/inspect', { url }, { timeout: 45_000 })).data.data;
  },
  async import(url: string): Promise<DiagramDetail> {
    return (await api.post('/diagrams/import', { url }, { timeout: 45_000 })).data.data;
  },
  async cross(): Promise<DiagramCross[]> {
    return (await api.get('/diagrams/cross')).data.data;
  },
  async apply(items: Array<{ master_id: string; units_per_bike: number | null }>): Promise<{ updated: number }> {
    return (await api.post('/diagrams/apply', { items })).data.data;
  },
  async kitGroups(): Promise<KitGroup[]> {
    return (await api.get('/diagrams/kit-groups')).data.data;
  },
  // Cantidades, faltantes, precio suelto y costo de un kit sin guardar
  async kitPreview(payload: { master_ids: string[]; diagram_id?: string; discount_type?: 'percent' | 'fixed'; discount_percent?: number; fixed_price?: number | null }): Promise<KitPreview> {
    return (await api.post('/diagrams/kit-preview', payload)).data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/diagrams/${id}`);
  },
};
