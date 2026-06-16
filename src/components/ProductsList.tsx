import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Edit2, Trash2, Search, X, Check, ShoppingBag, 
  AlertCircle, FileSpreadsheet, Upload, ChevronLeft, ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { ProductData } from '../types.ts';
import * as XLSX from 'xlsx';

interface ProductsListProps {
  authToken: string;
  userEmail?: string;
}

export default function ProductsList({ authToken, userEmail = '' }: ProductsListProps) {
  // Temporary bypass: grant all authenticated users full operational/owner rights
  const isOwner = true;
  const [productsList, setProductsList] = useState<ProductData[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  
  // Pagination & Filtering state
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [loading, setLoading] = useState(true);
  const [errorStr, setErrorStr] = useState<string | null>(null);

  // Edit / Add Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductData | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [rate, setRate] = useState('0');

  // Excel Importer panel state
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSuccessCount, setImportSuccessCount] = useState<number | null>(null);

  // Delete product confirmation modal state
  const [productToDelete, setProductToDelete] = useState<ProductData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setErrorStr(null);
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search,
        category: categoryFilter,
        sortBy
      });

      const res = await fetch(`/api/products?${queryParams.toString()}`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Failed to retrieve products catalog');
      
      const data = await res.json();
      setProductsList(data.products);
      setTotalProducts(data.total);
      setCategories(data.categories || []);
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Failed to fetch catalogue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchProducts();
    }
  }, [authToken, page, search, categoryFilter, sortBy]);

  const openAddModal = () => {
    setEditingProduct(null);
    setName('');
    setSku('');
    setDescription('');
    setCategory('General');
    setUnit('pcs');
    setRate('0');
    setErrorStr(null);
    setModalOpen(true);
  };

  const openEditModal = (p: ProductData) => {
    setEditingProduct(p);
    setName(p.name);
    setSku(p.sku || '');
    setDescription(p.description || '');
    setCategory(p.category || 'General');
    setUnit(p.unit || 'pcs');
    setRate(p.rate || '0');
    setErrorStr(null);
    setModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete || !productToDelete.id) return;
    try {
      setIsDeleting(true);
      setErrorStr(null);
      const res = await fetch(`/api/products/${productToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Deletion rejected of product');
      setProductToDelete(null);
      fetchProducts();
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Failed to delete product.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      const payload: ProductData = {
        name,
        sku: sku || null,
        description: description || null,
        category: category || 'General',
        unit,
        rate: parseFloat(rate).toFixed(2)
      };

      let res;
      if (editingProduct) {
        res = await fetch(`/api/products/${editingProduct.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch('/api/products', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) throw new Error('Database transaction failed.');
      setModalOpen(false);
      fetchProducts();
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Failed to sync product.');
    }
  };

  // Excel / CSV Import Handling
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setImporting(true);
    setImportSuccessCount(null);
    setErrorStr(null);

    const file = files[0];
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        
        // Parse rows to raw JSON
        const rawRows = XLSX.utils.sheet_to_json<any>(ws);
        
        if (rawRows.length === 0) {
          throw new Error("Excel sheet contains no readable rows.");
        }

        // Format raw rows to target schema (mappings key cases list)
        const parsedRows = rawRows.map(row => {
          const nameVal = row['Product Name'] || row['name'] || row['Name'] || '';
          const descVal = row['Description'] || row['description'] || row['Desc'] || '';
          const skuVal = row['SKU'] || row['sku'] || row['Product Code'] || '';
          const catVal = row['Category'] || row['category'] || 'Imported';
          const unitVal = row['Unit'] || row['unit'] || 'pcs';
          const rateVal = String(row['Rate'] || row['rate'] || row['Price'] || '0');

          return {
            name: nameVal,
            description: descVal,
            sku: skuVal,
            category: catVal,
            unit: unitVal,
            rate: rateVal
          };
        }).filter(item => !!item.name.trim()); // drop rows with missing product name

        if (parsedRows.length === 0) {
          throw new Error("No rows matched requirements (Missing 'Product Name' column)");
        }

        // Send to bulk endpoint
        const res = await fetch('/api/products/import', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(parsedRows)
        });

        if (!res.ok) {
          throw new Error("Post to database bulk api rejected");
        }

        const resData = await res.json();
        setImportSuccessCount(resData.count);
        fetchProducts();
      } catch (err: any) {
        console.error("Bulk Import parsing fail:", err);
        setErrorStr(err.message || 'Import failed. Verify columns: "Product Name", "Description", "Category"');
      } finally {
        setImporting(false);
      }
    };

    reader.readAsBinaryString(file);
  };

  const totalPages = Math.ceil(totalProducts / limit) || 1;

  return (
    <div className="space-y-6" id="product-management-module">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Product Catalogue</h1>
          <p className="text-xs text-slate-500">Manage 500+ sanitary fixtures, piping sections, and plumbing valves.</p>
        </div>
        {isOwner && (
          <div className="flex gap-2">
            <button
              onClick={() => { setImportOpen(!importOpen); setImportSuccessCount(null); }}
              className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-sm text-slate-700 transition active:scale-95 cursor-pointer font-medium"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Import CSV / Excel
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition active:scale-95 cursor-pointer shadow-sm shadow-blue-100"
            >
              <Plus className="h-4 w-4" />
              Add Product Item
            </button>
          </div>
        )}
      </div>

      {/* Excel Drag & Drop Panel */}
      {importOpen && (
        <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-4 animate-scale-up">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Upload className="h-4 w-4 text-blue-650" />
                Upload Catalogue Spreadsheet
              </h3>
              <p className="text-xs text-slate-500 mt-1">Upload a CSV or Excel (.xlsx) file. Columns will map automatically based on their titles.</p>
            </div>
            <button onClick={() => setImportOpen(false)} className="p-1 hover:bg-slate-200 rounded text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-white border border-slate-150 rounded-lg text-xs space-y-2">
              <span className="font-bold font-mono uppercase text-slate-400 text-[10px]">Expected File template columns:</span>
              <ul className="list-disc pl-4 space-y-1 text-slate-500 font-mono text-[11px]">
                <li><strong className="text-slate-800">Product Name</strong> (e.g. Astral Pipe 110mm)</li>
                <li><strong>Description</strong> (e.g. Schedule-40 CPVC)</li>
                <li><strong>SKU</strong> (e.g. HW-PVC-1001)</li>
                <li><strong>Category</strong> (e.g. PVC & CPVC Pipes)</li>
                <li><strong>Unit</strong> (e.g. meter, meter, kg)</li>
                <li><strong>Rate</strong> (e.g. 350.00)</li>
              </ul>
            </div>

            <div className="flex flex-col justify-center items-center p-6 border-2 border-dashed border-slate-300 rounded-lg bg-white relative hover:bg-slate-50 transition cursor-pointer self-stretch min-h-[120px]">
              <input
                type="file"
                accept=".csv, .xlsx, .xls"
                onChange={handleFileUpload}
                disabled={importing}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <FileSpreadsheet className="h-8 w-8 text-slate-400 mb-2 animate-bounce" />
              <span className="text-xs font-semibold text-slate-600">{importing ? 'Processing columns and rows...' : 'Select XLS / CSV file'}</span>
              <span className="text-[10px] text-slate-400 mt-0.5">Loads up to 5,000+ items instant</span>
            </div>
          </div>

          {importSuccessCount !== null && (
            <div className="p-3 bg-emerald-50 text-emerald-800 font-medium rounded-lg text-xs flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600" />
              <span>Import successful. Added {importSuccessCount} catalog records to your Cloud SQL profile.</span>
            </div>
          )}
        </div>
      )}

      {errorStr && (
        <div className="p-4 bg-rose-50 text-rose-800 rounded-xl border border-rose-100 flex items-center gap-3 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorStr}</span>
        </div>
      )}

      {/* Filter and Search controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Search catalog products..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-mono font-bold text-slate-400 uppercase shrink-0">Sort By:</span>
            <select
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
              className="w-full sm:w-40 pl-2 pr-8 py-1.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
            >
              <option value="recent">Recent First</option>
              <option value="name">Alphabetical (A-Z)</option>
            </select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-mono font-bold text-slate-400 uppercase shrink-0">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="w-full sm:w-48 pl-2 pr-8 py-1.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Products table list catalog */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
          Retrieving inventory sheets...
        </div>
      ) : productsList.length === 0 ? (
        <div className="py-12 bg-white border border-dashed border-slate-200 rounded-xl text-center space-y-2">
          <p className="text-sm text-slate-400">No products match current filters.</p>
          <button onClick={openAddModal} className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer">
            Register custom hardware item
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden" id="products-table-box">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">
                  <th className="py-3.5 px-4 w-32">SKU Code</th>
                  <th className="py-3.5 px-4">Item Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 w-20">Unit</th>
                  <th className="py-3.5 px-4 text-right w-24">Base Rate</th>
                  {isOwner && <th className="py-3.5 px-4 w-28">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700 text-sm">
                {productsList.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-500 text-xs">
                      {p.sku || 'N/A'}
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-[10px] text-slate-400 line-clamp-1">{p.description || 'No custom description provided'}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-medium text-slate-500 px-2 py-0.5 rounded bg-slate-100 border border-slate-200/40">
                        {p.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {p.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      ₹{parseFloat(p.rate).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    {isOwner && (
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(p)}
                            className="p-1 border border-slate-200 rounded text-slate-400 hover:text-blue-600 hover:border-blue-200 transition cursor-pointer"
                            title="Edit product info"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setProductToDelete(p)}
                            className="p-1 border border-slate-200 rounded text-slate-400 hover:text-red-600 hover:border-red-200 transition cursor-pointer"
                            title="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          <div className="flex items-center justify-between p-4 border-t border-slate-100 bg-slate-50/50">
            <span className="text-xs text-slate-400">
              Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalProducts} items total)
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 border border-slate-200 rounded hover:bg-white disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1.5 border border-slate-200 rounded hover:bg-white disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

        </div>
      )}

      {/* Editor Modal Overlay */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-100 animate-scale-up">
            
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">{editingProduct ? 'Update Product Item' : 'New Product Item'}</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 hover:bg-slate-50 rounded">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              
              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-slate-400">Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                  placeholder="E.g., Zoloto Brass Ball Valve 1/2 inch"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">SKU / Product Code</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="HW-VALV-12"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="E.g., Valves & Controls"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Unit of Measurement</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                  >
                    <option value="pcs">pcs (pieces)</option>
                    <option value="box">box</option>
                    <option value="meter">meter</option>
                    <option value="length">length</option>
                    <option value="kg">kg (kilograms)</option>
                    <option value="can">can</option>
                    <option value="set">set</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Base Sales Rate *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    disabled={!isOwner}
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 disabled:bg-slate-100 disabled:text-slate-500"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono font-bold uppercase text-slate-400">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                  placeholder="Enter custom specifications..."
                />
              </div>

              {/* Modal footer */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition active:scale-95 cursor-pointer"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Product Delete Confirmation Modal */}
      <AnimatePresence>
        {productToDelete && (
          <div className="fixed inset-0 z-100 flex items-center justify-center p-4" id="delete-product-modal-parent">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setProductToDelete(null)}
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
              className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100 z-50 font-sans"
            >
              <button
                onClick={() => setProductToDelete(null)}
                disabled={isDeleting}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition disabled:opacity-50"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="bg-rose-50/50 p-6 pb-4 border-b border-rose-100/50 flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 shadow-sm shadow-rose-100/60 animate-pulse animate-duration-1000">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-rose-900 tracking-tight">
                    Delete Product
                  </h3>
                  <p className="text-xs text-rose-700/85 leading-relaxed">
                    This action is permanent and will remove this product from the master product catalogue.
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-sans tracking-wider font-semibold">SKU Code</span>
                      <span className="font-mono text-slate-700 block mt-1 select-all">{productToDelete.sku || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-sans tracking-wider font-semibold">Category</span>
                      <span className="font-semibold text-slate-700 block mt-1 truncate">{productToDelete.category}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-200/50 pt-2 text-xs">
                    <span className="text-slate-400 block text-[10px] uppercase tracking-wider font-semibold">Product Name</span>
                    <p className="font-bold text-slate-900 mt-1 truncate">{productToDelete.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => setProductToDelete(null)}
                    disabled={isDeleting}
                    className="w-full px-4 py-2.5 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteConfirm}
                    disabled={isDeleting}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-rose-100 transition duration-200 cursor-pointer ${
                      isDeleting
                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60 shadow-none'
                        : 'bg-rose-600 text-white hover:bg-rose-700 active:scale-95'
                    }`}
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    {isDeleting ? 'Deleting...' : 'Delete Product'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
