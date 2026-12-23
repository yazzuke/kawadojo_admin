import api from './api';
import type { Product, CreateProductData, ResalePricingItem } from '../types/product';

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export const productService = {
  async getResalePricing(): Promise<ResalePricingItem[]> {
    const response = await api.get<ApiResponse<ResalePricingItem[]>>('/products/inventory/resale-pricing');
    // Si la API devuelve un arreglo directamente o envuelto en data
    return Array.isArray(response.data) ? response.data : response.data.data;
  },

  async getAll(): Promise<Product[]> {
    const response = await api.get<ApiResponse<Product[]>>('/products');
    return response.data.data;
  },

  async getById(id: string): Promise<Product> {
    const response = await api.get<ApiResponse<Product>>(`/products/${id}`);
    return response.data.data;
  },

  async create(data: CreateProductData): Promise<Product> {
    const formData = new FormData();
    
    formData.append('name', data.name);
    formData.append('slug', data.slug);
    formData.append('price', data.price.toString());
    if (data.cost !== undefined) formData.append('cost', data.cost.toString());
    formData.append('description', data.description);
    formData.append('condition', data.condition);
    formData.append('in_stock', data.in_stock.toString());
    formData.append('is_incoming', data.is_incoming.toString());
    formData.append('is_original', data.is_original.toString());
    formData.append('source', data.source);
    formData.append('category_id', data.category_id);
    if (data.group_tag) formData.append('group_tag', data.group_tag);
    if (data.oem_code) formData.append('oem_code', data.oem_code);
    if (data.full_description) formData.append('full_description', data.full_description);
    if (data.master_id) formData.append('master_id', data.master_id);
    if (data.copy_master_photos) formData.append('copy_master_photos', 'true');
    
    // Compatible models es un array de IDs
    data.compatible_models.forEach((modelId) => {
      formData.append('compatible_models', modelId);
    });
    
    // Imágenes
    data.images.forEach((image) => {
      formData.append('images', image);
    });

    const response = await api.post<ApiResponse<Product>>('/products', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  },

  async update(id: string, data: Partial<CreateProductData>): Promise<Product> {
    const formData = new FormData();
    
    if (data.name) formData.append('name', data.name);
    if (data.slug) formData.append('slug', data.slug);
    if (data.price !== undefined) formData.append('price', data.price.toString());
    if (data.cost !== undefined) formData.append('cost', data.cost.toString());
    if (data.description) formData.append('description', data.description);
    if (data.condition) formData.append('condition', data.condition);
    if (data.in_stock !== undefined) formData.append('in_stock', data.in_stock.toString());
    if (data.is_incoming !== undefined) formData.append('is_incoming', data.is_incoming.toString());
    if (data.is_original !== undefined) formData.append('is_original', data.is_original.toString());
    if (data.source) formData.append('source', data.source);
    if (data.category_id) formData.append('category_id', data.category_id);
    if (data.group_tag !== undefined) formData.append('group_tag', data.group_tag);
    if (data.oem_code !== undefined) formData.append('oem_code', data.oem_code);
    if (data.full_description !== undefined) formData.append('full_description', data.full_description);
    if (data.master_id) formData.append('master_id', data.master_id);
    if (data.use_master_photos) formData.append('use_master_photos', 'true');
    
    if (data.compatible_models) {
      data.compatible_models.forEach((modelId) => {
        formData.append('compatible_models', modelId);
      });
    }

    if (data.deleted_images && data.deleted_images.length > 0) {
      formData.append('deleted_images', JSON.stringify(data.deleted_images));
    }
    
    if (data.images) {
      data.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    const response = await api.put<ApiResponse<Product>>(`/products/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data.data;
  },

  async getTags(): Promise<string[]> {
    const response = await api.get<ApiResponse<string[]>>('/products/tags');
    return response.data.data;
  },

  async batchTagProducts(productIds: string[], groupTag: string): Promise<any> {
    const response = await api.patch('/products/batch-tag', {
      product_ids: productIds,
      group_tag: groupTag
    });
    return response.data;
  },

  async batchUpdateProducts(productIds: string[], updates: any): Promise<any> {
    const response = await api.patch('/products/batch-update', {
      product_ids: productIds,
      updates
    });
    return response.data;
  },

  async batchTagRemoveProducts(productIds: string[]): Promise<any> {
    const response = await api.patch('/products/batch-tag-remove', {
      product_ids: productIds
    });
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/products/${id}`);
  },
};
