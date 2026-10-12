import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Shield, LogOut, Key, User, Building, Users, Copy, Check, Info, Plus, X } from 'lucide-react';
import { useAppStore } from '../store';
import { supabase } from '../lib/supabase';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import { ThemeToggle } from '../kit';
import { getGoogleData } from '../googleProfile';

interface SettingsProps {
  initialTab?: 'profile' | 'branch' | 'team' | 'branches';
}

export function Settings({ initialTab = 'profile' }: SettingsProps) {
  const { profile, userEmail } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [branch, setBranch] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'profile' | 'branch' | 'team' | 'branches'>(initialTab);
  const { members, branches, fetchMembers, fetchBranches, updateMemberRole, deleteMember, createBranch, setProfile } = useAppStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [googleName, setGoogleName] = useState('');
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const g = getGoogleData(data?.user);
      setGoogleName(g.hasGoogle ? g.name : '');
    });
  }, []);
  const useGoogleName = async () => {
    if (!supabase || !profile || !googleName) return;
    const { error } = await supabase.from('profiles').update({ full_name: googleName }).eq('id', profile.id);
    if (error) { setMessage({ type: 'error', text: 'Erro ao atualizar o nome: ' + error.message }); return; }
    setProfile({ ...profile, full_name: googleName });
    setMessage({ type: 'success', text: 'Nome atualizado com o da sua conta Google.' });
  };
  const [newBranchData, setNewBranchData] = useState({ name: '' });

  useEffect(() => {
    setActiveSettingsTab(initialTab);
  }, [initialTab]);

  const isAdmin = (profile?.role === 'admin' || profile?.role === 'gerente' || userEmail === 'barbosma3@gmail.com' || userEmail === 'barbosma1@gmail.com');

  useEffect(() => {
    if (profile?.branch_id && supabase) {
      console.log('Loading branch info for:', profile.branch_id);
      supabase
        .from('branches')
        .select('*')
        .eq('id', profile.branch_id)
        .single()
        .then(({ data, error }) => {
          if (error) console.error('Error loading branch:', error);
          if (data) setBranch(data);
        });
      
      if (isAdmin) {
        fetchMembers();
        fetchBranches();
      }
    }
  }, [profile?.branch_id, profile?.role, fetchMembers, isAdmin]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchData.name) return;

    setLoading(true);
    try {
      await createBranch(newBranchData.name);
      setMessage({ type: 'success', text: 'Unidade criada com sucesso!' });
      setShowCreateModal(false);
      setNewBranchData({ name: '' });
    } catch (error: any) {
      let errorMsg = error.message;
      const isRecursion = errorMsg === 'RLS_RECURSION_ERROR' || errorMsg.includes('infinite recursion');
      
      if (isRecursion) {
        errorMsg = '🚨 ALERTA DE SEGURANÇA: Loop RLS detectado no Banco de Dados.';
      }
      
      setMessage({ 
        type: 'error', 
        text: errorMsg 
      });

      if (isRecursion) {
        console.group('🛠️ SCRIPT DE REPARAÇÃO SUPABASE');
        console.log('Execute este script no "SQL Editor" do seu painel Supabase:');
        console.log(`
-- 1. LIMPEZA TOTAL DE POLÍTICAS PROBLEMÁTICAS
DROP POLICY IF EXISTS "Admins can update profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can do everything" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;
DROP POLICY IF EXISTS "Profiles - Autoview" ON profiles;
DROP POLICY IF EXISTS "Profiles - Admin Manage" ON profiles;

-- 2. FUNÇÃO DE SEGURANÇA À PROVA DE RECURSÃO (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND (role = 'admin' OR role = 'gerente')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. RECRIAR POLÍTICAS DE PERFIL
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_admin_all" ON profiles FOR ALL USING (public.check_is_admin());

-- 4. POLÍTICAS DE FILIAIS (BRANCHES)
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Branches - View" ON branches;
DROP POLICY IF EXISTS "Branches - Admin Manage" ON branches;
CREATE POLICY "branches_select_all" ON branches FOR SELECT USING (true);
CREATE POLICY "branches_admin_all" ON branches FOR ALL USING (public.check_is_admin());

-- 5. GARANTIR ADMIN MESTRE (E-MAIL DO USUÁRIO)
UPDATE profiles SET role = 'admin' WHERE id IN (
  SELECT id FROM auth.users WHERE email = 'barbosma3@gmail.com'
);
        `);
        console.groupEnd();
      }
    } finally {
      setLoading(false);
    }
  };

  const switchBranch = async (branchId: string) => {
    if (!profile || !supabase) return;
    setLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ branch_id: branchId })
      .eq('id', profile.id);
    
    if (!error) {
      setProfile({ ...profile, branch_id: branchId });
      setMessage({ type: 'success', text: 'Unidade alterada com sucesso! Recarregando dados...' });
      setTimeout(() => window.location.reload(), 1500);
    } else {
      setMessage({ type: 'error', text: 'Erro ao trocar unidade: ' + error.message });
    }
    setLoading(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ type: 'success', text: 'Senha atualizada com sucesso!' });
      setNewPassword('');
    }
    setLoading(false);
  };

  const copyCode = () => {
    if (branch?.join_code) {
      navigator.clipboard.writeText(branch.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const generateJoinCode = async () => {
    console.log('generateJoinCode called', { branchId: profile?.branch_id });
    if (!profile?.branch_id || !supabase) {
      setMessage({ type: 'error', text: 'Você não está vinculado a nenhuma filial.' });
      return;
    }
    
    setLoading(true);
    // Generate a simple 6-character code
    const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    const { error } = await supabase
      .from('branches')
      .update({ join_code: newCode })
      .eq('id', profile.branch_id);
    
    if (!error) {
      setBranch((prev: any) => prev ? { ...prev, join_code: newCode } : null);
      setMessage({ type: 'success', text: 'Código de convite gerado com sucesso!' });
    } else {
      console.error('Error generating join code:', error);
      setMessage({ 
        type: 'error', 
        text: `Erro ao gerar código: ${error.message}. Verifique se a coluna 'join_code' existe no banco.` 
      });
    }
    setLoading(false);
  };

  return (
    <div className="max-w-4xl space-y-8 pb-20">
      <header>
        <h2 className="text-3xl font-black text-black tracking-tight">Configurações</h2>
        <p className="text-gray-500">Gerencie sua conta e as preferências da filial.</p>
      </header>

      {message && (
        <div className={cn(
          "p-4 rounded-2xl text-sm font-bold border animate-in slide-in-from-top-2 flex flex-col gap-3",
          message.type === 'success' ? "bg-green-50 border-green-100 text-green-700" : "bg-red-50 border-red-100 text-red-700"
        )}>
          <div className="flex items-center justify-between">
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} className="p-1 hover:bg-black/5 rounded-lg">
              <X size={16} />
            </button>
          </div>
          
          {(message.text.includes('Loop') || message.text.includes('Recursion') || message.text.includes('ALERTA')) && (
            <div className="bg-white/50 p-4 rounded-xl space-y-3">
              <p className="text-[10px] uppercase tracking-widest opacity-70">Ação Necessária (Correção)</p>
              <p className="text-xs font-normal">Este erro ocorre nas Políticas de Segurança (RLS) do Supabase. Para corrigir agora:</p>
              <ol className="text-xs space-y-1 list-decimal list-inside opacity-80">
                <li>Clique no botão abaixo para copiar o script</li>
                <li>Vá ao seu painel <b>Supabase</b></li>
                <li>Clique em <b>SQL Editor</b> → <b>New Query</b></li>
                <li>Cole o script e clique em <b>Run</b></li>
              </ol>
              <button 
                onClick={() => {
                  const sql = `-- 🛠️ SCRIPT DE REPARAÇÃO DEFINITIVA (CHAVE MESTRA)\n-- 1. Desativar RLS temporariamente para limpeza\nALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;\nALTER TABLE public.branches DISABLE ROW LEVEL SECURITY;\n\n-- 2. Remover TODAS as políticas antigas automaticamente\nDO $$ \nDECLARE \n    pol record;\nBEGIN\n    FOR pol IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('profiles', 'branches')) \n    LOOP\n        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.policyname, pol.tablename);\n    END LOOP;\nEND $$;\n\n-- 3. Criar Políticas CHAVE MESTRA (Não Recursivas)\nCREATE POLICY "master_admin_profiles" ON public.profiles FOR ALL USING ( (auth.jwt() ->> 'email') = 'barbosma3@gmail.com' );\nCREATE POLICY "master_admin_branches" ON public.branches FOR ALL USING ( (auth.jwt() ->> 'email') = 'barbosma3@gmail.com' );\n\n-- 4. Reativar Segurança\nALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;\nALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;\n\n-- 5. Garantir seu cadastro como ADMIN\nINSERT INTO public.profiles (id, full_name, role)\nSELECT id, 'Admin Mestre', 'admin' FROM auth.users WHERE email = 'barbosma3@gmail.com'\nON CONFLICT (id) DO UPDATE SET role = 'admin';`;
                  navigator.clipboard.writeText(sql);
                  alert('Script SQL de correção copiado! Cole no SQL Editor do Supabase e clique em RUN.');
                }}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-black hover:bg-red-700 transition-all shadow-lg active:scale-95 w-full justify-center mt-2"
              >
                <Copy size={14} /> COPIAR SCRIPT DE CORREÇÃO
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <aside className="space-y-1">
          <nav className="flex flex-col gap-1">
            <button 
              onClick={() => setActiveSettingsTab('profile')}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all text-left",
                activeSettingsTab === 'profile' ? "bg-black text-white shadow-xl" : "text-gray-500 hover:bg-gray-100"
              )}
            >
              <User size={18} /> Perfil e Segurança
            </button>
            {isAdmin && (
              <>
                <button 
                  onClick={() => setActiveSettingsTab('branch')}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all text-left",
                    activeSettingsTab === 'branch' ? "bg-black text-white shadow-xl" : "text-gray-500 hover:bg-gray-100"
                  )}
                >
                  <Building size={18} /> Gestão da Filial
                </button>
                <button 
                  onClick={() => setActiveSettingsTab('team')}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all text-left",
                    activeSettingsTab === 'team' ? "bg-black text-white shadow-xl" : "text-gray-500 hover:bg-gray-100"
                  )}
                >
                  <Users size={18} /> Gerenciar Equipe
                </button>
                <button 
                  onClick={() => setActiveSettingsTab('branches')}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all text-left",
                    activeSettingsTab === 'branches' ? "bg-black text-white shadow-xl" : "text-gray-500 hover:bg-gray-100"
                  )}
                >
                  <Building size={18} /> Todas as Filiais
                </button>
              </>
            )}
          </nav>

          <div className="pt-8 mt-8 border-t border-gray-100">
            <button 
              onClick={() => supabase?.auth.signOut()}
              className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-red-50 rounded-2xl font-black text-sm transition-all text-left"
            >
              <LogOut size={18} /> Sair da Conta
            </button>
          </div>
        </aside>

        <main className="md:col-span-2 space-y-8">
          {/* Perfil Section */}
          {activeSettingsTab === 'profile' && (
            <section className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400">
                  <User size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900">{profile?.full_name}</h3>
                  <p className="text-xs text-gray-500 uppercase font-black tracking-widest">{profile?.role}</p>
                </div>
              </div>
              {googleName && (
                <button type="button" onClick={useGoogleName} className="sh-btn sh-btn-secondary w-full">
                  Usar nome da minha conta Google
                </button>
              )}

              <div className="pt-6 border-t border-gray-50 space-y-3">
                <div className="space-y-1">
                  <h4 className="font-black text-[10px] uppercase tracking-widest text-gray-400">Aparência</h4>
                  <p className="text-xs text-gray-500">Noturno liga o modo escuro sozinho das 18h às 6h.</p>
                </div>
                <ThemeToggle />
              </div>

              <form onSubmit={handleUpdatePassword} className="pt-6 border-t border-gray-50 space-y-4">
                <div className="space-y-1">
                  <h4 className="font-black text-[10px] uppercase tracking-widest text-gray-400">Alterar Senha</h4>
                  <p className="text-xs text-gray-500">Mantenha sua conta segura trocando sua senha periodicamente.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="relative flex-1">
                    <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input 
                      type="password"
                      placeholder="Nova senha de acesso"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-black outline-none font-medium transition-all"
                    />
                  </div>
                  <button 
                    disabled={loading || !newPassword}
                    className="px-6 py-3 bg-black text-white rounded-2xl font-black text-sm hover:bg-zinc-800 transition disabled:opacity-50"
                  >
                    {loading ? 'Salvando...' : 'Atualizar'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Branch Section */}
          {activeSettingsTab === 'branch' && isAdmin && (
            <div className="space-y-6">
              <section className="bg-zinc-900 p-8 rounded-[2rem] text-white space-y-6 shadow-2xl overflow-hidden relative">
                <div className="absolute top-0 right-0 p-6 opacity-10">
                  <Building size={120} />
                </div>
                
                <div className="relative z-10">
                  <h3 className="text-2xl font-black italic uppercase tracking-tighter">Minha Unidade</h3>
                  <p className="text-zinc-500 font-bold">Gerencie os dados e acesso desta filial.</p>
                </div>

                <div className="relative z-10 bg-zinc-800 p-6 rounded-3xl border border-zinc-700">
                  <div className="flex flex-col gap-1 mb-6">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Nome da Filial</label>
                    <span className="text-xl font-bold">{branch?.name || 'Carregando...'}</span>
                  </div>

                  <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-widest mb-4">Código de Convite</label>
                  <div className="flex items-center justify-between gap-4">
                    {branch?.join_code ? (
                      <>
                        <span className="text-3xl font-black tracking-[0.3em] font-mono">{branch.join_code}</span>
                        <button 
                          onClick={copyCode}
                          className="p-3 bg-white text-black rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg"
                        >
                          {copied ? <Check size={20} /> : <Copy size={20} />}
                        </button>
                      </>
                    ) : (
                      <button 
                        onClick={generateJoinCode}
                        className="w-full py-4 bg-zinc-700 text-white rounded-2xl font-black text-sm hover:bg-zinc-600 transition"
                      >
                        GERAR PRIMEIRO CÓDIGO
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-4 leading-relaxed font-bold">
                    Compartilhe este código com novos usuários para que eles se vinculem automaticamente a esta unidade.
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-3 text-xs text-zinc-400 font-bold bg-zinc-800/50 p-4 rounded-2xl">
                  <Info size={16} />
                  <span>Novos usuários registrados com este código entrarão como 'vendedor'.</span>
                </div>
              </section>
            </div>
          )}

          {/* Create Branch Modal (Moved to root level of tabs container) */}
          {showCreateModal && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
              >
                <div className="p-8 bg-zinc-900 text-white flex justify-between items-center">
                  <div>
                    <h2 className="text-2xl font-black uppercase italic tracking-tighter">Nova Filial</h2>
                    <p className="text-zinc-500 text-sm font-bold">Crie uma nova unidade de negócio</p>
                  </div>
                  <button onClick={() => setShowCreateModal(false)} className="p-2 hover:bg-zinc-800 rounded-xl">
                    <X size={24} />
                  </button>
                </div>
                
                <form onSubmit={handleCreateBranch} className="p-8 space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-400 tracking-widest px-1">Nome da Unidade</label>
                    <input
                      autoFocus
                      type="text"
                      required
                      value={newBranchData.name}
                      onChange={(e) => setNewBranchData({ ...newBranchData, name: e.target.value })}
                      placeholder="Ex: Filial Sul, Unidade Centro..."
                      className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl font-bold focus:ring-2 focus:ring-black outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 bg-black text-white rounded-2xl font-black uppercase italic tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl disabled:opacity-50"
                  >
                    {loading ? 'CRIANDO...' : 'CONFIRMAR CRIAção'}
                  </button>
                </form>
              </motion.div>
            </div>
          )}

          {/* Branches List Section */}
          {activeSettingsTab === 'branches' && isAdmin && (
            <section className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-black text-gray-900">Todas as Filiais</h3>
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-xl text-xs font-bold hover:scale-105 transition-all"
                >
                  <Plus size={14} /> Nova Filial
                </button>
              </div>

              <div className="grid gap-4">
                {branches.length === 0 && (
                  <div className="text-center py-10 text-gray-400">
                    Nenhuma filial encontrada.
                  </div>
                )}
                {branches.map(b => (
                  <div key={b.id} className="flex items-center justify-between p-5 bg-gray-50 rounded-2xl border border-transparent hover:border-gray-200 transition-all group">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center font-black text-gray-300 border border-gray-100">
                        <Building size={20} />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">{b.name}</h4>
                        <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mt-0.5">Código: {b.join_code}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {profile?.branch_id === b.id ? (
                        <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-[10px] font-black uppercase tracking-widest">
                          Atual
                        </span>
                      ) : (
                        <button 
                          onClick={() => switchBranch(b.id)}
                          disabled={loading}
                          className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold hover:bg-black hover:text-white transition-all disabled:opacity-50"
                        >
                          Entrar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Team Section */}
          {activeSettingsTab === 'team' && isAdmin && (
            <section className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-black text-gray-900">Equipe da Filial</h3>
                <div className="px-3 py-1 bg-gray-100 rounded-full text-[10px] font-black uppercase tracking-widest text-gray-500">
                  {members.length} membros
                </div>
              </div>

              <div className="space-y-4">
                {members.map(member => (
                  <div key={member.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl group transition-all hover:bg-gray-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center font-black text-gray-400 border border-gray-100">
                        {member.full_name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-gray-900">{member.full_name} {member.id === profile?.id && '(Você)'}</h4>
                        <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest leading-none mt-1">{member.role}</p>
                      </div>
                    </div>

                    {member.id !== profile?.id && (
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <select 
                          value={member.role}
                          onChange={(e) => updateMemberRole(member.id, e.target.value as any)}
                          className="bg-white border-none rounded-lg text-xs font-bold py-1.5 px-3 focus:ring-2 focus:ring-black outline-none"
                        >
                          <option value="vendedor">Vendedor</option>
                          <option value="gerente">Gerente</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button 
                          onClick={() => {
                            if(confirm(`Remover ${member.full_name} da filial?`)) deleteMember(member.id);
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <LogOut size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
