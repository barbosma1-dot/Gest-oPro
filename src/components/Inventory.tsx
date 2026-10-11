import React, { useState, useRef } from 'react';
import { Plus, Search, Filter, Edit2, Trash2, AlertTriangle, Package, DollarSign, BarChart2, Image as ImageIcon, Upload, X } from 'lucide-react';
import { useAppStore } from '../store';
import { Product } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion } from 'motion/react';

export function Inventory() {
  const { products, addProduct, updateProduct, deleteProduct } = useAppStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    totalItems: products.length,
    lowStock: products.filter(p => p.stock_quantity <= p.min_stock_level).length,
    totalValue: products.reduce((acc, p) => acc + (p.sale_price * p.stock_quantity), 0),
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const productData = {
      name: formData.get('name') as string,
      category: formData.get('category') as string,
      cost_price: parseFloat(formData.get('cost_price') as string),
      sale_price: parseFloat(formData.get('sale_price') as string),
      stock_quantity: parseInt(formData.get('stock_quantity') as string),
      min_stock_level: parseInt(formData.get('min_stock_level') as string),
      image_url: previewImage || (formData.get('image_url') as string) || `https://picsum.photos/seed/${formData.get('name')}/400/300`,
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, productData);
    } else {
      addProduct(productData);
    }
    setIsModalOpen(false);
    setEditingProduct(null);
    setPreviewImage(null);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setPreviewImage(product.image_url || null);
    setIsModalOpen(true);
  };

  const openNew = () => {
    setEditingProduct(null);
    setPreviewImage(null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Estoque e Produtos</h2>
          <p className="text-gray-500">Gerencie seu catálogo e controle a disponibilidade.</p>
        </div>
        <button 
          onClick={openNew}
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
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
                      <button onClick={openNew} className="text-zinc-900 font-bold hover:underline">Cadastrar o primeiro agora</button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-in fade-in">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden"
          >
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="text-xl font-bold">{editingProduct ? 'Editar Produto' : 'Novo Produto'}</h3>
              <button onClick={() => setIsModalOpen(false)}><X size={24} className="text-gray-400" /></button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6 max-h-[80vh] overflow-y-auto">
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
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 px-4 border rounded-xl font-bold hover:bg-gray-50">Cancelar</button>
                <button type="submit" className="flex-1 py-3 px-4 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 shadow-lg shadow-zinc-200">Salvar Produto</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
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
