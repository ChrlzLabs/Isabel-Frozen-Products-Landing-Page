import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BUNDLE_PACK_SIZE,
  addBundleToCart,
  addProductToCart,
  clearCart,
  computeCartBadgeCount,
  computeCartGrandTotalCentavos,
  decreaseEntryQuantity,
  formatCentavosPHP,
  getRegistryProductById,
  increaseEntryQuantity,
  loadCartFromStorage,
  removeCartEntry,
  saveCartToStorage,
  type CartEntry,
} from '../lib/cart-store';
import type { BoxRect } from '../lib/shop-math';

interface CartContextValue {
  entries: CartEntry[];
  badgeCount: number;
  grandTotalCentavos: number;
  formattedGrandTotal: string;
  isDrawerOpen: boolean;
  badgeBumpKey: number;
  addProduct: (productId: string, delta?: number) => void;
  addBundle: (productIds: readonly string[], delta?: number) => boolean;
  increaseQuantity: (entryId: string) => void;
  decreaseQuantity: (entryId: string) => void;
  removeEntry: (entryId: string) => void;
  clearAll: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  registerCartButtonEl: (el: HTMLButtonElement | null) => void;
  getCartTargetRect: () => BoxRect | null;
  focusCartTrigger: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>(() =>
    loadCartFromStorage(),
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [badgeBumpKey, setBadgeBumpKey] = useState(0);
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);

  // Persist sanitized cart state to LocalStorage whenever entries change
  useEffect(() => {
    saveCartToStorage(entries);
  }, [entries]);

  const addProduct = useCallback((productId: string, delta = 1) => {
    if (!getRegistryProductById(productId)) return;
    setEntries((prev) => addProductToCart(prev, productId, delta));
    setBadgeBumpKey((k) => k + 1);
  }, []);

  const addBundle = useCallback(
    (productIds: readonly string[], delta = 1): boolean => {
      if (
        !Array.isArray(productIds) ||
        productIds.length !== BUNDLE_PACK_SIZE ||
        !productIds.every((pid) => Boolean(getRegistryProductById(pid)))
      ) {
        return false;
      }
      const snapshot = [...productIds];
      setEntries((prev) => addBundleToCart(prev, snapshot, delta).entries);
      setBadgeBumpKey((k) => k + 1);
      return true;
    },
    [],
  );

  const increaseQuantity = useCallback((entryId: string) => {
    setEntries((prev) => increaseEntryQuantity(prev, entryId));
  }, []);

  const decreaseQuantity = useCallback((entryId: string) => {
    setEntries((prev) => decreaseEntryQuantity(prev, entryId));
  }, []);

  const removeEntry = useCallback((entryId: string) => {
    setEntries((prev) => removeCartEntry(prev, entryId));
  }, []);

  const clearAll = useCallback(() => {
    setEntries(clearCart());
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const toggleDrawer = useCallback(
    () => setIsDrawerOpen((open) => !open),
    [],
  );

  const registerCartButtonEl = useCallback((el: HTMLButtonElement | null) => {
    cartButtonRef.current = el;
  }, []);

  const getCartTargetRect = useCallback((): BoxRect | null => {
    const el = cartButtonRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
  }, []);

  const focusCartTrigger = useCallback(() => {
    cartButtonRef.current?.focus();
  }, []);

  const badgeCount = useMemo(() => computeCartBadgeCount(entries), [entries]);
  const grandTotalCentavos = useMemo(
    () => computeCartGrandTotalCentavos(entries),
    [entries],
  );
  const formattedGrandTotal = useMemo(
    () => formatCentavosPHP(grandTotalCentavos),
    [grandTotalCentavos],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      entries,
      badgeCount,
      grandTotalCentavos,
      formattedGrandTotal,
      isDrawerOpen,
      badgeBumpKey,
      addProduct,
      addBundle,
      increaseQuantity,
      decreaseQuantity,
      removeEntry,
      clearAll,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      registerCartButtonEl,
      getCartTargetRect,
      focusCartTrigger,
    }),
    [
      entries,
      badgeCount,
      grandTotalCentavos,
      formattedGrandTotal,
      isDrawerOpen,
      badgeBumpKey,
      addProduct,
      addBundle,
      increaseQuantity,
      decreaseQuantity,
      removeEntry,
      clearAll,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      registerCartButtonEl,
      getCartTargetRect,
      focusCartTrigger,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
