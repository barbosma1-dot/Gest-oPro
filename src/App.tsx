import React, { useState, useEffect } from 'react';
import { LayoutDashboard, ShoppingCart, Package, History, Settings, Menu, X, Plus, LogOut, Lock, Unlock, Building, Users, AlertTriangle, Copy } from 'lucide-react';
import { cn } from './lib/utils';
import { Dashboard } from './components/Dashboard';
import { POS } from './components/POS';
import { Inventory } from './components/Inventory';
import { History as SalesHistory } from './components/History';
import { Settings as SettingsPage } from './components/Settings';
import { useAppStore } from './store';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './lib/supabase';
import { Auth } from './Auth';

type Tab = 'dashboard' | 'pos' | 'inventory' | 'history' | 'settings' | 'team' | 'branch';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const { currentSession, openSession, initialize, profile, userEmail, error, setError } = useAppStore();
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [initialBalance, setInitialBalance] = useState('0');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleSSOAndLoad = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }

      // 1. Get tokens from Hash or Query String
      let accessToken: string | null = null;
      let refreshToken: string | null = null;

      if (window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        accessToken = hashParams.get('access_token');
        refreshToken = hashParams.get('refresh_token');
      }

      if (!accessToken || !refreshToken) {
        const queryParams = new URLSearchParams(window.location.search);
        accessToken = queryParams.get('access_token');
        refreshToken = queryParams.get('refresh_token');
      }

      if (accessToken && refreshToken) {
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });

          if (error) {
            console.error("Erro no SSO Supabase setSession:", error);
          } else if (data.session) {
            setUser(data.session.user);
            initialize();
          }
        } catch (err) {
          console.error("Falha ao processar SSO:", err);
        } finally {
          // Clear parameters from the URL
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('access_token');
            url.searchParams.delete('refresh_token');
            
            if (url.hash) {
              const hashParams = new URLSearchParams(url.hash.substring(1));
              hashParams.delete('access_token');
              hashParams.delete('refresh_token');
              const newHash = hashParams.toString();
              url.hash = newHash ? `#${newHash}` : '';
            }
            window.history.replaceState({}, document.title, url.toString());
          } catch (e) {
            console.error("Erro ao limpar URL:", e);
          }
        }
      }

      // Check final/current session state
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      if (session?.user) {
        initialize();
      }
      setLoading(false);
    };

    handleSSOAndLoad();

    // Listen for changes
    if (supabase) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          initialize();
        } else {
          useAppStore.getState().reset();
        }
        setLoading(false);
      });

      return () => subscription.unsubscribe();
    }
  }, [initialize]);

  const navItems = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'pos', label: 'Vendas (PDV)', icon: ShoppingCart },
    { id: 'inventory', label: 'Estoque', icon: Package },
    { id: 'history', label: 'Relatórios', icon: History },
  ];

  const adminItems = [
    { id: 'team', label: 'Equipe', icon: Users },
    { id: 'branch', label: 'Filial', icon: Building },
  ];

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    await openSession(parseFloat(initialBalance));
    setShowOpenModal(false);
    setActiveTab('pos');
  };

  const handleLogout = async () => {
    await supabase!.auth.signOut();
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-black">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
          <img src="/logo-white.png" alt="Gestão Pro Sh" className="w-32 h-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  const isAdmin = (profile?.role === 'admin' || profile?.role === 'gerente' || userEmail === 'barbosma3@gmail.com' || userEmail === 'barbosma1@gmail.com');

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-50 text-gray-900 overflow-hidden">
      {/* Global Error Overlay for Recursion */}
      {error?.type === 'recursion' && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-4 overflow-y-auto">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl p-8 md:p-12 space-y-8"
          >
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-20 h-20 bg-red-100 rounded-3xl flex items-center justify-center text-red-600 animate-pulse">
                <AlertTriangle size={40} />
              </div>
              <h2 className="text-3xl font-black uppercase italic tracking-tighter">Erro Crítico de Banco</h2>
              <p className="text-gray-500 font-bold max-w-md">
                Detectamos um loop infinito nas políticas de segurança (RLS) do seu Supabase. 
                O sistema está bloqueado para proteger seus dados.
              </p>
            </div>

            <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
              <h3 className="text-sm font-black uppercase tracking-widest text-black">Como resolver agora:</h3>
              <ol className="text-sm space-y-3 list-decimal list-inside text-gray-600 font-medium">
                <li>Abra o seu painel do <b>Supabase</b>.</li>
                <li>Vá no menu lateral em <b>SQL Editor</b>.</li>
                <li>Clique em <b>New Query</b>.</li>
                <li>Clique no botão abaixo para copiar o script de reparo.</li>
                <li>Cole o script no Supabase e clique em <b>RUN</b>.</li>
              </ol>

              <button 
                onClick={() => {
                  const sql = `-- 🛠️ SCRIPT DE REPARAÇÃO DEFINITIVA (CHAVE MESTRA)\n-- 1. Desativar RLS temporariamente para limpeza\nALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;\nALTER TABLE public.branches DISABLE ROW LEVEL SECURITY;\n\n-- 2. Remover TODAS as políticas antigas automaticamente\nDO $$ \nDECLARE \n    pol record;\nBEGIN\n    FOR pol IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'branches')) \n    LOOP\n        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.policyname, pol.tablename);\n    END LOOP;\nEND $$;\n\n-- 3. Criar Política CHAVE MESTRA (Baseada em E-mail - NÃO RECURSIVA)\n-- Substitui a necessidade de consultar a tabela para validar o admin\nCREATE POLICY "master_admin_profiles" ON public.profiles FOR ALL \nUSING ( (auth.jwt() ->> 'email') IN ('barbosma3@gmail.com', 'barbosma1@gmail.com') );\n\nCREATE POLICY "master_admin_branches" ON public.branches FOR ALL \nUSING ( (auth.jwt() ->> 'email') IN ('barbosma3@gmail.com', 'barbosma1@gmail.com') );\n\n-- 4. Políticas básicas para usuários comuns\nCREATE POLICY "profiles_view_self" ON public.profiles FOR SELECT USING (auth.uid() = id);\nCREATE POLICY "branches_view_all" ON public.branches FOR SELECT USING (true);\n\n-- 5. Reativar Segurança\nALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;\nALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;\n\n-- 6. Garantir seu cadastro como ADMIN\nINSERT INTO public.profiles (id, full_name, role)\nSELECT id, 'Admin Mestre', 'admin'\nFROM auth.users \nWHERE email IN ('barbosma3@gmail.com', 'barbosma1@gmail.com')\nON CONFLICT (id) DO UPDATE SET role = 'admin';`;
                  navigator.clipboard.writeText(sql);
                  alert('Script de Reparo Copiado! Agora cole no SQL Editor do Supabase e clique em RUN.');
                }}
                className="w-full flex items-center justify-center gap-3 py-5 bg-red-600 text-white rounded-[1.5rem] font-black uppercase italic tracking-widest hover:bg-red-700 transition-all shadow-xl shadow-red-200"
              >
                <Copy size={20} /> Copiar Script de Reparo
              </button>
            </div>

            <div className="flex justify-center pt-4">
              <button 
                onClick={() => window.location.reload()}
                className="text-xs font-black uppercase tracking-widest text-gray-400 hover:text-black transition-colors"
              >
                Já executei o script, atualizar página
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Sidebar (Desktop) / Bottom Nav (Mobile) */}
      <aside className={cn(
        "bg-white border-t md:border-t-0 md:border-r border-gray-200 transition-all duration-300 flex flex-row md:flex-col z-40",
        "fixed bottom-0 left-0 right-0 md:relative md:bottom-auto",
        isSidebarOpen ? "md:w-64" : "md:w-20"
      )}>
        <div className="hidden md:flex p-6 items-center justify-between">
          {isSidebarOpen ? (
            <h1 className="bg-black rounded-2xl p-3"><img src="/logo-white.png" alt="Gestão Pro Sh" className="h-16 w-auto" /></h1>
          ) : (
            <img src="/mark-black.png" alt="Gestão Pro Sh" className="w-8 h-8" />
          )}
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-gray-100 rounded-lg">
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex flex-1 md:flex-col justify-around md:justify-start px-2 md:px-3 py-2 md:space-y-1 overflow-x-auto md:overflow-x-visible">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as Tab)}
              className={cn(
                "flex flex-col md:flex-row items-center p-2 md:p-3 rounded-xl transition-all flex-1 md:flex-none",
                activeTab === item.id 
                  ? "bg-black text-white font-black shadow-xl" 
                  : "text-gray-500 hover:bg-gray-100"
              )}
            >
              <item.icon size={22} className={cn(isSidebarOpen ? "md:mr-4" : "md:mx-auto")} />
              <span className={cn(
                "text-[10px] md:text-sm mt-1 md:mt-0 font-bold",
                !isSidebarOpen && "md:hidden"
              )}>{item.label}</span>
            </button>
          ))}

          {isAdmin && adminItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={cn(
                "flex flex-col md:flex-row items-center p-2 md:p-3 rounded-xl transition-all flex-1 md:flex-none",
                activeTab === item.id 
                  ? "bg-black text-white font-black shadow-xl" 
                  : "text-gray-500 hover:bg-gray-100"
              )}
            >
              <item.icon size={22} className={cn(isSidebarOpen ? "md:mr-4" : "md:mx-auto")} />
              <span className={cn(
                "text-[10px] md:text-sm mt-1 md:mt-0 font-bold",
                !isSidebarOpen && "md:hidden"
              )}>{item.label}</span>
            </button>
          ))}

          <button
            onClick={() => setActiveTab('settings')}
            className={cn(
              "flex flex-col md:flex-row items-center p-2 md:p-3 rounded-xl transition-all flex-1 md:flex-none",
              activeTab === 'settings' 
                ? "bg-black text-white font-black shadow-xl" 
                : "text-gray-500 hover:bg-gray-100"
            )}
          >
            <Settings size={22} className={cn(isSidebarOpen ? "md:mr-4" : "md:mx-auto")} />
            <span className={cn(
              "text-[10px] md:text-sm mt-1 md:mt-0 font-bold",
              !isSidebarOpen && "md:hidden"
            )}>Ajustes e Unidades</span>
          </button>
        </nav>

        {/* Info Area */}
        <div className="hidden md:block p-4 border-t border-gray-100 italic space-y-2">
          {isAdmin && isSidebarOpen && (
            <div className="mb-4 p-4 bg-zinc-900 rounded-2xl text-white shadow-lg overflow-hidden relative">
              <Building className="absolute -right-2 -bottom-2 opacity-10" size={60} />
              <p className="text-[10px] font-black uppercase text-zinc-500 mb-1">Cód. Filial</p>
              <p className="text-xs font-black tracking-widest truncate">{profile?.branch_id ? 'Ver em Configurações' : 'Sem Filial'}</p>
            </div>
          )}

          {currentSession ? (
            <div className={cn("flex items-center text-sm text-green-600 font-bold px-3 py-2 bg-green-50 rounded-xl", !isSidebarOpen && "justify-center")}>
              <Unlock size={16} className={isSidebarOpen ? "mr-2" : ""} />
              {isSidebarOpen && <span>Caixa Aberto</span>}
            </div>
          ) : (
            <button 
              onClick={() => setShowOpenModal(true)}
              className={cn("w-full flex items-center text-sm text-red-500 hover:text-red-600 font-bold px-3 py-2 bg-red-50 rounded-xl transition-all", !isSidebarOpen && "justify-center")}
            >
              <Lock size={16} className={isSidebarOpen ? "mr-2" : ""} />
              {isSidebarOpen && <span>Abrir Caixa</span>}
            </button>
          )}

          <button 
            onClick={handleLogout}
            className={cn(
              "w-full flex items-center p-2 rounded-xl text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors",
              !isSidebarOpen && "justify-center"
            )}
          >
            <LogOut size={20} className={isSidebarOpen ? "mr-3" : ""} />
            {isSidebarOpen && <span className="font-bold text-sm">Sair</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative p-4 md:p-8 pb-24 md:pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-7xl mx-auto h-full"
          >
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'pos' && <POS />}
            {activeTab === 'inventory' && <Inventory />}
            {activeTab === 'history' && <SalesHistory />}
            {activeTab === 'settings' && <SettingsPage initialTab="profile" />}
            {activeTab === 'team' && <SettingsPage initialTab="team" />}
            {activeTab === 'branch' && <SettingsPage initialTab="branch" />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Modal Abertura de Caixa */}
      {showOpenModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
            <h2 className="text-2xl font-bold mb-6">Abertura de Caixa</h2>
            <form onSubmit={handleOpenSession}>
              <label className="block text-sm font-medium text-gray-700 mb-2">Valor Inicial (Fundo de Caixa)</label>
              <div className="relative mb-6">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-zinc-800 focus:border-transparent outline-none"
                  autoFocus
                />
              </div>
              <div className="flex gap-4">
                <button 
                  type="button" 
                  onClick={() => setShowOpenModal(false)}
                  className="flex-1 py-3 px-4 border border-gray-200 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3 px-4 bg-black text-white rounded-xl font-semibold hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-300"
                >
                  Abrir Agora
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
