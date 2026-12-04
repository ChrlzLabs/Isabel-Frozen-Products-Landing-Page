import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatWeightGrams } from '../data/products';
import {
  computeBundleWeightGrams,
  summarizeBundleComponents,
} from '../lib/bundle-math';
import {
  computeEntrySubtotalCentavos,
  computeEntryUnitCentavos,
  formatCentavosPHP,
  getRegistryProductById,
  type CartEntry,
} from '../lib/cart-store';
import { acquireScrollLock, releaseScrollLock } from '../lib/scroll-lock';
import { useCart } from '../context/CartContext';

function CartThumbnail({
  primary,
  fallback,
  alt,
}: {
  primary: string;
  fallback: string;
  alt: string;
}) {
  const [src, setSrc] = useState(primary);

  useEffect(() => {
    setSrc(primary);
  }, [primary]);

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== fallback) setSrc(fallback);
      }}
      className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(29,26,34,0.16)]"
    />
  );
}

function CartItemRow({
  entry,
  onIncrease,
  onDecrease,
  onRemove,
}: {
  entry: CartEntry;
  onIncrease: (id: string) => void;
  onDecrease: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const unitCentavos = computeEntryUnitCentavos(entry);
  const subtotalCentavos = computeEntrySubtotalCentavos(entry);

  if (entry.kind === 'bundle') {
    const bundleProducts = entry.productIds
      .map((pid) => getRegistryProductById(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const groupedComponents = summarizeBundleComponents(entry.productIds);
    const totalWeightGrams = computeBundleWeightGrams(entry.productIds);
    const componentSummaryText = groupedComponents
      .map((item) =>
        item.count > 1 ? `${item.count}× ${item.product.name}` : item.product.name,
      )
      .join(', ');

    return (
      <li
        data-testid={`cart-item-${entry.id}`}
        data-cart-kind="bundle"
        className="flex gap-3.5 py-4 border-b border-[#1D1A22]/10"
      >
        {/* 3 Component Packaging Mini-Thumbnails */}
        <div
          data-testid={`cart-bundle-thumbs-${entry.id}`}
          className="h-20 w-20 shrink-0 rounded-2xl bg-[#EDE5DA] p-1.5 grid grid-cols-3 gap-0.5 items-center justify-items-center"
        >
          {bundleProducts.length > 0 ? (
            bundleProducts.map((product, idx) => (
              <div
                key={`${entry.id}-thumb-${idx}`}
                className="h-full w-full flex items-center justify-center overflow-hidden"
              >
                <CartThumbnail
                  primary={product.frontImage}
                  fallback={product.localFrontImage}
                  alt={product.name}
                />
              </div>
            ))
          ) : (
            <ShoppingBag
              className="col-span-3 w-6 h-6 text-[#1D1A22]/40"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-sm tracking-[-0.02em] text-[#1D1A22] leading-snug">
                CUSTOM 3-PACK
              </h3>
              <p
                data-testid={`cart-bundle-components-${entry.id}`}
                className="text-[11px] text-[#1D1A22]/75 leading-snug mt-0.5 break-words"
              >
                {componentSummaryText}
              </p>
              <p className="font-mono-label text-[11px] text-[#1D1A22]/58 mt-1">
                {formatWeightGrams(totalWeightGrams)} · {formatCentavosPHP(unitCentavos)} each
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(entry.id)}
              data-testid={`cart-remove-${entry.id}`}
              aria-label="Remove custom 3-pack from cart"
              className="h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-[#1D1A22]/55 hover:text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="inline-flex items-center rounded-full border border-[#1D1A22]/16 bg-white/75">
              <button
                type="button"
                onClick={() => onDecrease(entry.id)}
                data-testid={`cart-dec-${entry.id}`}
                aria-label="Decrease custom 3-pack quantity"
                className="h-8 w-8 rounded-full flex items-center justify-center text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid={`cart-qty-${entry.id}`}
                className="font-mono-label text-xs font-medium w-7 text-center text-[#1D1A22]"
              >
                {entry.quantity}
              </span>
              <button
                type="button"
                onClick={() => onIncrease(entry.id)}
                data-testid={`cart-inc-${entry.id}`}
                aria-label="Increase custom 3-pack quantity"
                className="h-8 w-8 rounded-full flex items-center justify-center text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <span
              data-testid={`cart-subtotal-${entry.id}`}
              className="font-mono-label text-sm font-medium text-[#1D1A22]"
            >
              {formatCentavosPHP(subtotalCentavos)}
            </span>
          </div>
        </div>
      </li>
    );
  }

  const product = getRegistryProductById(entry.productId);
  if (!product) return null;

  return (
    <li
      data-testid={`cart-item-${product.id}`}
      className="flex gap-3.5 py-4 border-b border-[#1D1A22]/10"
    >
      <div className="h-20 w-20 shrink-0 rounded-2xl bg-[#EDE5DA] p-2 flex items-center justify-center">
        <CartThumbnail
          primary={product.frontImage}
          fallback={product.localFrontImage}
          alt={product.name}
        />
      </div>

      <div className="min-w-0 flex-1 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-sm tracking-[-0.02em] text-[#1D1A22] leading-snug truncate">
              {product.name}
            </h3>
            <p className="font-mono-label text-[11px] text-[#1D1A22]/60 mt-0.5">
              {product.weight} · {formatCentavosPHP(unitCentavos)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRemove(entry.id)}
            data-testid={`cart-remove-${product.id}`}
            aria-label={`Remove ${product.name} from cart`}
            className="h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-[#1D1A22]/55 hover:text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-full border border-[#1D1A22]/16 bg-white/75">
            <button
              type="button"
              onClick={() => onDecrease(entry.id)}
              data-testid={`cart-dec-${product.id}`}
              aria-label={`Decrease ${product.name} quantity`}
              className="h-8 w-8 rounded-full flex items-center justify-center text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span
              data-testid={`cart-qty-${product.id}`}
              className="font-mono-label text-xs font-medium w-7 text-center text-[#1D1A22]"
            >
              {entry.quantity}
            </span>
            <button
              type="button"
              onClick={() => onIncrease(entry.id)}
              data-testid={`cart-inc-${product.id}`}
              aria-label={`Increase ${product.name} quantity`}
              className="h-8 w-8 rounded-full flex items-center justify-center text-[#1D1A22] hover:bg-[#1D1A22]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <span
            data-testid={`cart-subtotal-${product.id}`}
            className="font-mono-label text-sm font-medium text-[#1D1A22]"
          >
            {formatCentavosPHP(subtotalCentavos)}
          </span>
        </div>
      </div>
    </li>
  );
}

interface CartDrawerProps {
  reducedMotion: boolean;
  onContinueShopping: () => void;
}

/**
 * Accessible slide-over Shopping Cart Drawer (z-index: 90).
 * Uses cream/neutral palette (#F8F2EA / #1D1A22), authentic packaging thumbnails,
 * exact integer-centavo PHP pricing, Escape/backdrop dismissal, focus restoration,
 * and coordinated body scroll locking.
 */
export function CartDrawer({
  reducedMotion,
  onContinueShopping,
}: CartDrawerProps) {
  const {
    entries,
    badgeCount,
    formattedGrandTotal,
    isDrawerOpen,
    increaseQuantity,
    decreaseQuantity,
    removeEntry,
    clearAll,
    closeDrawer,
    focusCartTrigger,
  } = useCart();

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  // Coordinate body scroll lock and focus management
  useEffect(() => {
    if (!isDrawerOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        focusCartTrigger();
      }
      return;
    }

    wasOpenRef.current = true;
    acquireScrollLock('cart-drawer');

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      releaseScrollLock('cart-drawer');
    };
  }, [isDrawerOpen, closeDrawer, focusCartTrigger]);

  if (!isDrawerOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-heading"
      data-testid="cart-drawer"
      className="fixed inset-0 z-[90] flex justify-end"
    >
      {/* Backdrop */}
      <div
        data-testid="cart-drawer-backdrop"
        onClick={closeDrawer}
        aria-hidden="true"
        className={`absolute inset-0 bg-[#191A1E]/60 ${
          reducedMotion ? '' : 'transition-opacity duration-200'
        }`}
      />

      {/* Slide-over Panel */}
      <aside
        data-testid="cart-drawer-panel"
        className={`relative z-10 w-full max-w-[430px] h-[100svh] bg-[#F8F2EA] text-[#1D1A22] shadow-[-16px_0_48px_rgba(25,26,30,0.28)] border-l border-[#1D1A22]/10 flex flex-col ${
          reducedMotion ? '' : 'animate-drawer-enter'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-5 border-b border-[#1D1A22]/10">
          <div className="flex items-baseline gap-2.5">
            <h2
              id="cart-drawer-heading"
              className="font-display text-xl tracking-[-0.03em] text-[#1D1A22]"
            >
              YOUR CART
            </h2>
            <span
              data-testid="cart-drawer-count"
              className="font-mono-label text-xs text-[#1D1A22]/60"
            >
              ({badgeCount} {badgeCount === 1 ? 'item' : 'items'})
            </span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeDrawer}
            data-testid="cart-drawer-close"
            aria-label="Close shopping cart"
            className="h-10 w-10 rounded-full border border-[#1D1A22]/16 flex items-center justify-center text-[#1D1A22] hover:bg-[#1D1A22] hover:text-[#F8F2EA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cart Items / Empty State */}
        <div
          data-native-scroll="true"
          className="flex-1 overflow-y-auto px-6 py-2"
        >
          {entries.length === 0 ? (
            <div
              data-testid="cart-empty-state"
              className="h-full min-h-[260px] flex flex-col items-center justify-center text-center py-12"
            >
              <div className="h-14 w-14 rounded-full bg-[#1D1A22]/6 flex items-center justify-center mb-4">
                <ShoppingBag
                  className="w-6 h-6 text-[#1D1A22]/45"
                  aria-hidden="true"
                />
              </div>
              <p className="font-display text-lg tracking-[-0.02em] text-[#1D1A22]">
                YOUR CART IS EMPTY
              </p>
              <p className="mt-2 max-w-[26ch] text-sm text-[#1D1A22]/65 leading-relaxed">
                Tap the plus button on any Isabel favorite to start building
                your freezer order.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  onContinueShopping();
                }}
                data-testid="cart-empty-continue"
                className="mt-6 h-11 px-6 rounded-full bg-[#1D1A22] text-[#F8F2EA] text-xs font-semibold tracking-[-0.01em] hover:bg-[#2c2834] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="list-none m-0 p-0" aria-label="Cart items">
              {entries.map((entry) => (
                <CartItemRow
                  key={entry.id}
                  entry={entry}
                  onIncrease={increaseQuantity}
                  onDecrease={decreaseQuantity}
                  onRemove={removeEntry}
                />
              ))}
            </ul>
          )}
        </div>

        {/* Footer Totals & Actions */}
        <div className="px-6 py-5 border-t border-[#1D1A22]/12 bg-[#F4ECE1]">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-mono-label text-xs uppercase tracking-[0.12em] text-[#1D1A22]/65">
              Grand Total
            </span>
            <span
              data-testid="cart-grand-total"
              className="font-mono-label text-2xl font-medium text-[#1D1A22]"
            >
              {formattedGrandTotal}
            </span>
          </div>

          <p className="mt-1.5 text-[11px] text-[#1D1A22]/55 leading-relaxed">
            Demonstration cart · Prices in Philippine Pesos (230G packs).
          </p>

          <div className="mt-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onContinueShopping();
              }}
              data-testid="cart-continue-shopping"
              className="flex-1 h-11 px-5 rounded-full bg-[#1D1A22] text-[#F8F2EA] hover:bg-[#2c2834] text-xs font-semibold tracking-[-0.01em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
            >
              Continue Shopping
            </button>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                data-testid="cart-clear-all"
                className="h-11 px-4 rounded-full border border-[#1D1A22]/20 text-xs font-semibold text-[#1D1A22]/80 hover:bg-[#1D1A22]/8 hover:text-[#1D1A22] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1A22]"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
