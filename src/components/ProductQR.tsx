import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';
import { Modal } from '../kit';
import type { Product } from '../types';
import { formatCurrency } from '../lib/utils';
import { productPublicUrl } from '../lib/scan';

type Props = { product: Product | null; onClose: () => void };

export function ProductQR({ product, onClose }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const url = product ? productPublicUrl(product.id) : '';

  useEffect(() => {
    if (!product) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: 'M' })
      .then((d) => !cancelled && setDataUrl(d))
      .catch(() => !cancelled && setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [product, url]);

  const download = () => {
    if (!dataUrl || !product) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr-${product.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.png`;
    a.click();
  };

  const print = () => {
    if (!dataUrl || !product) return;
    const w = window.open('', '_blank', 'width=420,height=560');
    if (!w) {
      alert('O navegador bloqueou a janela de impressão. Permita pop-ups e tente de novo.');
      return;
    }
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Etiqueta</title>
      <style>
        @page { margin: 8mm; }
        body { font-family: Arial, sans-serif; text-align: center; margin: 0; padding: 12px; }
        .label { display: inline-block; border: 1px dashed #999; padding: 12px; width: 60mm; }
        img { width: 100%; }
        .n { font-weight: 700; font-size: 14px; margin-top: 4px; word-break: break-word; }
        .p { font-size: 18px; font-weight: 800; margin-top: 2px; }
      </style></head><body>
      <div class="label">
        <img src="${dataUrl}" />
        <div class="n">${esc(product.name)}</div>
        <div class="p">${esc(formatCurrency(product.sale_price))}</div>
      </div>
      <script>window.onload = function(){ window.print(); }<\/script>
      </body></html>`);
    w.document.close();
  };

  return (
    <Modal open={!!product} onClose={onClose} title="QR Code do produto">
      {product && (
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="bg-white p-3 rounded-2xl border border-gray-200">
            {dataUrl ? (
              <img src={dataUrl} alt={`QR Code de ${product.name}`} className="w-64 h-64" />
            ) : (
              <div className="w-64 h-64 flex items-center justify-center text-gray-400 text-sm">Gerando…</div>
            )}
          </div>
          <div>
            <div className="font-bold text-lg">{product.name}</div>
            <div className="text-xl font-black">{formatCurrency(product.sale_price)}</div>
          </div>
          <p className="text-xs text-gray-500 break-all">{url}</p>
          <p className="text-xs text-gray-500">
            O cliente vê nome, preço e se está disponível. Você, logado, vê todos os detalhes.
          </p>
          <div className="flex gap-2 w-full">
            <button type="button" onClick={download} disabled={!dataUrl} className="sh-btn sh-btn-secondary flex-1">
              <Download size={16} /> Baixar PNG
            </button>
            <button type="button" onClick={print} disabled={!dataUrl} className="sh-btn sh-btn-primary flex-1">
              <Printer size={16} /> Imprimir etiqueta
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
