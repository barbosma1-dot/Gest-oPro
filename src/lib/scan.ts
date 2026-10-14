import type { Product } from '../types';

/** Endereço base que vai dentro do QR Code (produção, se configurado). */
export function publicBaseUrl() {
  const env = (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.trim();
  return (env || window.location.origin).replace(/\/+$/, '');
}

export function productPublicUrl(productId: string) {
  return `${publicBaseUrl()}/p/${productId}`;
}

/**
 * Interpreta o que a câmera leu:
 *  - QR do próprio app (…/p/<id>)  -> procura pelo id
 *  - qualquer outro código          -> procura pelo código de barras
 */
export function findProductByScan(text: string, products: Product[]): Product | undefined {
  const t = text.trim();
  const m = t.match(/\/p\/([^/?#\s]+)/);
  if (m) {
    const id = decodeURIComponent(m[1]);
    const byId = products.find((p) => p.id === id);
    if (byId) return byId;
  }
  return products.find((p) => p.barcode && p.barcode.trim() === t);
}

/** Se o texto lido é um QR do app, devolve o id; senão null. */
export function isAppQr(text: string) {
  return /\/p\/[^/?#\s]+/.test(text.trim());
}
