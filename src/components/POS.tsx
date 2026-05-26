import React, { useState, useMemo } from 'react';
import { Search, ShoppingCart, Trash2, CreditCard, Banknote, QrCode, ArrowRight, User, Package, Minus, Plus, X } from 'lucide-react';
import { useAppStore } from '../store';
import { Product, PaymentMethod } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface CartItem {
  product: Product;
  quantity: number;
}

export function POS() {
  const { products, currentSession, addSale, updateProduct } = useAppStore();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentModal, setPaymentModal] = useState(false);
  const [isCartVisible, setIsCartVisible] = useState(false);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) && p.stock_quantity > 0
  );

  const cartTotal = cart.reduce((acc, item) => acc + (item.product.sale_price * item.quantity), 0);
  const totalItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) return prev;
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { product, quantity: 1 }];
    });
    // Feedback visual ou abrir carrinho no mobile se for o primeiro item?
    // setIsCartVisible(true); 
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) return item;
        if (newQty > item.product.stock_quantity) return item;
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const finalizeSale = async (method: PaymentMethod) => {
    if (!currentSession) return;

    const newSale = {
      session_id: currentSession.id,
      total_amount: cartTotal,
      payment_method: method,
    };

    const saleItems = cart.map(item => ({
      product_id: item.product.id,
      product_name: item.product.name,
      quantity: item.quantity,
      unit_price: item.product.sale_price
    }));

    // Registrar Venda (O store agora cuida do estoque e do branch_id)
    await addSale(newSale, saleItems);

    setCart([]);
    setPaymentModal(false);
  };

  if (!currentSession) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
        <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center text-red-500">
          <ShoppingCart size={40} />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Caixa Fechado</h2>
          <p className="text-gray-500 max-w-sm">Você precisa abrir o caixa para começar a realizar vendas no PDV.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col md:flex-row gap-4 md:gap-8 overflow-hidden pt-2 md:pt-4 relative">
      {/* Products Selection */}
      <div className={cn(
        "flex-1 flex flex-col gap-4 md:gap-6 overflow-hidden transition-all",
        isCartVisible ? "hidden md:flex" : "flex"
      )}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Vendas</h2>
            <button 
              onClick={() => setIsCartVisible(true)}
              className="md:hidden flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-bold"
            >
              <ShoppingCart size={18} />
              Carrinho ({totalItemsCount})
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Pesquisar produtos..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-2 md:py-3 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none shadow-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4 pb-20 md:pb-4">
          {filteredProducts.map(product => (
            <motion.button
              key={product.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => addToCart(product)}
              className="group bg-white p-3 md:p-4 rounded-2xl md:rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition text-left flex flex-col h-full"
            >
              <img 
                src={product.image_url} 
                alt={product.name} 
                className="w-full aspect-square rounded-xl md:rounded-2xl object-cover mb-2 md:mb-4 bg-gray-50 group-hover:scale-105 transition-transform duration-300" 
                referrerPolicy="no-referrer"
              />
              <div className="flex-1">
                <div className="font-bold text-gray-900 text-sm md:text-base leading-tight mb-0.5 md:mb-1 line-clamp-2 md:line-clamp-none">{product.name}</div>
                <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1 md:mb-2">{product.category}</div>
              </div>
              <div className="flex items-center justify-between mt-auto pt-1 md:pt-2">
                <div className="text-base md:text-lg font-black text-blue-600">{formatCurrency(product.sale_price)}</div>
              </div>
            </motion.button>
          ))}
          {filteredProducts.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-400 italic">
              Nenhum produto disponível.
            </div>
          )}
        </div>
      </div>

      {/* Cart Area */}
      <div className={cn(
        "w-full md:w-96 flex flex-col bg-white border border-gray-100 md:rounded-3xl shadow-sm overflow-hidden",
        "fixed inset-0 z-50 md:relative md:inset-auto",
        isCartVisible ? "flex" : "hidden md:flex"
      )}>
        <div className="p-6 border-b border-gray-50 flex items-center justify-between bg-white sticky top-0">
          <div className="flex items-center gap-2">
            <ShoppingCart size={20} className="text-blue-600" />
            <h3 className="font-bold text-lg">Carrinho</h3>
            <span className="text-xs font-bold bg-blue-50 text-blue-600 px-3 py-1 rounded-full">{totalItemsCount}</span>
          </div>
          <button onClick={() => setIsCartVisible(false)} className="md:hidden p-2 hover:bg-gray-100 rounded-full">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
          <AnimatePresence>
            {cart.map(item => (
              <motion.div 
                key={item.product.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-2xl transition"
              >
                <img 
                  src={item.product.image_url} 
                  className="w-12 h-12 rounded-xl object-cover" 
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1">
                  <div className="font-bold text-sm text-gray-900 truncate w-32">{item.product.name}</div>
                  <div className="text-xs text-blue-600 font-bold">{formatCurrency(item.product.sale_price)}</div>
                </div>
                <div className="flex items-center bg-gray-100 rounded-lg p-1">
                  <button onClick={() => updateQuantity(item.product.id, -1)} className="p-1 hover:bg-white rounded transition"><Minus size={12} /></button>
                  <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.product.id, 1)} className="p-1 hover:bg-white rounded transition"><Plus size={12} /></button>
                </div>
                <button onClick={() => removeFromCart(item.product.id)} className="text-gray-300 hover:text-red-500 transition">
                  <Trash2 size={16} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {cart.length === 0 && (
            <div className="text-center py-12 text-gray-400">
               Carrinho vazio
            </div>
          )}
        </div>

        <div className="p-6 bg-gray-50 border-t border-gray-100 space-y-4">
          <div className="flex items-center justify-between font-bold">
            <span className="text-gray-500 uppercase text-xs tracking-widest">Total</span>
            <span className="text-2xl text-blue-600 tracking-tighter">{formatCurrency(cartTotal)}</span>
          </div>
          <button 
            disabled={cart.length === 0}
            onClick={() => setPaymentModal(true)}
            className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition shadow-lg shadow-blue-100 disabled:opacity-50 disabled:shadow-none"
          >
            Pagar Agora
            <ArrowRight size={20} />
          </button>
        </div>
      </div>

      {/* Payment Modal */}
      {paymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-in fade-in">
          <motion.div 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8"
          >
            <div className="text-center mb-8">
              <h3 className="text-2xl font-black mb-2">Finalizar Venda</h3>
              <p className="text-gray-500">Escolha a forma de pagamento preferida pelo cliente.</p>
              <div className="text-4xl font-black text-blue-600 mt-6 tracking-tighter">{formatCurrency(cartTotal)}</div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <PaymentButton 
                onClick={() => finalizeSale('dinheiro')}
                icon={<Banknote className="text-emerald-500" />}
                label="Dinheiro em Espécie"
                color="border-emerald-100 hover:bg-emerald-50"
              />
              <PaymentButton 
                onClick={() => finalizeSale('cartao')}
                icon={<CreditCard className="text-blue-500" />}
                label="Cartão (Crédito/Débito)"
                color="border-blue-100 hover:bg-blue-50"
              />
              <PaymentButton 
                onClick={() => finalizeSale('pix')}
                icon={<QrCode className="text-purple-500" />}
                label="Pix Estratégico"
                color="border-purple-100 hover:bg-purple-50"
              />
            </div>

            <button 
              onClick={() => setPaymentModal(false)}
              className="w-full mt-8 py-3 text-gray-500 font-bold hover:bg-gray-50 rounded-xl transition"
            >
              Cancelar
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function PaymentButton({ icon, label, color, onClick }: { icon: React.ReactNode, label: string, color: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-4 p-5 border-2 rounded-2xl transition-all text-left",
        color
      )}
    >
      <div className="p-3 bg-white rounded-xl shadow-sm border border-inherit">
        {icon}
      </div>
      <span className="font-bold text-lg">{label}</span>
    </button>
  );
}
