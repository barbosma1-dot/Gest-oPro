import { create } from 'zustand';
import { Product, Sale, CashSession, PaymentMethod, Profile } from './types';
import { supabase } from './lib/supabase';
import { getGoogleData, isPlaceholderName } from './googleProfile';

interface AppState {
  profile: Profile | null;
  userEmail: string | null;
  products: Product[];
  sales: Sale[];
  sessions: CashSession[];
  currentSession: CashSession | null;
  members: Profile[];
  branches: any[];
  loading: boolean;
  error: { type: 'recursion' | 'generic', message: string } | null;
  
  // Actions
  initialize: () => Promise<void>;
  setProfile: (profile: Profile | null) => void;
  setError: (error: { type: 'recursion' | 'generic', message: string } | null) => void;
  fetchMembers: () => Promise<void>;
  fetchBranches: () => Promise<void>;
  updateMemberRole: (userId: string, role: Profile['role']) => Promise<void>;
  deleteMember: (userId: string) => Promise<void>;
  createBranch: (name: string) => Promise<any>;
  reset: () => void;
  
  addProduct: (product: Omit<Product, 'id' | 'branch_id' | 'created_at'>) => Promise<boolean>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<boolean>;
  deleteProduct: (id: string) => Promise<void>;
  
  addSale: (sale: Omit<Sale, 'id' | 'branch_id' | 'created_at'>, items: any[]) => Promise<void>;
  
  openSession: (openingBalance: number) => Promise<void>;
  closeSession: (closingBalance: number) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  profile: null,
  userEmail: null,
  products: [],
  sales: [],
  sessions: [],
  currentSession: null,
  members: [],
  branches: [],
  loading: false,
  error: null,

  setProfile: (profile) => set({ profile }),
  setError: (error) => set({ error }),

  fetchMembers: async () => {
    const { profile } = get();
    if (!profile) return;
    
    const { data, error } = await supabase!
      .from('profiles')
      .select('*')
      .eq('branch_id', profile.branch_id);
    
    if (!error) set({ members: data });
  },

  fetchBranches: async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('branches')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (!error) set({ branches: data || [] });
  },

  updateMemberRole: async (userId, role) => {
    const { error } = await supabase!
      .from('profiles')
      .update({ role })
      .eq('id', userId);
    
    if (!error) {
      set(state => ({
        members: state.members.map(m => m.id === userId ? { ...m, role } : m)
      }));
    }
  },

  deleteMember: async (userId) => {
    // Note: This only removes the profile, auth deletion requires admin API
    const { error } = await supabase!
      .from('profiles')
      .delete()
      .eq('id', userId);
    
    if (!error) {
      set(state => ({
        members: state.members.filter(m => m.id !== userId)
      }));
    }
  },

  createBranch: async (name) => {
    if (!supabase) return;
    
    const joinCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    try {
      const { data, error } = await supabase
        .from('branches')
        .insert([{ name, join_code: joinCode }])
        .select()
        .single();

      if (error) {
        if (error.message.includes('infinite recursion')) {
          console.error('RECUSIVIDADE INFINITA DETECTADA NO SUPABASE');
          set({ error: { type: 'recursion', message: 'Erro de Recursão RLS detectado.' } });
          throw new Error('RLS_RECURSION_ERROR');
        }
        throw error;
      }
      
      // Refresh branches list
      get().fetchBranches();
      
      return data;
    } catch (e: any) {
      console.error('Erro detalhado ao criar filial:', e);
      throw e;
    }
  },

  reset: () => set({
    profile: null,
    userEmail: null,
    products: [],
    sales: [],
    sessions: [],
    currentSession: null,
    members: [],
    loading: false
  }),

  initialize: async () => {
    if (!supabase) return;
    set({ loading: true });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      set({ profile: null, userEmail: null, loading: false });
      return;
    }

    set({ userEmail: user.email });

    // Fetch Profile
    let currentProfile: Profile | null = null;
    try {
      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      
      if (profileError || !data) {
        if (profileError?.message?.includes('infinite recursion')) {
          console.error('RECUSIVIDADE DETECTADA NO LOAD INICIAL');
          set({ error: { type: 'recursion', message: 'Erro de Recursão RLS no carregamento.' }, loading: false });
          return;
        }
        set({ profile: null, loading: false });
        return;
      }
      currentProfile = data;
    } catch (e: any) {
      console.error('Erro crítico ao carregar perfil:', e);
      if (e.message?.includes('infinite recursion')) {
        set({ error: { type: 'recursion', message: 'Erro de Recursão RLS crítico.' }, loading: false });
      } else {
        set({ profile: null, loading: false });
      }
      return;
    }

    // Auto-promote barbosma3@gmail.com and barbosma1@gmail.com to admin as requested
    if ((user.email === 'barbosma3@gmail.com' || user.email === 'barbosma1@gmail.com') && currentProfile.role !== 'admin') {
      try {
        console.log('Tentando auto-promoção para admin...');
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ role: 'admin' })
          .eq('id', user.id);
        
        if (!updateError) {
          console.log('Sucesso na auto-promoção.');
          currentProfile.role = 'admin';
        } else {
          console.error('Erro na auto-promoção (RLS):', updateError.message);
        }
      } catch (e) {
        console.error('Exceção na auto-promoção:', e);
      }
    }

    // Preenche o nome com o do Google somente se estiver vazio/genérico (nunca sobrescreve)
    try {
      const g = getGoogleData(user);
      if (g.hasGoogle && g.name && isPlaceholderName(currentProfile.full_name, user.email)) {
        const { error: gErr } = await supabase.from('profiles').update({ full_name: g.name }).eq('id', user.id);
        if (!gErr) currentProfile.full_name = g.name;
      }
    } catch (e) {
      console.error('Não foi possível preencher o nome do Google:', e);
    }

    set({ profile: currentProfile });

    // Fetch Branches if admin
    if (user.email === 'barbosma3@gmail.com' || user.email === 'barbosma1@gmail.com' || currentProfile.role === 'admin' || currentProfile.role === 'gerente') {
      get().fetchBranches();
    }

    // Fetch Products
    const { data: products } = await supabase
      .from('products')
      .select('*')
      .order('name');
    
    // Fetch Sessions
    const { data: sessions } = await supabase
      .from('cash_sessions')
      .select('*')
      .order('opened_at', { ascending: false });

    // Fetch Sales with items
    const { data: sales } = await supabase
      .from('sales')
      .select('*, items:sale_items(*)')
      .order('created_at', { ascending: false });

    const openSession = sessions?.find(s => s.status === 'open');

    set({ 
      products: products || [], 
      sessions: sessions || [], 
      sales: sales || [],
      currentSession: openSession || null,
      loading: false 
    });
  },

  addProduct: async (product) => {
    const { profile } = get();
    if (!profile) {
      alert('Seu perfil/filial ainda não foi carregado. Saia e entre de novo no app.');
      return false;
    }

    const { data, error } = await supabase!
      .from('products')
      .insert({ ...product, branch_id: profile.branch_id })
      .select()
      .single();

    if (error) {
      console.error('Erro ao cadastrar produto:', error);
      alert(`Não foi possível salvar o produto.\n\n${error.message}`);
      return false;
    }
    if (data) {
      set((state) => ({ products: [...state.products, data] }));
    }
    return true;
  },

  updateProduct: async (id, updates) => {
    const { error } = await supabase!
      .from('products')
      .update(updates)
      .eq('id', id);

    if (error) {
      console.error('Erro ao atualizar produto:', error);
      alert(`Não foi possível atualizar o produto.\n\n${error.message}`);
      return false;
    }
    set((state) => ({
      products: state.products.map((p) => p.id === id ? { ...p, ...updates } : p)
    }));
    return true;
  },

  deleteProduct: async (id) => {
    const { error } = await supabase!
      .from('products')
      .delete()
      .eq('id', id);

    if (!error) {
      set((state) => ({
        products: state.products.filter((p) => p.id !== id)
      }));
    }
  },

  addSale: async (sale, items) => {
    const { profile, currentSession } = get();
    if (!profile || !currentSession) return;

    // 1. Insert Sale
    const { data: saleData, error: saleError } = await supabase!
      .from('sales')
      .insert({ 
        ...sale, 
        branch_id: profile.branch_id, 
        session_id: currentSession.id 
      })
      .select()
      .single();

    if (saleError) return;

    // 2. Insert Items
    const itemsWithSaleId = items.map(item => ({
      sale_id: saleData.id,
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price
    }));

    const { data: insertedItems, error: itemsError } = await supabase!
      .from('sale_items')
      .insert(itemsWithSaleId)
      .select();

    if (!itemsError) {
      const fullSale = { ...saleData, items: insertedItems };
      set((state) => ({ sales: [fullSale, ...state.sales] }));

      // 3. Update stock quantities locally and in DB
      for (const item of items) {
        const product = get().products.find(p => p.id === item.product_id);
        if (product) {
          const newQty = product.stock_quantity - item.quantity;
          await get().updateProduct(item.product_id, { stock_quantity: newQty });
        }
      }
    }
  },

  openSession: async (openingBalance) => {
    const { profile } = get();
    if (!profile) return;

    const { data: { user } } = await supabase!.auth.getUser();

    const { data, error } = await supabase!
      .from('cash_sessions')
      .insert({
        branch_id: profile.branch_id,
        user_id: user?.id,
        opening_balance: openingBalance,
        status: 'open'
      })
      .select()
      .single();

    if (!error && data) {
      set({ currentSession: data, sessions: [data, ...get().sessions] });
    }
  },

  closeSession: async (closingBalance) => {
    const { currentSession } = get();
    if (!currentSession) return;

    const { error } = await supabase!
      .from('cash_sessions')
      .update({
        closed_at: new Date().toISOString(),
        closing_balance: closingBalance,
        status: 'closed'
      })
      .eq('id', currentSession.id);

    if (!error) {
      const closedSessionState = { 
        ...currentSession, 
        closed_at: new Date().toISOString(), 
        closing_balance: closingBalance, 
        status: 'closed' as const 
      };

      set((state) => ({
        sessions: state.sessions.map(s => s.id === currentSession.id ? closedSessionState : s),
        currentSession: null
      }));
    }
  }
}));
