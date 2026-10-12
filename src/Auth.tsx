import React, { useState } from 'react';
import { supabase } from './lib/supabase';
import { LogIn, UserPlus, Building2, Store, Mail, Lock, User, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { GoogleLogin } from './kit';

export function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'create' | 'join'>('login');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (authMode === 'login') {
        const { error } = await supabase!.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (authMode === 'create') {
        const { data: authData, error: authError } = await supabase!.auth.signUp({ email, password });
        if (authError) throw authError;

        if (authData.user) {
          const generatedCode = Math.random().toString(36).substring(2, 8).toUpperCase();
          const { data: branchData, error: branchError } = await supabase!
            .from('branches')
            .insert({ name: branchName, join_code: generatedCode })
            .select()
            .single();
          if (branchError) throw branchError;

          await supabase!.from('profiles').insert({
            id: authData.user.id,
            branch_id: branchData.id,
            full_name: fullName,
            role: 'admin'
          });
        }
      } else if (authMode === 'join') {
        const { data: branchData, error: branchError } = await supabase!
          .from('branches')
          .select('id')
          .eq('join_code', joinCode.toUpperCase())
          .single();
        
        if (branchError || !branchData) throw new Error('Código de filial inválido');

        const { data: authData, error: authError } = await supabase!.auth.signUp({ email, password });
        if (authError) throw authError;

        if (authData.user) {
          await supabase!.from('profiles').insert({
            id: authData.user.id,
            branch_id: branchData.id,
            full_name: fullName,
            role: 'vendedor'
          });
        }
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col md:flex-row">
      {/* Visual Side */}
      <div className="hidden md:flex md:w-1/2 bg-zinc-900 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="grid grid-cols-10 gap-4">
            {Array.from({ length: 100 }).map((_, i) => (
              <div key={i} className="aspect-square bg-white rounded-full scale-50" />
            ))}
          </div>
        </div>
        
        <div className="relative z-10 max-w-lg">
          <img src="/logo-white.png" alt="Gestão Pro Sh" className="mb-8 w-56 h-auto" />
          <h1 className="text-6xl font-black text-white mb-6 leading-[0.9]">Sua empresa, seu controle.</h1>
          <p className="text-zinc-400 text-lg leading-relaxed font-medium">
            Gestão multi-filiais simplificada. Controle estoque, vendas e usuários em uma única plataforma robusta.
          </p>
        </div>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex items-center justify-center p-6 bg-white shrink-0">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="mb-8 md:hidden text-center">
             <img src="/logo-black.png" alt="Gestão Pro Sh" className="mx-auto w-40 h-auto sh-show-light" />
             <img src="/logo-white.png" alt="Gestão Pro Sh" className="mx-auto w-40 h-auto sh-show-dark" />
          </div>

          <h2 className="text-3xl font-black text-black mb-2">
            {authMode === 'login' ? 'Bem-vindo' : authMode === 'create' ? 'Nova Empresa' : 'Entrar em Filial'}
          </h2>
          
          <div className="flex bg-gray-50 p-1 rounded-xl mb-8 border border-gray-100">
            <button 
              onClick={() => setAuthMode('login')}
              className={cn("flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all", authMode === 'login' ? "bg-white text-black shadow-sm" : "text-gray-400")}
            >
              Entrar
            </button>
            <button 
              onClick={() => setAuthMode('join')}
              className={cn("flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all", authMode === 'join' ? "bg-white text-black shadow-sm" : "text-gray-400")}
            >
              Código
            </button>
            <button 
              onClick={() => setAuthMode('create')}
              className={cn("flex-1 py-2 text-xs font-black uppercase rounded-lg transition-all", authMode === 'create' ? "bg-white text-black shadow-sm" : "text-gray-400")}
            >
              Criar
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode !== 'login' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Nome Completo</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input 
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Seu nome"
                      className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-black outline-none font-medium transition-all" 
                    />
                  </div>
                </div>

                {authMode === 'create' ? (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Nome da Empresa</label>
                    <div className="relative">
                      <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input 
                        required
                        value={branchName}
                        onChange={(e) => setBranchName(e.target.value)}
                        placeholder="Ex: Matriz Centro"
                        className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-black outline-none font-medium transition-all" 
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1 text-center bg-zinc-900 p-6 rounded-3xl text-white mb-4">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest mb-4 block">Código da Filial</label>
                    <input 
                      required
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="CÓDIGO"
                      className="w-full text-center bg-zinc-800 border-none rounded-2xl py-4 font-black text-2xl tracking-[0.5em] focus:ring-2 focus:ring-white outline-none placeholder:text-zinc-700 uppercase" 
                    />
                    <p className="text-[10px] text-zinc-500 mt-4 leading-relaxed font-bold">Solicite o código ao seu administrador</p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">E-mail</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-black outline-none font-medium transition-all" 
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-black outline-none font-medium transition-all" 
                />
              </div>
            </div>

            {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-2xl text-xs font-bold border border-red-100">
                {error}
              </div>
            )}

            <button 
              disabled={loading}
              className="w-full py-4 bg-black text-white rounded-2xl font-black text-lg hover:bg-zinc-800 transition shadow-xl flex items-center justify-center gap-2 group disabled:opacity-50"
            >
              {loading ? 'Processando...' : (
                <>
                  {authMode === 'login' ? 'Entrar Agora' : authMode === 'create' ? 'Fundar Empresa' : 'Entrar na Filial'}
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {authMode === 'login' && (
            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-gray-400">
                <span className="h-px flex-1 bg-gray-200" />
                ou
                <span className="h-px flex-1 bg-gray-200" />
              </div>
              <GoogleLogin supabase={supabase!} onError={setError} />
              <p className="text-center text-xs text-gray-500">Use o mesmo e-mail do seu cadastro.</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
