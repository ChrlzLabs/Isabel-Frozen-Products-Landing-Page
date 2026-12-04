import { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { formatPHP, type Product } from '../data/products';
import { acquireScrollLock, releaseScrollLock } from '../lib/scroll-lock';

interface LabelViewerModalProps {
  product: Product;
  initialSide: 'front' | 'back';
  onClose: () => void;
}

/**
 * Accessible enlarged original packaging label viewer.
 * Shows ONLY the authentic unedited Front and Back product images (with local fallback).
 * Never generates synthetic nutrition facts, barcodes, or ingredient tables.
 */
export function LabelViewerModal({
  product,
  initialSide,
  onClose,
}: LabelViewerModalProps) {
  const [side, setSide] = useState<'front' | 'back'>(initialSide);
  const [zoomed, setZoomed] = useState(false);
  const [src, setSrc] = useState(
    initialSide === 'back' ? product.backImage : product.frontImage,
  );

  useEffect(() => {
    setSrc(side === 'back' ? product.backImage : product.frontImage);
  }, [side, product]);

  useEffect(() => {
    acquireScrollLock('label-viewer');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      releaseScrollLock('label-viewer');
    };
  }, [onClose]);

  const fallbackSrc =
    side === 'back' ? product.localBackImage : product.localFrontImage;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} Original Packaging Label Viewer`}
      data-testid="label-viewer-modal"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#191A1E]/85 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90svh] rounded-3xl bg-[#F8F2EA] text-[#1D1A22] shadow-2xl flex flex-col overflow-hidden border border-[#1D1A22]/12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#1D1A22]/12">
          <div>
            <h3 className="font-display text-lg sm:text-xl tracking-[-0.02em] leading-tight">
              {product.name}
            </h3>
            <p className="font-mono-label text-xs text-[#1D1A22]/65 mt-0.5">
              {product.weight} · {formatPHP(product.price)} · Original Packaging
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close label viewer"
            className="h-10 w-10 rounded-full border border-[#1D1A22]/18 flex items-center justify-center hover:bg-[#1D1A22] hover:text-[#F8F2EA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Original Packaging Viewport */}
        <div
          data-native-scroll="true"
          className="flex-1 overflow-auto p-5 sm:p-8 flex items-center justify-center bg-[#EDE5DA]/60 min-h-[340px]"
        >
          <img
            src={src}
            alt={`${product.name} original ${side} packaging label`}
            referrerPolicy="no-referrer"
            onError={() => {
              if (src !== fallbackSrc) setSrc(fallbackSrc);
            }}
            className="transition-transform duration-300 object-contain drop-shadow-[0_18px_32px_rgba(25,26,30,0.22)]"
            style={{
              maxHeight: zoomed ? 'none' : '58svh',
              width: zoomed ? 'min(92vw, 760px)' : 'auto',
              maxWidth: zoomed ? 'none' : '100%',
            }}
          />
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-[#1D1A22]/12 bg-[#F8F2EA]">
          <div className="flex items-center gap-1 p-1 rounded-full bg-[#1D1A22]/8">
            <button
              type="button"
              onClick={() => setSide('front')}
              aria-pressed={side === 'front'}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                side === 'front'
                  ? 'bg-[#1D1A22] text-[#F8F2EA]'
                  : 'text-[#1D1A22]/75 hover:text-[#1D1A22]'
              }`}
            >
              Front Packaging
            </button>
            <button
              type="button"
              onClick={() => setSide('back')}
              aria-pressed={side === 'back'}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                side === 'back'
                  ? 'bg-[#1D1A22] text-[#F8F2EA]'
                  : 'text-[#1D1A22]/75 hover:text-[#1D1A22]'
              }`}
            >
              Back Label
            </button>
          </div>

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="h-9 px-4 rounded-full border border-[#1D1A22]/22 text-xs font-semibold flex items-center gap-2 hover:bg-[#1D1A22] hover:text-[#F8F2EA] transition-colors cursor-pointer"
          >
            {zoomed ? (
              <>
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Fit to View</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Enlarge Label</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
