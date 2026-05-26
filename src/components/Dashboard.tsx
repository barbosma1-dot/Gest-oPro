import React from 'react';
import { TrendingUp, Banknote, CreditCard, QrCode, AlertCircle, ShoppingBag, Plus, Lock, Sparkles, Lightbulb, CheckCircle2, PiggyBank, ArrowRight, LineChart, Loader2 } from 'lucide-react';
import { useAppStore } from '../store';
import { formatCurrency, cn } from '../lib/utils';
import { motion } from 'motion/react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, Legend } from 'recharts';

export function Dashboard() {
  const { currentSession, sales, products, closeSession } = useAppStore();
  const [actualCash, setActualCash] = React.useState<string>('');
  const [isCloseModalOpen, setIsCloseModalOpen] = React.useState(false);
  const [isOpenModalOpen, setIsOpenModalOpen] = React.useState(false);
  const [initialBalance, setInitialBalance] = React.useState<string>('0');

  // AI Insights states
  const [aiReport, setAiReport] = React.useState<any>(null);
  const [isAiLoading, setIsAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [loadingStep, setLoadingStep] = React.useState(0);
  const [activeAiTab, setActiveAiTab] = React.useState<'summary' | 'pricing' | 'promotions'>('summary');

  React.useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAiLoading) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % 4);
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [isAiLoading]);

  const loadingSteps = [
    "Compilando faturamento diário...",
    "Varrendo níveis mínimos de estoque...",
    "Analisando faturamento e liquidez das categorias...",
    "Projetando combos promocionais baseados em vendas de alimentos e leituras..."
  ];

  const handleGenerateReport = async () => {
    setIsAiLoading(true);
    setAiError(null);
    setAiReport(null);
    setLoadingStep(0);
    try {
      const response = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          products,
          sales,
          currentSession,
        }),
      });
      if (!response.ok) {
        throw new Error("Não foi possível conectar ao servidor de IA. Verifique sua chave API.");
      }
      const data = await response.json();
      setAiReport(data);
    } catch (err: any) {
      setAiError(err?.message || "Houve uma falha ao solicitar auditoria da IA.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const sessionSales = sales.filter(s => s.session_id === currentSession?.id);
  const totalSales = sessionSales.reduce((acc, s) => acc + s.total_amount, 0);

  const paymentTotals = {
    dinheiro: sessionSales.filter(s => s.payment_method === 'dinheiro').reduce((acc, s) => acc + s.total_amount, 0),
    cartao: sessionSales.filter(s => s.payment_method === 'cartao').reduce((acc, s) => acc + s.total_amount, 0),
    pix: sessionSales.filter(s => s.payment_method === 'pix').reduce((acc, s) => acc + s.total_amount, 0),
  };

  // Chart Data: Payment Methods
  const paymentData = [
    { name: 'Dinheiro', value: paymentTotals.dinheiro, color: '#10b981' },
    { name: 'Cartão', value: paymentTotals.cartao, color: '#3b82f6' },
    { name: 'PIX', value: paymentTotals.pix, color: '#8b5cf6' },
  ].filter(d => d.value > 0);

  // Chart Data: Top Products
  const productSalesMap: Record<string, number> = {};
  sales.forEach(sale => {
    sale.items?.forEach(item => {
      productSalesMap[item.product_name || 'Desconhecido'] = (productSalesMap[item.product_name || 'Desconhecido'] || 0) + item.quantity;
    });
  });

  const topProductsData = Object.entries(productSalesMap)
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  // Chart Data: Categories
  const categorySalesMap: Record<string, number> = {};
  sales.forEach(sale => {
    sale.items?.forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      const category = product?.category || 'Outros';
      categorySalesMap[category] = (categorySalesMap[category] || 0) + (item.quantity * item.unit_price);
    });
  });

  const categoryData = Object.entries(categorySalesMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  const expectedCashOnHand = (currentSession?.opening_balance || 0) + paymentTotals.dinheiro;
  const cashDifference = actualCash ? parseFloat(actualCash) - expectedCashOnHand : 0;

  const lowStockProducts = products.filter(p => p.stock_quantity <= p.min_stock_level);

  const handleConfirmClose = () => {
    const finalBalance = actualCash ? parseFloat(actualCash) : expectedCashOnHand;
    closeSession(finalBalance);
    setIsCloseModalOpen(false);
    setActualCash('');
  };

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      <header className="flex flex-col gap-2 md:flex-row md:items-center justify-between">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Painel Principal</h2>
          <p className="text-sm text-gray-500">Resumo do dia, {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date())}.</p>
        </div>
        {currentSession ? (
          <button 
            onClick={() => setIsCloseModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-red-600 text-white px-5 py-3 rounded-2xl font-bold hover:bg-red-700 transition shadow-lg shadow-red-100"
          >
            <Lock size={18} />
            Fechar Caixa
          </button>
        ) : (
          <button 
            onClick={() => setIsOpenModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-green-600 text-white px-5 py-3 rounded-2xl font-bold hover:bg-green-700 transition shadow-lg shadow-green-100"
          >
            <Plus size={18} />
            Abrir Novo Caixa
          </button>
        )}
      </header>

      {/* Confirmation Modal */}
      {isCloseModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[100] animate-in fade-in">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
          >
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <Lock size={32} />
            </div>
            <h3 className="text-2xl font-black mb-2">Fechar Caixa?</h3>
            <p className="text-gray-500 text-sm mb-6 leading-relaxed">
              Você está prestes a encerrar as atividades de hoje. O saldo final em dinheiro será registrado como:
              <br />
              <strong className="text-gray-900 text-lg">{formatCurrency(actualCash ? parseFloat(actualCash) : expectedCashOnHand)}</strong>
            </p>

            {cashDifference !== 0 && actualCash && (
              <div className={cn(
                "p-3 rounded-xl mb-6 text-xs font-bold",
                cashDifference > 0 ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"
              )}>
                Atenção: Existe uma {cashDifference > 0 ? 'sobra' : 'quebra'} de {formatCurrency(Math.abs(cashDifference))}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button 
                onClick={handleConfirmClose}
                className="w-full py-4 bg-red-600 text-white rounded-2xl font-black hover:bg-red-700 transition shadow-lg shadow-red-100"
              >
                Sim, Fechar Agora
              </button>
              <button 
                onClick={() => setIsCloseModalOpen(false)}
                className="w-full py-3 text-gray-400 font-bold hover:bg-gray-50 rounded-xl transition"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reopen Session Modal */}
      {!currentSession && isOpenModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[100] animate-in fade-in">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl"
          >
            <h3 className="text-2xl font-black mb-6 text-center">Abrir Caixa</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-gray-400 mb-2 tracking-widest text-center">Valor Inicial em Dinheiro</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">R$</span>
                  <input 
                    type="number" 
                    autoFocus
                    placeholder="0,00"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-green-600 outline-none font-bold text-xl text-center"
                  />
                </div>
              </div>
              <button 
                onClick={() => {
                  const balance = initialBalance ? parseFloat(initialBalance) : 0;
                  useAppStore.getState().openSession(balance);
                  setIsOpenModalOpen(false);
                }}
                className="w-full py-4 bg-green-600 text-white rounded-2xl font-black hover:bg-green-700 transition shadow-lg shadow-green-100"
              >
                Iniciar Sessão
              </button>
              <button 
                onClick={() => setIsOpenModalOpen(false)}
                className="w-full py-3 text-gray-400 font-bold hover:bg-gray-50 rounded-xl transition"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Cash In Hand Tallying */}
      {currentSession && (
        <section className="bg-white p-5 md:p-6 rounded-3xl border-2 border-blue-100 shadow-sm overflow-hidden relative">
          <div className="absolute top-0 right-0 p-4 opacity-5">
            <Banknote size={80} className="text-blue-600" />
          </div>
          
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-6 md:gap-10">
            <div className="flex-1 space-y-2">
              <h3 className="font-bold text-blue-900 text-lg flex items-center gap-2">
                <Banknote size={24} className="text-blue-500" />
                Dinheiro em Caixa (Espécie)
              </h3>
              <p className="text-sm text-gray-500 leading-relaxed group">
                Seu fundo inicial foi <span className="font-bold text-gray-700">{formatCurrency(currentSession.opening_balance)}</span>. 
                Somado às vendas em dinheiro, você deve ter o valor abaixo:
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full lg:w-auto">
              <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-50">
                <div className="text-[10px] font-black uppercase text-blue-400 mb-1 tracking-widest">Saldo Esperado</div>
                <div className="text-2xl font-black text-blue-900 font-mono">{formatCurrency(expectedCashOnHand)}</div>
              </div>
              
              <div className="space-y-1.5">
                <div className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Valor Físico (Contado)</div>
                <div className="relative group">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">R$</span>
                  <input 
                    type="number" 
                    placeholder="Contar dinheiro..."
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                    className="w-full lg:w-48 pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all outline-none font-bold text-lg"
                  />
                </div>
              </div>
            </div>

            {actualCash && (
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={cn(
                  "px-6 py-5 rounded-3xl font-bold flex flex-col items-center justify-center min-w-[140px] shadow-sm border",
                  cashDifference === 0 ? "bg-green-50 border-green-100 text-green-700" : 
                  cashDifference > 0 ? "bg-indigo-50 border-indigo-100 text-indigo-700" : "bg-red-50 border-red-100 text-red-700"
                )}
              >
                <div className="text-[10px] uppercase tracking-tighter opacity-70 mb-1">Diferença Final</div>
                <div className="text-xl font-black font-mono">
                  {cashDifference > 0 ? '+' : ''}{formatCurrency(cashDifference)}
                </div>
                <div className="text-[10px] font-normal mt-1 italic">
                  {cashDifference === 0 ? "Caixa Perfeito" : cashDifference > 0 ? "Sobra de Caixa" : "Quebra de Caixa"}
                </div>
              </motion.div>
            )}
          </div>
        </section>
      )}

      {/* Gestão Pro AI: Auditor & Conselheiro */}
      <section className="bg-gradient-to-br from-zinc-900 to-black p-6 md:p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden border border-zinc-800">
        <div className="absolute top-0 right-0 p-6 opacity-10">
          <Sparkles size={120} className="text-blue-400" />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b border-zinc-800 pb-6 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-blue-400 font-black text-xs uppercase tracking-widest">
              <Sparkles size={16} />
              Gestão Pro AI
            </div>
            <h3 className="text-2xl font-black italic uppercase tracking-tighter">Auditor & Conselheiro</h3>
            <p className="text-xs text-zinc-400">Contrate uma auditoria imediata baseada no estoque em catálogo e faturamento para aumentar sua receita hoje.</p>
          </div>

          {!aiReport && !isAiLoading && (
            <button
              onClick={handleGenerateReport}
              className="flex items-center justify-center gap-2.5 bg-blue-600 text-white hover:bg-blue-500 font-extrabold uppercase italic tracking-wider text-xs px-6 py-4 rounded-xl transition duration-300 shadow-lg shadow-blue-900/40 cursor-pointer"
            >
              Iniciar Auditoria com IA
              <ArrowRight size={14} />
            </button>
          )}

          {aiReport && (
            <button
              onClick={handleGenerateReport}
              className="flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs px-4 py-3 rounded-lg transition duration-200 cursor-pointer"
            >
              Refazer Auditoria
            </button>
          )}
        </div>

        {/* Loading State */}
        {isAiLoading && (
          <div className="py-12 flex flex-col items-center text-center space-y-6 relative z-10">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-zinc-850 border-t-blue-500 rounded-full animate-spin"></div>
              <Sparkles className="absolute inset-0 m-auto text-blue-400 animate-pulse" size={20} />
            </div>
            <div className="space-y-2 max-w-md">
              <p className="text-sm font-black text-zinc-300 uppercase tracking-widest animate-pulse h-6">
                {loadingSteps[loadingStep]}
              </p>
              <p className="text-xs text-zinc-500">Isto pode levar de 5 a 10 segundos enquanto o Gemini processa os faturamentos...</p>
            </div>
          </div>
        )}

        {/* Error State */}
        {aiError && (
          <div className="p-5 bg-red-950/40 border border-red-800 rounded-2xl text-red-200 text-sm flex flex-col gap-3 relative z-10">
            <div className="font-extrabold uppercase tracking-wide flex items-center gap-2">
              <AlertCircle size={16} /> Falha na Auditoria
            </div>
            <p className="text-xs text-red-300/90">{aiError}</p>
            <button
              onClick={handleGenerateReport}
              className="mt-2 text-xs font-bold text-white bg-red-800 hover:bg-red-700 w-fit px-4 py-2 rounded-lg transition cursor-pointer"
            >
              Tentar Novamente
            </button>
          </div>
        )}

        {/* AI report Available */}
        {aiReport && (
          <div className="space-y-6 relative z-10 font-sans">
            {/* Tabs Selector */}
            <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-4">
              <button
                type="button"
                onClick={() => setActiveAiTab('summary')}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer",
                  activeAiTab === 'summary' ? "bg-blue-600 text-white" : "bg-zinc-950 text-zinc-400 hover:bg-zinc-900"
                )}
              >
                Visão Geral & Checklists
              </button>
              <button
                type="button"
                onClick={() => setActiveAiTab('pricing')}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer",
                  activeAiTab === 'pricing' ? "bg-blue-600 text-white" : "bg-zinc-950 text-zinc-400 hover:bg-zinc-900"
                )}
              >
                Precificação Inteligente
              </button>
              <button
                type="button"
                onClick={() => setActiveAiTab('promotions')}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer",
                  activeAiTab === 'promotions' ? "bg-blue-600 text-white" : "bg-zinc-950 text-zinc-400 hover:bg-zinc-900"
                )}
              >
                Combos & Promoções
              </button>
            </div>

            {/* Tab: Summary */}
            {activeAiTab === 'summary' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-12 space-y-4 bg-zinc-950/80 p-6 rounded-2xl border border-zinc-800/60">
                  <h4 className="font-extrabold text-sm uppercase tracking-wider text-blue-400 flex items-center gap-1.5 font-sans">
                    <CheckCircle2 size={16} /> Resumo Executivo do Auditor
                  </h4>
                  <p className="text-sm text-zinc-300 leading-relaxed font-normal">{aiReport.executiveSummary}</p>
                </div>

                {/* Left: Warnings / Alerts */}
                <div className="lg:col-span-6 space-y-4">
                  <h4 className="font-extrabold text-xs uppercase tracking-widest text-zinc-500 mb-2 font-sans">Pontos Críticos / Observações Físicas</h4>
                  {aiReport.alerts && aiReport.alerts.length > 0 ? (
                    <div className="space-y-2.5">
                      {aiReport.alerts.map((alert: string, idx: number) => (
                        <div key={idx} className="bg-amber-950/20 border border-amber-900/50 p-4 rounded-xl flex items-start gap-3">
                          <AlertCircle className="text-amber-500 mt-0.5 flex-shrink-0" size={16} />
                          <p className="text-xs text-amber-200 font-medium leading-relaxed">{alert}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-zinc-500 text-xs italic">Nenhum perigo iminente detectado no estoque.</p>
                  )}
                </div>

                {/* Right: To-Do Checklist */}
                <div className="lg:col-span-6 space-y-4">
                  <h4 className="font-extrabold text-xs uppercase tracking-widest text-zinc-500 mb-2 font-sans">Ações Recomendadas (Checklist de Loja)</h4>
                  {aiReport.actionSteps && aiReport.actionSteps.length > 0 ? (
                    <div className="space-y-2">
                      {aiReport.actionSteps.map((step: string, idx: number) => (
                        <div key={idx} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/40 flex items-start gap-3 group hover:border-zinc-700 transition">
                          <input type="checkbox" className="mt-0.5 rounded accent-blue-500 h-4 w-4 bg-zinc-900 border-zinc-750" />
                          <p className="text-xs text-zinc-300 font-semibold leading-relaxed group-hover:text-white transition">{step}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-zinc-500 text-xs italic">Nenhum passo pendente na agenda.</p>
                  )}
                </div>
              </div>
            )}

            {/* Tab: Pricing */}
            {activeAiTab === 'pricing' && (
              <div className="space-y-6">
                <div className="bg-zinc-950/80 p-6 rounded-2xl border border-zinc-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-sm uppercase tracking-wider text-blue-400 flex items-center gap-1.5 font-sans">
                      <PiggyBank size={16} /> Elasticidade & Precificação Dinâmica
                    </h4>
                    <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl font-sans">
                      Recomendações automatizadas baseadas nas relações de custo inicial e tendências de venda da cafeteria/livraria.
                    </p>
                  </div>
                  <div className="text-xs bg-zinc-900 border border-zinc-800 text-zinc-400 px-4 py-2.5 rounded-xl font-bold font-mono">
                    {aiReport.salesProjections || "Previsão estável de margens de venda."}
                  </div>
                </div>

                <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-zinc-900 text-zinc-500 text-[10px] uppercase font-black tracking-widest border-b border-zinc-800">
                          <th className="px-6 py-4">Nome do Produto</th>
                          <th className="px-6 py-4">Preço Atual</th>
                          <th className="px-6 py-4">Preço Sugerido</th>
                          <th className="px-6 py-4">Ajuste Margem</th>
                          <th className="px-6 py-4">Orientação Estratégica</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900 text-xs font-semibold text-zinc-300">
                        {aiReport.pricingSuggestions?.map((item: any, idx: number) => {
                          const diff = item.suggestedPrice - item.currentPrice;
                          return (
                            <tr key={idx} className="hover:bg-zinc-900/30 transition">
                              <td className="px-6 py-4 text-zinc-100 font-bold">{item.productName}</td>
                              <td className="px-6 py-4 font-mono">{formatCurrency(item.currentPrice)}</td>
                              <td className="px-6 py-4 font-black text-emerald-400 font-mono">{formatCurrency(item.suggestedPrice)}</td>
                              <td className="px-6 py-4">
                                <span className={cn(
                                  "text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-tight font-mono",
                                  diff >= 0 ? "bg-emerald-950 text-emerald-400 border border-emerald-900" : "bg-zinc-900 text-zinc-400 border border-zinc-850"
                                )}>
                                  {diff >= 0 ? '+' : ''}{formatCurrency(diff)}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-zinc-400 text-xs italic font-normal">{item.reason}</td>
                            </tr>
                          );
                        })}
                        {(!aiReport.pricingSuggestions || aiReport.pricingSuggestions.length === 0) && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-zinc-500 italic">Preço atual de todos os itens em dia com o mercado de suprimentos.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Promotions */}
            {activeAiTab === 'promotions' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {aiReport.promotionalIdeas?.map((item: any, idx: number) => (
                  <div key={idx} className="bg-zinc-950/85 rounded-2xl p-6 border border-zinc-800 flex flex-col justify-between h-full hover:border-zinc-700 transition duration-350">
                    <div className="space-y-3">
                      <div className="bg-zinc-900 text-blue-400 p-2.5 rounded-xl w-fit">
                        <Lightbulb size={20} />
                      </div>
                      <h5 className="font-extrabold text-sm text-zinc-100 uppercase tracking-tight">{item.title}</h5>
                      <p className="text-xs text-zinc-400 leading-relaxed font-normal">{item.description}</p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-zinc-900 text-[10px] font-bold text-zinc-500 uppercase tracking-widest leading-none">
                      Resultado Esperado: <span className="text-emerald-400 block mt-1.5 font-bold uppercase tracking-tight normal-case text-xs">{item.expectedBenefit}</span>
                    </div>
                  </div>
                ))}
                {(!aiReport.promotionalIdeas || aiReport.promotionalIdeas.length === 0) && (
                  <div className="col-span-full py-8 text-center text-zinc-500 italic">Reabasteça o estoque para gerar novas promoções inteligentes cruzando categorias.</div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Chart */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-blue-500" />
            Métodos de Pagamento (%)
          </h3>
          <div className="h-64">
            {paymentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {paymentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 italic text-sm text-center px-8">
                Nenhuma venda nesta sessão para gerar o gráfico de pagamentos.
              </div>
            )}
          </div>
        </div>

        {/* Categories Analysis Chart */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
            <ShoppingBag size={20} className="text-indigo-500" />
            Vendas por Categoria (R$)
          </h3>
          <div className="h-64">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" width={80} fontSize={10} fontStyle="bold" />
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="value" fill="#3b82f6" radius={[0, 10, 10, 0]}>
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 italic text-sm text-center px-8">
                Aguardando primeiras vendas para analisar categorias.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Volume Analysis */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Plus size={20} className="text-green-500" />
          Produtos Mais Vendidos (Qtd)
        </h3>
        {topProductsData.length > 0 ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProductsData}>
                <XAxis dataKey="name" fontSize={10} />
                <YAxis />
                <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="qty" fill="#10b981" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-center py-12 text-gray-400 italic">Sem vendas registradas para gerar o ranking.</p>
        )}
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        <StatCard 
          icon={<TrendingUp className="text-blue-600" />} 
          label="Vendas da Sessão" 
          value={formatCurrency(totalSales)}
          subValue={`${sessionSales.length} pedidos hoje`}
        />
        <StatCard 
          icon={<ShoppingBag className="text-indigo-600" />} 
          label="Produtos Ativos" 
          value={products.length}
          subValue="Itens no catálogo"
        />
        <StatCard 
          icon={<CreditCard className="text-purple-600" />} 
          label="Ticket Médio" 
          value={formatCurrency(sessionSales.length > 0 ? totalSales / sessionSales.length : 0)}
          subValue="Média por venda"
        />
        <StatCard 
          icon={<AlertCircle className="text-amber-600" />} 
          label="Estoque Baixo" 
          value={lowStockProducts.length}
          subValue="Itens críticos"
          alert={lowStockProducts.length > 0}
        />
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, subValue, alert }: { icon: React.ReactNode, label: string, value: string | number, subValue: string, alert?: boolean }) {
  return (
    <div className={cn(
      "bg-white p-6 rounded-3xl shadow-sm border transition-all",
      alert ? "border-amber-200 bg-amber-50/30" : "border-gray-100"
    )}>
      <div className="flex items-center gap-4 mb-3">
        <div className="p-3 bg-gray-50 rounded-2xl">{icon}</div>
        <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{label}</div>
      </div>
      <div className="text-2xl font-black text-gray-900 mb-1 leading-none">{value}</div>
      <div className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">{subValue}</div>
    </div>
  );
}
