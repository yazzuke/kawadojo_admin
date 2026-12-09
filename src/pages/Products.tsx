import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, X, Copy, Layers, Loader2, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { productService } from '../services/productService';
import { apiError, productMasterService } from '../services/productMasterService';
import { categoryService } from '../services/categoryService';
import type { Product, Category } from '../types/product';
import ProductModal from '../components/ProductModal';
import MarketplaceModal from '../components/MarketplaceModal';

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchTagModalOpen, setIsBatchTagModalOpen] = useState(false);
  const [batchTagValue, setBatchTagValue] = useState('');
  const [isTagging, setIsTagging] = useState(false);
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'sold_out'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [oemFilter, setOemFilter] = useState<string>('all');
  const [availableOems, setAvailableOems] = useState<string[]>([]);
  // Fichas del Catálogo: para ver qué unidades ya están ligadas y ligar las que falten
  const [masters, setMasters] = useState<Array<{ id: string; name: string; oem_code: string | null }>>([]);
  const [masterFilter, setMasterFilter] = useState<'all' | 'with' | 'without'>('all');
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkMasterId, setLinkMasterId] = useState('');
  const [linkApplyData, setLinkApplyData] = useState(true);
  const [isLinking, setIsLinking] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [duplicateData, setDuplicateData] = useState<Partial<Product> | undefined>(undefined);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [marketplaceProduct, setMarketplaceProduct] = useState<Product | null>(null);
  
  const [isBatchEditModalOpen, setIsBatchEditModalOpen] = useState(false);
  const [isBatchEditing, setIsBatchEditing] = useState(false);
  const [batchEditData, setBatchEditData] = useState({
    price: '',
    cost: '',
    condition: 'usado' as 'nuevo' | 'usado',
    in_stock: true,
    is_incoming: false,
    category_id: '',
    oem_code: ''
  });
  const [batchEditFlags, setBatchEditFlags] = useState({
    price: false,
    cost: false,
    condition: false,
    in_stock: false,
    is_incoming: false,
    category_id: false,
    oem_code: false
  });

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    const filtered = products.filter((product) => {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        (product.name?.toLowerCase() || '').includes(searchLower) ||
        (product.oem_code?.toLowerCase() || '').includes(searchLower) ||
        (product.category_name?.toLowerCase() || '').includes(searchLower);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'in_stock' && product.in_stock) ||
        (stockFilter === 'sold_out' && !product.in_stock);
        
      const matchesTag = 
        tagFilter === 'all' ||
        (tagFilter === 'untagged' && !product.group_tag) ||
        (tagFilter === product.group_tag);

      const matchesMaster =
        masterFilter === 'all' ||
        (masterFilter === 'with' && Boolean(product.master_id)) ||
        (masterFilter === 'without' && !product.master_id);

      const matchesOem =
        oemFilter === 'all' ||
        (oemFilter === 'with_oem' && Boolean(product.oem_code)) ||
        (oemFilter === 'without_oem' && !product.oem_code) ||
        (product.oem_code === oemFilter);
        
      return matchesSearch && matchesStock && matchesTag && matchesOem && matchesMaster;
    });
    setFilteredProducts(filtered);
  }, [searchTerm, stockFilter, tagFilter, oemFilter, masterFilter, products]);

  const loadProducts = async () => {
    try {
      const [data, tagsData, catsData, mastersData] = await Promise.all([
        productService.getAll(),
        productService.getTags(),
        categoryService.getAll(),
        productMasterService.list().catch(() => []),
      ]);
      setMasters(mastersData.map(m => ({ id: m.id, name: m.name, oem_code: m.oem_code })).sort((a, b) => a.name.localeCompare(b.name)));
      setAvailableTags(tagsData);
      const oems = Array.from(new Set(data.map(p => p.oem_code).filter(Boolean) as string[])).sort();
      setAvailableOems(oems);
      setProducts(data);
      setFilteredProducts(data);
      setCategories(catsData);
    } catch (error) {
      console.error('Error loading products or categories:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = () => {
    setSelectedProduct(null);
    setIsModalOpen(true);
  };

  const handleEdit = (product: Product) => {
    setSelectedProduct(product);
    setDuplicateData(undefined);
    setIsModalOpen(true);
  };

  const generateSlug = (name: string) =>
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const handleDuplicate = (product: Product) => {
    // Strip existing -NN suffix to get base name
    const suffixMatch = product.name.match(/^(.*?)-(\d{2,})$/);
    const baseName = suffixMatch ? suffixMatch[1] : product.name;

    // Find the highest existing number for this base name
    const escapedBase = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const existingNums = products
      .map((p) => {
        if (p.name === baseName) return 1;
        const m = p.name.match(new RegExp(`^${escapedBase}-(\\d+)$`));
        return m ? parseInt(m[1]) : null;
      })
      .filter((n): n is number => n !== null);

    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 1;
    const newName = `${baseName}-${String(maxNum + 1).padStart(2, '0')}`;

    setSelectedProduct(null);
    setDuplicateData({
      ...product,
      name: newName,
      slug: generateSlug(newName),
    });
    setIsModalOpen(true);
  };

    const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map(p => p.id));
    }
  };

  const submitBatchTag = async () => {
    if (!batchTagValue.trim()) {
      alert('Por favor ingresa un tag vlido');
      return;
    }
    try {
      setIsTagging(true);
      await productService.batchTagProducts(selectedIds, batchTagValue.trim());
      await loadProducts();
      setSelectedIds([]);
      setIsBatchTagModalOpen(false);
      setBatchTagValue('');
    } catch (error) {
      console.error('Error al aplicar tag masivo:', error);
      alert('Hubo un error al aplicar el tag');
    } finally {
      setIsTagging(false);
    }
  };

  const submitBatchEdit = async () => {
    const updates: any = {};
    if (batchEditFlags.price && batchEditData.price !== '') updates.price = parseFloat(batchEditData.price);
    if (batchEditFlags.cost && batchEditData.cost !== '') updates.cost = parseFloat(batchEditData.cost);
    if (batchEditFlags.condition) updates.condition = batchEditData.condition;
    if (batchEditFlags.in_stock) updates.in_stock = batchEditData.in_stock;
    if (batchEditFlags.is_incoming) updates.is_incoming = batchEditData.is_incoming;
    if (batchEditFlags.category_id && batchEditData.category_id) updates.category_id = batchEditData.category_id;
    if (batchEditFlags.oem_code) updates.oem_code = batchEditData.oem_code.trim();

    if (Object.keys(updates).length === 0) {
      alert('Selecciona al menos un campo para actualizar');
      return;
    }

    try {
      setIsBatchEditing(true);
      await productService.batchUpdateProducts(selectedIds, updates);
      await loadProducts();
      setSelectedIds([]);
      setIsBatchEditModalOpen(false);
      setBatchEditFlags({ price: false, cost: false, condition: false, in_stock: false, is_incoming: false, category_id: false, oem_code: false });
      setBatchEditData({ price: '', cost: '', condition: 'usado', in_stock: true, is_incoming: false, category_id: '', oem_code: '' });
    } catch (error) {
      console.error('Error en edición masiva:', error);
      alert('Hubo un error al actualizar los productos');
    } finally {
      setIsBatchEditing(false);
    }
  };
  const masterName = (id?: string | null) => (id ? masters.find(m => m.id === id)?.name ?? 'Ficha' : null);

  const handleLink = async () => {
    if (!linkMasterId) { toast.error('Escoge la ficha'); return; }
    try {
      setIsLinking(true);
      const res = await productMasterService.link(linkMasterId, selectedIds, linkApplyData);
      toast.success(`${res.linked} ligados a "${masterName(linkMasterId)}"${res.renamed ? ` · ${res.renamed} renombrados` : ''}${res.photos_copied ? ` · fotos en ${res.photos_copied}` : ''}`);
      setIsLinkModalOpen(false);
      setLinkMasterId('');
      setSelectedIds([]);
      loadProducts();
    } catch (err) {
      toast.error(apiError(err, 'No se pudieron ligar'));
    } finally {
      setIsLinking(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await productService.delete(id);
      setProducts(products.filter((p) => p.id !== id));
      setDeleteConfirm(null);
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedProduct(null);
    setDuplicateData(undefined);
  };

  const handleModalSuccess = () => {
    loadProducts();
    handleModalClose();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-kawa-green"></div>
      </div>
    );
  }

  return (
    <div>
      {/* Datalist global para tags */}
      <datalist id="available-group-tags">
        {availableTags.map(tag => (
          <option key={tag} value={tag} />
        ))}
      </datalist>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Inventario</h1>
          <p className="text-sm text-gray-400 mt-1">Cada unidad física: su costo, lote, precio y si ya se vendió. Lo que ve el cliente (nombre, descripción, fotos y motos) se arregla en Catálogo.</p>
        </div>
        <div className="flex items-center gap-3">
          {selectedIds.length > 0 && (
            <>
              <button
                onClick={() => setIsBatchEditModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white font-medium rounded-lg hover:bg-yellow-700 transition-colors shadow-lg shadow-yellow-500/20"
              >
                <Pencil size={20} />
                Editar ({selectedIds.length})
              </button>
              <button
                onClick={() => setIsBatchTagModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
                Tag ({selectedIds.length})
              </button>
              <button
                onClick={() => setIsLinkModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20"
              >
                <Layers size={20} />
                Ligar a ficha ({selectedIds.length})
              </button>
            </>
          )}
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-2 bg-kawa-green text-black font-medium rounded-lg hover:bg-kawa-green-light transition-colors"
          >
            <Plus size={20} />
            Nuevo Producto
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Buscar productos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-kawa-gray border border-gray-800 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-kawa-green transition-colors"
          />
        </div>
        {/* Filtro por Tags */}
        <div className="flex items-center gap-1 bg-kawa-gray border border-gray-800 rounded-lg p-1">
          <select 
            value={tagFilter} 
            onChange={(e) => setTagFilter(e.target.value)}
            className="bg-transparent text-gray-400 hover:text-white px-3 py-2 text-sm font-medium focus:outline-none cursor-pointer appearance-none"
          >
            <option value="all" className="bg-kawa-gray">Todos los Tags</option>
            <option value="untagged" className="bg-kawa-gray">Sin Tag</option>
            {availableTags.map(tag => (
              <option key={tag} value={tag} className="bg-kawa-gray">{tag}</option>
            ))}
          </select>
        </div>

        {/* Filtro por ficha del Catálogo */}
        <div className="flex items-center gap-1 bg-kawa-gray border border-gray-800 rounded-lg p-1">
          <select
            value={masterFilter}
            onChange={(e) => setMasterFilter(e.target.value as 'all' | 'with' | 'without')}
            className="bg-transparent text-gray-400 hover:text-white px-3 py-2 text-sm font-medium focus:outline-none cursor-pointer appearance-none"
          >
            <option value="all" className="bg-kawa-gray">Con y sin ficha</option>
            <option value="with" className="bg-kawa-gray">Con ficha ({products.filter(p => p.master_id).length})</option>
            <option value="without" className="bg-kawa-gray">Sin ficha ({products.filter(p => !p.master_id).length})</option>
          </select>
        </div>
        {/* Filtro por Código OEM */}
        <div className="flex items-center gap-1 bg-kawa-gray border border-gray-800 rounded-lg p-1">
          <select 
            value={oemFilter} 
            onChange={(e) => setOemFilter(e.target.value)}
            className="bg-transparent text-gray-400 hover:text-white px-3 py-2 text-sm font-medium focus:outline-none cursor-pointer appearance-none"
          >
            <option value="all" className="bg-kawa-gray">Todos los OEM ({products.length})</option>
            <option value="with_oem" className="bg-kawa-gray">Con Código OEM ({products.filter(p => p.oem_code).length})</option>
            <option value="without_oem" className="bg-kawa-gray">Sin Código OEM ({products.filter(p => !p.oem_code).length})</option>
            {availableOems.length > 0 && (
              <optgroup label="Códigos OEM" className="bg-kawa-gray">
                {availableOems.map(oem => (
                  <option key={oem} value={oem} className="bg-kawa-gray font-mono">{oem}</option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
        <div className="flex items-center gap-1 bg-kawa-gray border border-gray-800 rounded-lg p-1">
          <button
            onClick={() => setStockFilter('all')}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              stockFilter === 'all'
                ? 'bg-kawa-green text-black'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Todos
          </button>
          <button
            onClick={() => setStockFilter('in_stock')}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              stockFilter === 'in_stock'
                ? 'bg-green-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            En Stock
          </button>
          <button
            onClick={() => setStockFilter('sold_out')}
            className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              stockFilter === 'sold_out'
                ? 'bg-red-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Agotado
          </button>
        </div>
      </div>

      {/* Products Grid */}
      <div className="flex items-center gap-2 mb-4 px-1">
        <input 
          type="checkbox" 
          id="selectAll"
          checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
          onChange={handleSelectAll}
          className="w-4 h-4 accent-kawa-green cursor-pointer rounded border-gray-600 bg-black/50"
        />
        <label htmlFor="selectAll" className="text-sm text-gray-400 cursor-pointer select-none">
          Seleccionar todos ({filteredProducts.length})
        </label>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredProducts.map((product) => (
          <div
            key={product.id}
            className="bg-kawa-gray rounded-xl border border-gray-800 overflow-hidden group"
          >
            {/* Image */}
            <div className="relative aspect-square">
              {/* Checkbox de Selección Masiva */}
              <div className="absolute top-2 right-2 z-20">
                <input 
                  type="checkbox" 
                  checked={selectedIds.includes(product.id)}
                  onChange={() => handleToggleSelect(product.id)}
                  className="w-6 h-6 border-2 border-white rounded-md cursor-pointer checked:bg-kawa-green checked:border-kawa-green shadow-md transition-all appearance-none flex items-center justify-center after:content-[''] checked:after:content-['✓'] checked:after:text-black checked:after:font-bold checked:after:text-sm bg-black/40 backdrop-blur-sm"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              <img
                src={product.images[0]?.url || '/placeholder.png'}
                alt={product.name}
                className="w-full h-full object-cover"
              />
              {/* Overlay actions */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  onClick={() => handleEdit(product)}
                  className="p-2 bg-kawa-green rounded-lg text-black hover:bg-kawa-green-light transition-colors"
                  title="Editar"
                >
                  <Pencil size={20} />
                </button>
                <button
                  onClick={() => handleDuplicate(product)}
                  className="p-2 bg-blue-500 rounded-lg text-white hover:bg-blue-600 transition-colors"
                  title="Duplicar"
                >
                  <Copy size={20} />
                </button>
                <button
                  onClick={() => setMarketplaceProduct(product)}
                  className="p-2 bg-[#1877F2] rounded-lg text-white hover:bg-[#166fe5] transition-colors"
                  title="Publicar en Marketplace"
                >
                  <Store size={20} />
                </button>
                {(!product.order_items || product.order_items.length === 0) ? (
                  <button
                    onClick={() => setDeleteConfirm(product.id)}
                    className="p-2 bg-red-500 rounded-lg text-white hover:bg-red-600 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 size={20} />
                  </button>
                ) : (
                  <button
                    className="p-2 bg-gray-600 rounded-lg text-gray-400 cursor-not-allowed"
                    title="No se puede eliminar (tiene órdenes asociadas)"
                    disabled
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>
              {/* Status badges */}
              <div className="absolute top-2 left-2 flex flex-col gap-1">
                {product.is_incoming ? (
                  <span className="px-2 py-1 rounded text-xs font-medium bg-orange-500/90 text-white">
                    En Camino
                  </span>
                ) : (
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      product.in_stock
                        ? 'bg-green-500/90 text-white'
                        : 'bg-red-500/90 text-white'
                    }`}
                  >
                    {product.in_stock ? 'En Stock' : 'Vendido'}
                  </span>
                )}
                {product.order_items && product.order_items.length > 0 && (
                  <span className="px-2 py-1 rounded text-xs font-medium bg-purple-600/90 text-white shadow-lg">
                    {product.order_items[0].order?.order_number || 'Vendido'}
                  </span>
                )}
                <span
                  className={`px-2 py-1 rounded text-xs font-medium ${
                    product.condition === 'nuevo'
                      ? 'bg-blue-500/90 text-white'
                      : 'bg-yellow-500/90 text-black'
                  }`}
                >
                  {product.condition === 'nuevo' ? 'Nuevo' : 'Usado'}
                </span>
              </div>
            </div>

            {/* Info */}
            <div className="p-4">
              <div className="flex justify-between items-start mb-1 flex-wrap gap-1">
                <p className="text-xs text-kawa-green mr-auto">{product.category_name}</p>
                <div className="flex gap-1 flex-wrap justify-end">
                  {product.latest_batch ? (
                    <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[10px] uppercase font-bold px-2 py-0.5 rounded">
                      {product.latest_batch.batch_number}
                    </span>
                  ) : (
                    <span className="bg-gray-500/10 text-gray-400 border border-gray-800 text-[10px] uppercase font-bold px-2 py-0.5 rounded">
                      Lote: Pendiente
                    </span>
                  )}
                  {product.group_tag && (
                    <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] uppercase font-bold px-2 py-0.5 rounded">
                      {product.group_tag}
                    </span>
                  )}
                  {product.oem_code && (
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                      OEM: {product.oem_code}
                    </span>
                  )}
                </div>
              </div>
              <h3 className="text-white font-medium truncate">{product.name}</h3>
              {product.master_id ? (
                <p className="text-[11px] text-emerald-400 truncate flex items-center gap-1 mt-0.5" title="Ficha del Catálogo">
                  <Layers size={11} className="shrink-0" /> {masterName(product.master_id)}
                </p>
              ) : (
                <p className="text-[11px] text-amber-400/80 flex items-center gap-1 mt-0.5">
                  <Layers size={11} className="shrink-0" /> Sin ficha
                </p>
              )}
              <p className="text-xl font-bold text-kawa-green mt-2">
                ${product.price.toLocaleString()}
              </p>
              {product.compatible_models.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {product.compatible_models.slice(0, 2).map((model) => (
                    <span
                      key={model.id}
                      className="px-2 py-0.5 bg-gray-800 rounded text-xs text-gray-400"
                    >
                      {model.name}
                    </span>
                  ))}
                  {product.compatible_models.length > 2 && (
                    <span className="px-2 py-0.5 bg-gray-800 rounded text-xs text-gray-400">
                      +{product.compatible_models.length - 2}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty state */}
      {filteredProducts.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-400">No se encontraron productos</p>
        </div>
      )}

      {/* Product Modal */}
      {isModalOpen && (
        <ProductModal
          product={selectedProduct}
          initialData={duplicateData}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
        />
      )}

      {marketplaceProduct && (
        <MarketplaceModal product={marketplaceProduct} onClose={() => setMarketplaceProduct(null)} />
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-kawa-gray rounded-xl p-6 max-w-md w-full border border-gray-800">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-white">Confirmar eliminación</h3>
              <button
                onClick={() => setDeleteConfirm(null)}
                className="text-gray-400 hover:text-white"
              >
                <X size={24} />
              </button>
            </div>
            <p className="text-gray-400 mb-6">
              ¿Estás seguro de que deseas eliminar este producto? Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2 px-4 border border-gray-700 rounded-lg text-white hover:bg-gray-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-2 px-4 bg-red-500 rounded-lg text-white hover:bg-red-600 transition-colors"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Tag Modal */}
      {/* Ligar a ficha */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-kawa-gray rounded-xl max-w-lg w-full border border-gray-800">
            <div className="p-4 border-b border-gray-800 flex justify-between items-center">
              <h2 className="text-lg font-bold text-white flex items-center gap-2"><Layers size={18} className="text-emerald-400" /> Ligar {selectedIds.length} a una ficha</h2>
              <button onClick={() => setIsLinkModalOpen(false)} className="text-gray-400 hover:text-white"><X size={22} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm text-gray-300 mb-1">Ficha del Catálogo</label>
                <select
                  value={linkMasterId}
                  onChange={(e) => setLinkMasterId(e.target.value)}
                  className="w-full px-3 py-2 bg-kawa-black border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-kawa-green"
                >
                  <option value="">Escoge la ficha…</option>
                  {masters.map(m => <option key={m.id} value={m.id}>{m.name}{m.oem_code ? ` · ${m.oem_code}` : ''}</option>)}
                </select>
                <p className="text-[11px] text-gray-500 mt-1">¿No está? Créala en Catálogo con "Nueva ficha" y vuelve aquí.</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={linkApplyData} onChange={(e) => setLinkApplyData(e.target.checked)} className="mt-1 w-4 h-4 accent-[#62BE1B]" />
                <span>
                  Ponerles los datos de la ficha
                  <span className="block text-[11px] text-gray-500">Nombre (conserva su lote), descripción, categoría, código OEM, tag, motos y fotos (solo a los que no tienen). Sin marcar, solo se ligan.</span>
                </span>
              </label>
              <ul className="max-h-40 overflow-y-auto text-xs text-gray-400 border border-gray-800 rounded-lg divide-y divide-gray-800">
                {products.filter(p => selectedIds.includes(p.id)).map(p => (
                  <li key={p.id} className="px-3 py-1.5 truncate">{p.name}{p.master_id ? <span className="text-amber-400"> · ya está en "{masterName(p.master_id)}"</span> : null}</li>
                ))}
              </ul>
              <div className="flex gap-3">
                <button onClick={() => setIsLinkModalOpen(false)} className="flex-1 py-2 border border-gray-700 rounded-lg text-white hover:bg-gray-800">Cancelar</button>
                <button
                  onClick={handleLink}
                  disabled={isLinking || !linkMasterId}
                  className="flex-1 py-2 bg-kawa-green text-black font-bold rounded-lg hover:bg-green-500 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLinking && <Loader2 size={16} className="animate-spin" />} Ligar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isBatchTagModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-kawa-gray rounded-xl p-6 w-full max-w-md border border-[#333] shadow-xl">
            <h2 className="text-xl font-bold text-white mb-4">Etiquetado Masivo</h2>
            <p className="text-gray-400 text-sm mb-4">
              Vas a aplicarle un Tag de Grupo a <strong>{selectedIds.length}</strong> productos seleccionados.
            </p>
            <input
               type="text"
               value={batchTagValue}
               onChange={(e) => setBatchTagValue(e.target.value)}
               placeholder="Ej: motorarranquen300"
               className="w-full bg-[#111] text-white rounded-lg border border-[#333] px-4 py-3 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 mt-2 mb-6"
            />
            <div className="flex gap-4">
               <button 
                 onClick={() => setIsBatchTagModalOpen(false)}
                 className="flex-1 py-3 bg-[#333] hover:bg-[#444] text-white rounded-lg transition-colors font-semibold"
                 disabled={isTagging}
               >
                 Cancelar
               </button>
               <button 
                 onClick={submitBatchTag}
                 className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold disabled:opacity-50 flex justify-center items-center"
                 disabled={isTagging}
               >
                 {isTagging ? (
                   <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                 ) : (
                   'Aplicar Tag'
                 )}
               </button>
            </div>
          </div>
        </div>
      )}
      {/* Batch Edit Modal */}
      {isBatchEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-kawa-gray rounded-xl p-6 w-full max-w-2xl border border-[#333] shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-white mb-4">Edición Masiva</h2>
            <p className="text-gray-400 text-sm mb-6">
              Selecciona los campos que deseas actualizar para <strong>{selectedIds.length}</strong> productos seleccionados.
            </p>

            <div className="space-y-4">
              {/* Price */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.price}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, price: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 w-24">Precio</label>
                <input
                  type="number"
                  value={batchEditData.price}
                  onChange={(e) => setBatchEditData({ ...batchEditData, price: e.target.value })}
                  disabled={!batchEditFlags.price}
                  placeholder="Nuevo precio"
                  className="flex-1 bg-kawa-gray text-white rounded-lg border border-[#444] px-3 py-2 focus:outline-none focus:border-kawa-green disabled:opacity-50"
                />
              </div>

              {/* Cost */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.cost}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, cost: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 w-24">Costo</label>
                <input
                  type="number"
                  value={batchEditData.cost}
                  onChange={(e) => setBatchEditData({ ...batchEditData, cost: e.target.value })}
                  disabled={!batchEditFlags.cost}
                  placeholder="Nuevo costo"
                  className="flex-1 bg-kawa-gray text-white rounded-lg border border-[#444] px-3 py-2 focus:outline-none focus:border-kawa-green disabled:opacity-50"
                />
              </div>

              {/* Condition */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.condition}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, condition: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 w-24">Condición</label>
                <select
                  value={batchEditData.condition}
                  onChange={(e) => setBatchEditData({ ...batchEditData, condition: e.target.value as 'nuevo' | 'usado' })}
                  disabled={!batchEditFlags.condition}
                  className="flex-1 bg-kawa-gray text-white rounded-lg border border-[#444] px-3 py-2 focus:outline-none focus:border-kawa-green disabled:opacity-50"
                >
                  <option value="usado">Usado</option>
                  <option value="nuevo">Nuevo</option>
                </select>
              </div>

              {/* In Stock */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.in_stock}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, in_stock: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 flex-1">En Stock</label>
                <input
                  type="checkbox"
                  checked={batchEditData.in_stock}
                  onChange={(e) => setBatchEditData({ ...batchEditData, in_stock: e.target.checked })}
                  disabled={!batchEditFlags.in_stock}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green disabled:opacity-50"
                />
              </div>

              {/* Is Incoming */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.is_incoming}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, is_incoming: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 flex-1">En Camino</label>
                <input
                  type="checkbox"
                  checked={batchEditData.is_incoming}
                  onChange={(e) => setBatchEditData({ ...batchEditData, is_incoming: e.target.checked })}
                  disabled={!batchEditFlags.is_incoming}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green disabled:opacity-50"
                />
              </div>

              {/* Categoría */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.category_id}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, category_id: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 w-24">Categoría</label>
                <select
                  value={batchEditData.category_id}
                  onChange={(e) => setBatchEditData({ ...batchEditData, category_id: e.target.value })}
                  disabled={!batchEditFlags.category_id}
                  className="flex-1 bg-kawa-gray text-white rounded-lg border border-[#444] px-3 py-2 focus:outline-none focus:border-kawa-green disabled:opacity-50"
                >
                  <option value="">Selecciona una categoría</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Código OEM */}
              <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                <input
                  type="checkbox"
                  checked={batchEditFlags.oem_code}
                  onChange={(e) => setBatchEditFlags({ ...batchEditFlags, oem_code: e.target.checked })}
                  className="w-5 h-5 rounded border-gray-700 bg-kawa-black text-kawa-green focus:ring-kawa-green"
                />
                <label className="text-sm font-medium text-gray-300 w-24">Código OEM</label>
                <input
                  type="text"
                  value={batchEditData.oem_code}
                  onChange={(e) => setBatchEditData({ ...batchEditData, oem_code: e.target.value })}
                  disabled={!batchEditFlags.oem_code}
                  placeholder="Ej: 21163-0058"
                  className="flex-1 bg-kawa-gray text-white rounded-lg border border-[#444] px-3 py-2 focus:outline-none focus:border-kawa-green disabled:opacity-50 uppercase font-mono"
                />
              </div>
            </div>

            <div className="flex gap-4 mt-6">
               <button 
                 onClick={() => setIsBatchEditModalOpen(false)}
                 className="flex-1 py-3 bg-[#333] hover:bg-[#444] text-white rounded-lg transition-colors font-semibold"
                 disabled={isBatchEditing}
               >
                 Cancelar
               </button>
               <button 
                 onClick={submitBatchEdit}
                 className="flex-1 py-3 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors font-semibold disabled:opacity-50 flex justify-center items-center"
                 disabled={isBatchEditing}
               >
                 {isBatchEditing ? (
                   <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                 ) : (
                   'Aplicar Cambios'
                 )}
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
