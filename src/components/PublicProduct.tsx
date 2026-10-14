import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Lock, Package } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { formatCurrency, formatDate } from '../lib/utils';
import type { Product } from '../types';

type PublicData = {
  id: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  category?: string | null;
  sale_price: number;
  available: boolean;
  store_name?: string | null;
};

/** Página aberta ao ler o QR Code: /p/<id>. Não exige login. */
export function PublicProduct({ id }: { id: string }) {
  const [data, setData] = useState<PublicData | null>(null);
  const [full, setFull] = useState<Product | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'notfound' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!supabase || !isSupabaseConfigured) {
        setState('error');
        return;
      }
      const { data: rows, error } = await supabase.rpc('get_public_product', { p_id: id });
      if (cancelled) return;
      if (error) {
        setState('error');
        return;
      }
      const row = Array.isArray(rows) ? rows[0] : rows;
      if (!row) {
        setState('notfound');
        return;
      }
      setData(row as PublicData);
      setState('ok');

      // Se quem abriu está logado e tem acesso, mostra os detalhes completos.
      // O RLS do Supabase garante que só a própria equipe consegue ler essa linha.
      const { data: sess } = await supabase.auth.getSession();
      if (sess.session) {
        const { data: p } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
        if (!cancelled && p) setFull(p as Product);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state === 'loading') {
    return (
      <Shell>
        <div className="flex justify-center py-24">
          <div className="w-10 h-10 border-4 border-zinc-900 border-t-transparent rounded-full animate-spin" />
        </div>
      </Shell>
    );
  }

  if (state === 'notfound' || state === 'error' || !data) {
    return (
      <Shell>
        <div className="text-center py-20 space-y-3">
          <Package size={48} className="mx-auto text-gray-300" />
          <h1 className="text-xl font-bold">
            {state === 'error' ? 'Não foi possível carregar' : 'Produto não encontrado'}
          </h1>
          <p className="text-gray-500 text-sm">
            {state === 'error'
              ? 'Tente novamente em instantes.'
              : 'Este produto pode ter sido removido.'}
          </p>
        </div>
      </Shell>
    );
  }

  const margin = full && full.sale_price > 0 ? ((full.sale_price - full.cost_price) / full.sale_price) * 100 : null;

  return (
    <Shell store={data.store_name}>
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        {data.image_url && (
          <img
            src={data.image_url}
            alt={data.name}
            className="w-full aspect-square object-cover bg-gray-100"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="p-6 space-y-4">
          {data.category && (
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">{data.category}</div>
          )}
          <h1 className="text-2xl font-bold leading-tight">{data.name}</h1>
          <div className="text-4xl font-black tracking-tighter">{formatCurrency(data.sale_price)}</div>

          {data.available ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 text-emerald-700 font-bold text-sm">
              <CheckCircle2 size={18} /> Disponível
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-50 text-red-700 font-bold text-sm">
              <XCircle size={18} /> Indisponível no momento
            </div>
          )}

          {data.description && <p className="text-gray-600 text-sm whitespace-pre-line">{data.description}</p>}
        </div>
      </div>

      {full && (
        <div className="mt-4 bg-zinc-900 text-white rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-400">
            <Lock size={14} /> Detalhes internos (só você vê)
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Info label="Preço de custo" value={formatCurrency(full.cost_price)} />
            <Info label="Margem" value={margin !== null ? `${margin.toFixed(1)}%` : '—'} />
            <Info label="Em estoque" value={`${full.stock_quantity} un`} />
            <Info label="Estoque mínimo" value={`${full.min_stock_level} un`} />
            <Info label="Código de barras" value={full.barcode || '—'} />
            <Info label="Cadastrado em" value={full.created_at ? formatDate(full.created_at) : '—'} />
          </dl>
          {full.stock_quantity <= full.min_stock_level && (
            <div className="text-amber-400 text-xs font-bold">⚠ Estoque abaixo do mínimo — repor.</div>
          )}
          <a href="/" className="block text-center py-3 rounded-2xl bg-white text-black font-bold text-sm">
            Abrir no Gestão Pro
          </a>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children, store }: { children: React.ReactNode; store?: string | null }) {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-md mx-auto p-4 pt-8">
        {store && <div className="text-center text-xs font-black uppercase tracking-widest text-gray-400 mb-4">{store}</div>}
        {children}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">{label}</dt>
      <dd className="font-bold mt-0.5 break-words">{value}</dd>
    </div>
  );
}
