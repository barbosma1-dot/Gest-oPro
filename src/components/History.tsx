import React, { useState } from 'react';
import { History as HistoryIcon, Calendar, Download, Search, Info, Banknote, Clock } from 'lucide-react';
import { useAppStore } from '../store';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import * as XLSX from 'xlsx';

export function History() {
  const { sales, sessions, products } = useAppStore();
  const [activeView, setActiveView] = useState<'sales' | 'sessions'>('sales');

  const exportToExcel = () => {
    const workbook = XLSX.utils.book_new();
    
    // Sales Sheet
    const salesData = sales.map(sale => ({
      'Data': formatDate(sale.created_at),
      'ID Venda': sale.id.split('-')[0],
      'Sessão': sale.session_id.split('-')[0],
      'Método Pagamento': sale.payment_method,
      'Total': sale.total_amount,
      'Itens': sale.items.map(i => `${i.product_name} (x${i.quantity})`).join(', ')
    }));
    const salesSheet = XLSX.utils.json_to_sheet(salesData);
    XLSX.utils.book_append_sheet(workbook, salesSheet, 'Vendas');

    // Sessions Sheet
    const sessionsData = sessions.map(session => {
      const sessionSales = sales.filter(s => s.session_id === session.id);
      const totalSales = sessionSales.reduce((acc, s) => acc + s.total_amount, 0);
      return {
        'Abertura': formatDate(session.opened_at),
        'Fechamento': session.closed_at ? formatDate(session.closed_at) : 'Aberta',
        'Fundo Inicial': session.opening_balance,
        'Saldo Final': session.closing_balance || 0,
        'Total Vendas': totalSales,
        'Qtd Pedidos': sessionSales.length
      };
    });
    const sessionsSheet = XLSX.utils.json_to_sheet(sessionsData);
    XLSX.utils.book_append_sheet(workbook, sessionsSheet, 'Sessões');

    // Products Sheet (Inventory)
    const productsData = products.map(p => ({
      'Nome': p.name,
      'Categoria': p.category,
      'Preço Custo': p.cost_price,
      'Preço Venda': p.sale_price,
      'Estoque': p.stock_quantity,
      'Mínimo': p.min_stock_level
    }));
    const productsSheet = XLSX.utils.json_to_sheet(productsData);
    XLSX.utils.book_append_sheet(workbook, productsSheet, 'Estoque');

    XLSX.writeFile(workbook, `Relatorio_Geral_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-8 pb-10">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 tracking-tight text-zinc-900">Histórico</h2>
          <p className="text-gray-500">Acompanhe todas as vendas e fechamentos de caixa.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button 
            onClick={exportToExcel}
            className="flex items-center justify-center gap-2 bg-zinc-100 text-zinc-900 border border-zinc-200 px-6 py-2.5 rounded-xl font-bold hover:bg-zinc-200 transition shadow-sm w-full sm:w-auto"
          >
            <Download size={18} />
            Exportar Excel
          </button>
          
          <div className="flex bg-white p-1 rounded-2xl border border-gray-100 shadow-sm">
            <button 
              onClick={() => setActiveView('sales')}
              className={cn(
                "px-6 py-2 rounded-xl text-sm font-bold transition-all",
                activeView === 'sales' ? "bg-zinc-900 text-white shadow-lg" : "text-gray-500 hover:bg-gray-50"
              )}
            >
              Vendas
            </button>
            <button 
              onClick={() => setActiveView('sessions')}
              className={cn(
                "px-6 py-2 rounded-xl text-sm font-bold transition-all",
                activeView === 'sessions' ? "bg-zinc-900 text-white shadow-lg" : "text-gray-500 hover:bg-gray-50"
              )}
            >
              Fechamentos
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-8">
        {activeView === 'sales' ? (
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <h3 className="font-bold flex items-center gap-2">
                 <HistoryIcon size={18} className="text-zinc-800" />
                 Vendas Realizadas
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[700px]">
                <thead>
                  <tr className="bg-gray-50 text-gray-400 text-[10px] uppercase tracking-widest font-black border-b border-gray-100">
                    <th className="px-6 py-4">Data e Hora</th>
                    <th className="px-6 py-4">Venda</th>
                    <th className="px-6 py-4">Sessão</th>
                    <th className="px-6 py-4">Pagamento</th>
                    <th className="px-6 py-4 text-right">Valor Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sales.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map(sale => (
                    <tr key={sale.id} className="hover:bg-gray-50/50 transition group">
                      <td className="px-6 py-4 text-sm font-medium text-gray-600">
                        {formatDate(sale.created_at)}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-mono text-[10px] text-gray-400">ID: {sale.id.split('-')[0]}</span>
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-500">
                        Ref: {sale.session_id.split('-')[0]}
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "text-[10px] px-2 py-1 rounded-lg font-black uppercase tracking-tighter",
                          sale.payment_method === 'dinheiro' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" :
                          sale.payment_method === 'cartao' ? "bg-zinc-100 text-zinc-900 border border-zinc-200" : "bg-zinc-100 text-zinc-900 border border-zinc-200"
                        )}>
                          {sale.payment_method}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-black text-gray-900 text-right">
                        {formatCurrency(sale.total_amount)}
                      </td>
                    </tr>
                  ))}
                  {sales.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-gray-300 font-medium italic">
                        Nenhuma venda registrada até o momento.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <h3 className="font-bold flex items-center gap-2 text-zinc-900">
                 <Clock size={18} />
                 Sessões Encerradas
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[800px]">
                <thead>
                  <tr className="bg-gray-50 text-gray-400 text-[10px] uppercase tracking-widest font-black border-b border-gray-100">
                    <th className="px-6 py-4">Abertura</th>
                    <th className="px-6 py-4">Fechamento</th>
                    <th className="px-6 py-4">Fundo Inicial</th>
                    <th className="px-6 py-4">Saldo Final</th>
                    <th className="px-6 py-4 text-right">Vendas na Sessão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sessions.sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime()).map(session => {
                    const sessionSales = sales.filter(s => s.session_id === session.id);
                    const totalSales = sessionSales.reduce((acc, s) => acc + s.total_amount, 0);
                    
                    return (
                      <tr key={session.id} className="hover:bg-gray-50/50 transition">
                        <td className="px-6 py-4 text-sm font-medium text-gray-600">
                          {formatDate(session.opened_at)}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {session.closed_at ? formatDate(session.closed_at) : '---'}
                        </td>
                        <td className="px-6 py-4 font-bold text-gray-700">
                          {formatCurrency(session.opening_balance)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-black text-zinc-900">
                            {session.closing_balance ? formatCurrency(session.closing_balance) : '---'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="font-black text-gray-900">{formatCurrency(totalSales)}</div>
                          <div className="text-[10px] text-gray-400 font-bold">{sessionSales.length} pedidos</div>
                        </td>
                      </tr>
                    );
                  })}
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-gray-300 font-medium italic">
                        Sem sessões encerradas no histórico.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="bg-zinc-100 border border-zinc-200 rounded-2xl p-6 flex gap-4">
          <Info className="text-zinc-800 flex-shrink-0" />
          <div className="text-xs text-zinc-800 leading-relaxed font-medium">
            Todos os dados apresentados estão sincronizados com sua filial no Gestão Pro Sh Cloud. 
          </div>
        </div>
      </div>
    </div>
  );
}
