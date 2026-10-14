import React, { useState, useRef } from 'react';
import { Plus, Search, Filter, Edit2, Trash2, AlertTriangle, Package, DollarSign, BarChart2, Image as ImageIcon, Upload, X, QrCode, ScanLine } from 'lucide-react';
import { useAppStore } from '../store';
import { Product } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion } from 'motion/react';
import { Modal, ModalActions } from '../kit';
import { BarcodeScanner } from './BarcodeScanner';
import { ProductQR } from './ProductQR';
import { findProductByScan, isAppQr } from '../lib/scan';

export function Inventory() {
  const { products, addProduct, updateProduct, deleteProduct } = useAppStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [scanTarget, setScanTarget] = useState<'form' | 'search' | null>(null);
  const [barcodeValue, setBarcodeValue] = useState('');

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.barcode ?? '').includes(searchTerm.trim())
  );

  const stats = {
    totalItems: products.length,
    lowStock: products.filter(p => p.stock_quantity <= p.min_stock_level).length,
    totalValue: products.reduce((acc, p) => acc + (p.sale_price * p.stock_quantity), 0),
  };

  // Reduz a foto (fotos de celular têm vários MB) antes de guardar no banco
  const compressImage = (file: File, maxSize = 800): Promise<string> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Imagem inválida'));
      };
      img.src = url;
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setPreviewImage(await compressImage(file));
    } catch {
      alert('Não foi possível ler essa imagem. Tente outra.');
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const barcode = barcodeValue.trim();
    if (barcode && products.some((p) => p.barcode === barcode && p.id !== editingProduct?.id)) {
      alert('Já existe outro produto com este código de barras.');
      return;
    }
    const productData = {
      barcode: barcode || null,
      description: ((formData.get('description') as string) || '').trim() || null,
      name: formData.get('name') as string,
      category: formData.get('category') as string,
      cost_price: parseFloat(formData.get('cost_price') as string),
      sale_price: parseFloat(formData.get('sale_price') as string),
      stock_quantity: parseInt(formData.get('stock_quantity') as string),
      min_stock_level: parseInt(formData.get('min_stock_level') as string),
      image_url: previewImage || (formData.get('image_url') as string) || `https://picsum.photos/seed/${formData.get('name')}/400/300`,
    };

    // Só fecha o formulário se salvou; se der erro, mantém os dados preenchidos
    const ok = editingProduct
      ? await updateProduct(editingProduct.id, productData)
      : await addProduct(productData);
    if (!ok) return;
    setIsModalOpen(false);
    setEditingProduct(null);
    setPreviewImage(null);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setPreviewImage(product.image_url || null);
    setBarcodeValue(product.barcode ?? '');
    setIsModalOpen(true);
  };

  const openNew = (barcode = '') => {
    setEditingProduct(null);
    setPreviewImage(null);
    setBarcodeValue(barcode);
    setIsModalOpen(true);
  };

  // Resultado da leitura feita pelo botão "Ler código" da busca
  const handleSearchScan = (text: string) => {
    const found = findProductByScan(text, products);
    if (found) {
      openEdit(found);
      return;
    }
    if (isAppQr(text)) {
      alert('Este QR Code não corresponde a nenhum produto desta loja.');
      return;
    }
    if (window.confirm(`O código ${text} ainda não está cadastrado.\n\nCadastrar um novo produto com este código?`)) {
      openNew(text);
    }
  };

  // Resultado da leitura feita dentro do formulário do produto
  const handleFormScan = (text: string) => {
    if (isAppQr(text)) {
      alert('Isso é um QR Code do próprio app. Leia o código de barras do produto.');
      return;
    }
    setBarcodeValue(text.trim());
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Estoque e Produtos</h2>
          <p className="text-gray-500">Gerencie seu catálogo e controle a disponibilidade.</p>
        </div>
        <button 
          onClick={() => openNew()}
          className="flex items-center justify-center gap-2 bg-zinc-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-zinc-800 transition shadow-lg shadow-zinc-300"
        >
          <Plus size={20} />
          Novo Produto
        </button>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
          icon={<Package className="text-zinc-900" />} 
          label="Total de Itens" 
          value={stats.totalItems} 
          subValue="Produtos cadastrados"
        />
        <StatCard 
          icon={<AlertTriangle className={cn(stats.lowStock > 0 ? "text-amber-500" : "text-green-500")} />} 
          label="Estoque Baixo" 
          value={stats.lowStock} 
          subValue="Abaixo do limite de segurança"
          alert={stats.lowStock > 0}
        />
        <StatCard 
          icon={<DollarSign className="text-emerald-600" />} 
          label="Valor em Estoque" 
          value={formatCurrency(stats.totalValue)} 
          subValue="Preço de venda total"
        />
      </div>

      {/* Filters and Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar por nome ou categoria..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-zinc-800 outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setScanTarget('search')}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition font-semibold"
            >
              <ScanLine size={18} />
              Ler código
            </button>
            <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition">
              <Filter size={18} />
              Filtrar
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-gray-50 text-gray-400 text-[10px] uppercase tracking-widest font-black">
                <th className="px-6 py-4">Produto</th>
                <th className="px-6 py-4">Categoria</th>
                <th className="px-6 py-4 font-bold">Preço de Venda</th>
                <th className="px-6 py-4">Estoque Atual</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.map((product) => (
                <tr key={product.id} className="hover:bg-gray-50 transition group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                        <img 
                          src={product.image_url} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div>
                        <div className="font-bold text-gray-900 line-clamp-1">{product.name}</div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Custo: {formatCurrency(product.cost_price)}</div>
                        {product.barcode && <div className="text-[10px] text-gray-400 font-mono">{product.barcode}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-gray-500">{product.category}</td>
                  <td className="px-6 py-4 font-black text-zinc-900">{formatCurrency(product.sale_price)}</td>
                  <td className="px-6 py-4">
                     <div className={cn(
                       "inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold",
                       product.stock_quantity <= product.min_stock_level ? "bg-amber-50 text-amber-600 border border-amber-100" : "bg-zinc-100 text-zinc-900 border border-zinc-200"
                     )}>
                       {product.stock_quantity} un
                     </div>
                  </td>
                  <td className="px-6 py-4">
                    {product.stock_quantity <= product.min_stock_level ? (
                      <span className="flex items-center gap-1.5 text-amber-500 text-[10px] font-black uppercase tracking-tighter">
                        <AlertTriangle size={12} />
                        Repor Estoque
                      </span>
                    ) : (
                      <span className="text-green-500 text-[10px] font-black uppercase tracking-tighter">Em Dia</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setQrProduct(product)}
                        className="p-2 hover:bg-zinc-100 text-zinc-900 rounded-xl transition"
                        title="QR Code"
                      >
                        <QrCode size={16} />
                      </button>
                      <button 
                        onClick={() => openEdit(product)} 
                        className="p-2 hover:bg-zinc-100 text-zinc-900 rounded-xl transition"
                        title="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => {
                          if (window.confirm('Excluir este produto permanentemente?')) {
                            deleteProduct(product.id);
                          }
                        }} 
                        className="p-2 hover:bg-red-50 text-red-600 rounded-xl transition"
                        title="Excluir"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 text-gray-300">
                      <Package size={48} className="opacity-20" />
                      <p className="italic font-medium text-lg">Nenhum produto encontrado...</p>
                      <button onClick={() => openNew()} className="text-zinc-900 font-bold hover:underline">Cadastrar o primeiro agora</button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProduct ? 'Editar Produto' : 'Novo Produto'}
        size="lg"
        footer={
          <ModalActions
            onCancel={() => setIsModalOpen(false)}
            confirmLabel="Salvar Produto"
            formId="product-form"
          />
        }
      >
        <form id="product-form" onSubmit={handleSave} className="space-y-6">
              {/* Imagem do Produto */}
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-6 bg-gray-50 hover:bg-gray-100 transition relative group">
                {previewImage ? (
                  <div className="relative w-full aspect-video md:w-64 md:h-40">
                    <img src={previewImage} className="w-full h-full object-contain rounded-xl" />
                    <button 
                      type="button"
                      onClick={() => setPreviewImage(null)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow-lg"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="text-center">
                    <ImageIcon size={40} className="mx-auto text-gray-300 mb-2" />
                    <p className="text-sm text-gray-500 font-medium whitespace-pre-wrap">Clique para selecionar uma imagem ou cole uma URL abaixo</p>
                  </div>
                )}
                <input 
                  type="file" 
                  accept="image/*" 
                  className="absolute inset-0 opacity-0 cursor-pointer" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="col-span-1 md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Nome do Produto</label>
                  <input name="name" defaultValue={editingProduct?.name} required placeholder="Ex: Café Expresso, Livro UX Design" className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Categoria</label>
                  <input name="category" defaultValue={editingProduct?.category} required placeholder="Ex: Bebidas, Literatura" className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Ou cole uma URL da Imagem</label>
                  <input 
                    name="image_url" 
                    defaultValue={editingProduct?.image_url} 
                    onChange={(e) => setPreviewImage(e.target.value)}
                    placeholder="https://..." 
                    className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" 
                  />
                </div>
                <div className="col-span-1 md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Código de barras (opcional)</label>
                  <div className="flex gap-2">
                    <input
                      name="barcode"
                      value={barcodeValue}
                      onChange={(e) => setBarcodeValue(e.target.value)}
                      inputMode="numeric"
                      placeholder="Digite ou leia com a câmera"
                      className="flex-1 px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800 font-mono"
                    />
                    <button type="button" onClick={() => setScanTarget('form')} className="sh-btn sh-btn-secondary">
                      <ScanLine size={16} /> Ler
                    </button>
                  </div>
                </div>
                <div className="col-span-1 md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Descrição (opcional)</label>
                  <textarea name="description" rows={2} defaultValue={editingProduct?.description ?? ''} className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1 text-red-600">Preço de Custo (R$)</label>
                  <input name="cost_price" type="number" step="0.01" defaultValue={editingProduct?.cost_price} required className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1 text-green-600">Preço de Venda (R$)</label>
                  <input name="sale_price" type="number" step="0.01" defaultValue={editingProduct?.sale_price} required className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Qtd em Estoque</label>
                  <input name="stock_quantity" type="number" defaultValue={editingProduct?.stock_quantity} required className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Estoque de Segurança</label>
                  <input name="min_stock_level" type="number" defaultValue={editingProduct?.min_stock_level} required className="w-full px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-zinc-800" />
                </div>
              </div>
        </form>
      </Modal>

      <BarcodeScanner
        open={scanTarget !== null}
        onClose={() => setScanTarget(null)}
        title={scanTarget === 'form' ? 'Ler código de barras' : 'Buscar por código'}
        onDetected={scanTarget === 'form' ? handleFormScan : handleSearchScan}
      />
      <ProductQR product={qrProduct} onClose={() => setQrProduct(null)} />
    </div>
  );
}

function StatCard({ icon, label, value, subValue, alert }: { icon: React.ReactNode, label: string, value: string | number, subValue: string, alert?: boolean }) {
  return (
    <div className={cn(
      "bg-white p-6 rounded-2xl shadow-sm border transition-all",
      alert ? "border-amber-200 bg-amber-50/30" : "border-gray-100"
    )}>
      <div className="flex items-center gap-4 mb-3">
        <div className="p-3 bg-gray-50 rounded-xl">{icon}</div>
        <div className="text-sm font-semibold text-gray-500 uppercase tracking-tight">{label}</div>
      </div>
      <div className="text-3xl font-bold text-gray-900 mb-1 leading-none">{value}</div>
      <div className="text-xs text-gray-400 font-medium">{subValue}</div>
    </div>
  );
}
