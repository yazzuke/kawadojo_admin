export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt_text: string;
  is_primary: boolean;
  sort_order: number;
  created_at: string;
}

export interface CompatibleModel {
  id: string;
  name: string;
  logo_url: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  master_id?: string | null; // Ficha (Catálogo) a la que pertenece esta unidad
  slug: string;
  description: string;
  full_description: string | null;
  category_id: string;
  price: number;
  cost: number | null;
  in_stock: boolean;
  is_incoming: boolean;
  is_original: boolean;
  condition: 'nuevo' | 'usado';
  source: string;
  group_tag: string | null;
  oem_code?: string | null;
  created_at: string;
  updated_at: string;
  category_name: string;
  category_slug: string;
  images: ProductImage[];
  compatible_models: CompatibleModel[];
  batches?: {
    id: string;
    batch_number: string;
    status: string;
    purchase_date: string;
    quantity: number;
    unit_cost: number;
  }[];
  latest_batch?: {
    id: string;
    batch_number: string;
    status: string;
    purchase_date: string;
    quantity: number;
    unit_cost: number;
  } | null;
  order_items?: {
    id: string;
    order_id: string;
    quantity: number;
    subtotal: number;
    order?: {
      id: string;
      order_number: string;
      status: string;
      created_at: string;
    };
  }[];
}

export interface CreateProductData {
  name: string;
  slug: string;
  price: number;
  cost?: number;
  description: string;
  condition: 'nuevo' | 'usado';
  in_stock: boolean;
  is_incoming: boolean;
  is_original: boolean;
  source: string;
  category_id: string;
  group_tag?: string;
  oem_code?: string;
  compatible_models: string[];
  images: File[];
  deleted_images?: string[];
  full_description?: string;
  master_id?: string | null;      // Ficha de la pieza
  copy_master_photos?: boolean;   // Al crear, sin fotos propias: usar las de la ficha
  use_master_photos?: boolean;    // Al editar: cambiar sus fotos por las de la ficha
}

export interface ResalePricingItem {
  id: string;
  name: string;
  condition: string;
  is_original: boolean;
  group_tag: string | null;
  base_cost: number;
  kawadojo_price: number;
  adjusted_kawadojo_price: number;
  recommended_price: number;
  premium_amount: number;
  kawadojo_profit: number;
  papa_profit: number;
  primary_image: string | null;
}
