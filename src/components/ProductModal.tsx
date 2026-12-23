import { useState, useEffect } from 'react';
import { X, Upload, Loader2, Layers } from 'lucide-react';
import { productService } from '../services/productService';
import { categoryService } from '../services/categoryService';
import { modelService } from '../services/modelService';
import type { Product, Category, CompatibleModel, CreateProductData } from '../types/product';
import MasterSwitcher from './MasterSwitcher';
import { composeName, productMasterService, type ProductMaster } from '../services/productMasterService';

interface ProductModalProps {
  product: Product | null;
  initialData?: Partial<Product>;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ProductModal({ product, initialData, onClose, onSuccess }: ProductModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [models, setModels] = useState<CompatibleModel[]>([]);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    price: '',
    cost: '',
    description: '',
    condition: 'usado' as 'nuevo' | 'usado',
    in_stock: true,
    is_incoming: false,
    is_original: true,
    source: '',
    category_id: '',
    group_tag: '',
    oem_code: '',
    compatible_models: [] as string[],
  });

  const [images, setImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<{ id: string; url: string }[]>([]);
  const [deletedImageIds, setDeletedImageIds] = useState<string[]>([]);
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [corsImageUrls, setCorsImageUrls] = useState<string[]>([]);

  // Crear desde una ficha: llena los datos de la pieza y usa sus fotos
  const [masters, setMasters] = useState<ProductMaster[]>([]);
  const [master, setMaster] = useState<ProductMaster | null>(null);
  const [lotSuffix, setLotSuffix] = useState('');
  const [copyMasterPhotos, setCopyMasterPhotos] = useState(true);
  const masterPhoto = master?.products.find(p => p.id === master.photo_product_id) ?? null;

  // Al editar, la lista también sirve para pasar la unidad a otra ficha
  const [loadingMasters, setLoadingMasters] = useState(true);
  useEffect(() => {
    productMasterService.list().then(setMasters).catch(() => setMasters([])).finally(() => setLoadingMasters(false));
  }, []);
  const [useNewPhotos, setUseNewPhotos] = useState(true);
  const currentMaster = product ? masters.find(m => m.id === product.master_id) ?? null : null;
  const newPhotoCount = master ? masterPhoto?.image_count || master.image_urls?.length || 0 : 0;

  const nameFromMaster = (m: ProductMaster, condition: string, suffix: string) =>
    composeName(m.name, { prefix: null, suffix: suffix.trim() || null, condition });

  const chooseMaster = (id: string) => {
    const m = masters.find(x => x.id === id) ?? null;
    setMaster(m);
    if (!m) return;
    const name = nameFromMaster(m, formData.condition, lotSuffix);
    setFormData(f => ({
      ...f,
      name,
      slug: generateSlug(name),
      description: m.description || f.description,
      category_id: m.category?.id || f.category_id,
      group_tag: m.group_tag || f.group_tag,
      oem_code: m.oem_code || f.oem_code,
      compatible_models: m.options.models.length ? m.options.models.map(x => x.id) : f.compatible_models,
    }));
  };

  // Editar: pasar esta unidad a otra ficha. Llena el formulario; nada cambia hasta Guardar
  const switchMaster = (m: ProductMaster) => {
    if (!product) return;
    // El lote y la unidad ("081-01") se conservan
    const suffix = currentMaster?.products.find(p => p.id === product.id)?.suffix
      ?? product.name.match(/\s(0\d{2}[a-z]?(?:-\d+[a-z]*)?)$/i)?.[1] ?? '';
    const name = nameFromMaster(m, formData.condition, suffix);
    setMaster(m);
    setLotSuffix(suffix);
    setUseNewPhotos(formData.condition === 'nuevo'); // La foto de un usado es de esa pieza
    setFormData(f => ({
      ...f,
      name,
      slug: generateSlug(name),
      description: m.description || '',
      category_id: m.category?.id || f.category_id,
      group_tag: m.group_tag || '',
      oem_code: m.oem_code || '',
      compatible_models: m.options.models.length ? m.options.models.map(x => x.id) : f.compatible_models,
    }));
  };

  const undoSwitch = () => {
    if (!product) return;
    setMaster(null);
    setLotSuffix('');
    setFormData(f => ({
      ...f,
      name: product.name,
      slug: product.slug,
      price: product.price.toString(),
      description: product.description,
      category_id: product.category_id,
      group_tag: product.group_tag || '',
      oem_code: product.oem_code || '',
      compatible_models: product.compatible_models.map((x) => x.id),
    }));
  };

  // Con ficha, el nombre se arma solo: ficha + lote (a los usados no se les pone "NUEVO SELLADO")
  const refreshMasterName = (condition: string, suffix: string) => {
    if (!master) return;
    const name = nameFromMaster(master, condition, suffix);
    setFormData(f => ({ ...f, condition: condition as 'nuevo' | 'usado', name, slug: generateSlug(name) }));
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name,
        slug: product.slug,
        price: product.price.toString(),
        cost: product.cost?.toString() || '',
        description: product.description,
        condition: product.condition,
        in_stock: product.in_stock,
        is_incoming: product.is_incoming ?? false,
        is_original: product.is_original,
        source: product.source,
        category_id: product.category_id,
        group_tag: product.group_tag || '',
        oem_code: product.oem_code || '',
        compatible_models: product.compatible_models.map((m) => m.id),
      });
      setExistingImages(product.images.map((img) => ({ id: img.id, url: img.url })));
    } else if (initialData) {
      setFormData({
        name: initialData.name || '',
        slug: initialData.slug || '',
        price: initialData.price?.toString() || '',
        cost: initialData.cost?.toString() || '',
        description: initialData.description || '',
        condition: initialData.condition || 'usado',
        in_stock: initialData.in_stock ?? true,
        is_incoming: initialData.is_incoming ?? false,
        is_original: initialData.is_original ?? true,
        source: initialData.source || '',
        category_id: initialData.category_id || '',
        group_tag: initialData.group_tag || '',
        oem_code: initialData.oem_code || '',
        compatible_models: initialData.compatible_models?.map((m) => m.id) || [],
      });
      // Fetch images from source product and preload them
      if (initialData.images && initialData.images.length > 0) {
        const urls = initialData.images.map((img) => img.url);
        setIsLoadingImages(true);
        Promise.all(
          initialData.images.map(async (img, idx) => {
            const response = await fetch(img.url);
            if (!response.ok) throw new Error('fetch failed');
            const blob = await response.blob();
            const filename = img.url.split('/').pop()?.split('?')[0] || `image-${idx}.jpg`;
            return {
              file: new File([blob], filename, { type: blob.type || 'image/jpeg' }),
              previewUrl: URL.createObjectURL(blob),
            };
          })
        )
          .then((results) => {
            setImages(results.map((r) => r.file));
            setPreviewUrls(results.map((r) => r.previewUrl));
            setCorsImageUrls([]);
          })
          .catch(() => {
            // CORS blocked — show original URLs as reference so user knows which images to re-upload
            setCorsImageUrls(urls);
          })
          .finally(() => setIsLoadingImages(false));
      }
    }
  }, [product, initialData]);

  const loadData = async () => {
    try {
      const [categoriesData, modelsData] = await Promise.all([
        categoryService.getAll(),
        modelService.getAll(),
      ]);
      setCategories(categoriesData);
      setModels(modelsData);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  };

  const handleNameChange = (name: string) => {
    setFormData({
      ...formData,
      name,
      slug: generateSlug(name),
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setImages([...images, ...files]);

    // Generate preview URLs
    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls([...previewUrls, ...newPreviews]);
  };

  const removeExistingImage = (index: number) => {
    const imageToRemove = existingImages[index];
    setDeletedImageIds([...deletedImageIds, imageToRemove.id]);
    setExistingImages(existingImages.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    URL.revokeObjectURL(previewUrls[index]);
    setImages(images.filter((_, i) => i !== index));
    setPreviewUrls(previewUrls.filter((_, i) => i !== index));
  };

  const toggleModel = (modelId: string) => {
    const current = formData.compatible_models;
    if (current.includes(modelId)) {
      setFormData({
        ...formData,
        compatible_models: current.filter((id) => id !== modelId),
      });
    } else {
      setFormData({
        ...formData,
        compatible_models: [...current, modelId],
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const data: CreateProductData = {
        name: formData.name,
        slug: formData.slug,
        price: parseFloat(formData.price),
        cost: formData.cost ? parseFloat(formData.cost) : undefined,
        description: formData.description,
        condition: formData.condition,
        in_stock: formData.in_stock,
        is_incoming: formData.is_incoming,
        is_original: formData.is_original,
        source: formData.source,
        category_id: formData.category_id,
        group_tag: formData.group_tag,
        oem_code: product ? formData.oem_code : formData.oem_code || undefined,
        compatible_models: formData.compatible_models,
        images: images,
        deleted_images: deletedImageIds.length > 0 ? deletedImageIds : undefined,
        ...(!product && master && {
          master_id: master.id,
          full_description: master.full_description || undefined,
          copy_master_photos: copyMasterPhotos && images.length === 0,
        }),
        ...(product && master && {
          master_id: master.id,
          full_description: master.full_description || '',
          ...(useNewPhotos && newPhotoCount > 0 && { use_master_photos: true, deleted_images: undefined }),
        }),
      };

      if (product) {
        await productService.update(product.id, data);
      } else {
        await productService.create(data);
      }

      onSuccess();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const error = err as { response?: { data?: { message?: string } } };
        setError(error.response?.data?.message || 'Error al guardar el producto');
      } else {
        setError('Error al guardar el producto');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-kawa-gray rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-800">
        {/* Header */}
        <div className="sticky top-0 bg-kawa-gray p-4 border-b border-gray-800 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">
            {product ? 'Editar Producto' : 'Nuevo Producto'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Editar: a qué ficha pertenece y pasarla a otra */}
          {product && (
            <MasterSwitcher
              masters={masters}
              loading={loadingMasters}
              current={currentMaster}
              chosen={master}
              productId={product.id}
              condition={formData.condition}
              price={Number(formData.price) || 0}
              suffix={lotSuffix}
              photoCount={newPhotoCount}
              usePhotos={useNewPhotos}
              onChoose={switchMaster}
              onUndo={undoSwitch}
              onSuffix={(v) => { setLotSuffix(v); refreshMasterName(formData.condition, v); }}
              onPrice={(p) => setFormData(f => ({ ...f, price: String(p) }))}
              onUsePhotos={setUseNewPhotos}
            />
          )}

          {/* Desde una ficha: llena todo y usa sus fotos */}
          {!product && masters.length > 0 && (
            <div className="p-4 rounded-lg border border-kawa-green/30 bg-kawa-green/5 space-y-3">
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-kawa-green" />
                <span className="text-sm font-semibold text-kawa-green">Desde una ficha</span>
                <span className="text-xs text-gray-500">(opcional)</span>
              </div>
              <select
                value={master?.id ?? ''}
                onChange={(e) => chooseMaster(e.target.value)}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              >
                <option value="">Sin ficha: llenar todo a mano</option>
                {masters.map(m => <option key={m.id} value={m.id}>{m.name}{m.oem_code ? ` · ${m.oem_code}` : ''}</option>)}
              </select>
              {master && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Lote y unidad</label>
                      <input
                        value={lotSuffix}
                        onChange={(e) => { setLotSuffix(e.target.value); refreshMasterName(formData.condition, e.target.value); }}
                        placeholder="Ej: 075 o 075-02"
                        className="w-full px-3 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-kawa-green"
                      />
                    </div>
                    <p className="text-[11px] text-gray-500 self-end">
                      El nombre se arma solo: nombre de la ficha + lote. Descripción, categoría, tag, código OEM y motos ya quedaron llenos; puedes cambiarlos abajo.
                    </p>
                  </div>
                  {masterPhoto?.image && (
                    <label className="flex items-center gap-3 text-sm text-gray-200 cursor-pointer">
                      <input type="checkbox" checked={copyMasterPhotos} onChange={(e) => setCopyMasterPhotos(e.target.checked)} className="w-4 h-4 accent-[#62BE1B]" />
                      <img src={masterPhoto.image} alt="" className="w-10 h-10 rounded object-cover bg-gray-800" />
                      <span>
                        Usar las fotos de la ficha ({masterPhoto.image_count})
                        <span className="block text-[11px] text-gray-500">Si subes fotos abajo, se usan las tuyas en vez de estas</span>
                      </span>
                    </label>
                  )}
                </>
              )}
            </div>
          )}

          {/* Name & Slug */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Nombre *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Slug
              </label>
              <input
                type="text"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              />
            </div>
          </div>

          {/* Price, Cost, Category & Group Tag */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Precio *
              </label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Costo
              </label>
              <input
                type="number"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                placeholder="Costo de compra"
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Categoría *
              </label>
              <select
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
                required
              >
                <option value="">Seleccionar categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Tag de grupo <span className="text-xs text-gray-500 font-normal">(Opcional)</span>
              </label>
              <input
                type="text"
                list="available-group-tags"
                placeholder="Ej: motorarranque300"
                value={formData.group_tag || ''}
                onChange={(e) => setFormData({ ...formData, group_tag: e.target.value })}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Descripción *
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green resize-none"
              required
            />
          </div>

          {/* Source & OEM Code */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Fuente/Origen
              </label>
              <input
                type="text"
                value={formData.source}
                onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                placeholder="ej: ninja 400 2019 8000mph"
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Código OEM <span className="text-xs text-kawa-green font-normal">(Parte Oficial)</span>
              </label>
              <input
                type="text"
                value={formData.oem_code || ''}
                onChange={(e) => setFormData({ ...formData, oem_code: e.target.value })}
                placeholder="Ej: 21163-0058 o 11004-0011"
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green font-mono uppercase"
              />
            </div>
          </div>

          {/* Condition & Stock & Original */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Condición
              </label>
              <select
                value={formData.condition}
                onChange={(e) => (master
                  ? refreshMasterName(e.target.value, lotSuffix)
                  : setFormData({ ...formData, condition: e.target.value as 'nuevo' | 'usado' }))}
                className="w-full px-4 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white focus:outline-none focus:border-kawa-green"
              >
                <option value="usado">Usado</option>
                <option value="nuevo">Nuevo</option>
              </select>
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.in_stock}
                  onChange={(e) => setFormData({ ...formData, in_stock: e.target.checked, is_incoming: e.target.checked ? false : formData.is_incoming })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <span className="text-gray-300">En Stock</span>
              </label>
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_incoming}
                  onChange={(e) => setFormData({ ...formData, is_incoming: e.target.checked, in_stock: e.target.checked ? false : formData.in_stock })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <span className="text-gray-300">En Camino</span>
              </label>
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_original}
                  onChange={(e) => setFormData({ ...formData, is_original: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <span className="text-gray-300">Original</span>
              </label>
            </div>
          </div>

          {/* Compatible Models */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Modelos Compatibles
            </label>
            <div className="flex flex-wrap gap-2">
              {models.map((model) => (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => toggleModel(model.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    formData.compatible_models.includes(model.id)
                      ? 'bg-kawa-green text-black'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {model.name}
                </button>
              ))}
            </div>
          </div>

          {/* Images */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Imágenes
            </label>

            {/* Loading state while fetching images from duplicate source */}
            {isLoadingImages && (
              <div className="flex items-center gap-2 mb-2 text-sm text-gray-400">
                <Loader2 size={14} className="animate-spin" />
                Cargando imágenes del producto original...
              </div>
            )}

            {/* CORS fallback: show original images as reference */}
            {corsImageUrls.length > 0 && (
              <div className="mb-3 p-3 bg-yellow-900/30 border border-yellow-700/50 rounded-lg">
                <p className="text-xs text-yellow-400 font-medium mb-2">
                  ⚠ No se pudieron precargar las imágenes (CORS). Súbelas manualmente — aquí están las originales de referencia:
                </p>
                <div className="flex gap-2 flex-wrap">
                  {corsImageUrls.map((url, i) => (
                    <img
                      key={i}
                      src={url}
                      alt={`ref-${i}`}
                      className="h-16 w-16 object-cover rounded-lg border border-yellow-700/50"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 mb-2">
              {/* Existing images from server */}
              {existingImages.map((img, index) => (
                <div key={`existing-${img.id}`} className="relative aspect-square">
                  <img
                    src={img.url}
                    alt={`Existing ${index}`}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              {/* New images to upload */}
              {previewUrls.map((url, index) => (
                <div key={`new-${index}`} className="relative aspect-square">
                  <img
                    src={url}
                    alt={`Preview ${index}`}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeNewImage(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <label className="aspect-square border-2 border-dashed border-gray-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-kawa-green transition-colors">
                <Upload size={24} className="text-gray-500 mb-1" />
                <span className="text-xs text-gray-500">Subir</span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  multiple
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 border border-gray-700 rounded-lg text-white hover:bg-gray-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 py-3 bg-kawa-green text-black font-bold rounded-lg hover:bg-kawa-green-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                'Guardar'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
