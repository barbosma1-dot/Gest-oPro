import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Modal } from '../kit';

type Props = {
  open: boolean;
  onClose: () => void;
  /** Chamado a cada leitura. */
  onDetected: (text: string) => void;
  title?: string;
  /** true = a câmera continua aberta depois de ler (ex.: vendas no PDV). */
  continuous?: boolean;
  /** Mensagem de retorno mostrada embaixo da câmera (ex.: "Café adicionado"). */
  feedback?: string | null;
};

const FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.QR_CODE,
];

export function BarcodeScanner({ open, onClose, onDetected, title = 'Ler código', continuous = false, feedback }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <ScannerView onDetected={onDetected} continuous={continuous} onClose={onClose} feedback={feedback} />
    </Modal>
  );
}

function ScannerView({
  onDetected, continuous, onClose, feedback,
}: Pick<Props, 'onDetected' | 'continuous' | 'onClose' | 'feedback'>) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');

  // Mantém as funções mais recentes sem reiniciar a câmera a cada render
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  useEffect(() => {
    let stopped = false;
    let controls: { stop: () => void } | null = null;
    let lastText = '';
    let lastTime = 0;

    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS);
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador não permite usar a câmera. Abra o app por HTTPS e tente de novo.');
      return;
    }

    reader
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        videoRef.current!,
        (result) => {
          if (!result || stopped) return;
          const text = result.getText();
          const now = Date.now();
          // evita ler o mesmo código várias vezes seguidas
          if (text === lastText && now - lastTime < 2000) return;
          lastText = text;
          lastTime = now;
          if (navigator.vibrate) navigator.vibrate(60);
          onDetectedRef.current(text);
          if (!continuous) onCloseRef.current();
        }
      )
      .then((c) => {
        if (stopped) c.stop();
        else controls = c;
      })
      .catch((e: any) => {
        if (stopped) return;
        const name = e?.name || '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setError('Permissão da câmera negada. Libere o acesso à câmera nas configurações do navegador.');
        } else if (name === 'NotFoundError') {
          setError('Nenhuma câmera encontrada neste aparelho.');
        } else {
          setError('Não foi possível abrir a câmera.');
        }
      });

    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [continuous]);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const t = manual.trim();
    if (!t) return;
    onDetectedRef.current(t);
    setManual('');
    if (!continuous) onCloseRef.current();
  };

  return (
    <div className="space-y-4">
      {error ? (
        <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm font-medium">{error}</div>
      ) : (
        <div className="relative w-full aspect-[4/3] bg-black rounded-2xl overflow-hidden">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline autoPlay />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-white/80 rounded-xl" />
        </div>
      )}

      {feedback && (
        <div className="text-center text-sm font-bold text-emerald-600">{feedback}</div>
      )}

      <p className="text-xs text-gray-500 text-center">
        Aponte para o código de barras ou QR Code. Funciona melhor com boa luz e o código bem enquadrado.
      </p>

      <form onSubmit={submitManual} className="flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          inputMode="numeric"
          placeholder="Ou digite o código"
          className="flex-1 px-4 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-zinc-800"
        />
        <button type="submit" className="sh-btn sh-btn-secondary">OK</button>
      </form>
    </div>
  );
}
