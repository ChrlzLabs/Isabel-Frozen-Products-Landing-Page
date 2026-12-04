import { PRODUCTS } from '../data/products';
import {
  createNeutralTheme,
  extractPackagingThemeFromImage,
  type ProductTheme,
} from '../lib/color-extraction';

const STORAGE_KEY = 'isabel_extracted_packaging_themes_v2';

type ThemeListener = (themes: Record<string, ProductTheme>) => void;

class ProductColorRegistry {
  private themes: Record<string, ProductTheme> = {};
  private listeners = new Set<ThemeListener>();

  constructor() {
    for (const product of PRODUCTS) {
      this.themes[product.id] = createNeutralTheme(product.id, 'pending');
    }
    this.hydrateFromSession();
  }

  private hydrateFromSession(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, ProductTheme>;
      for (const product of PRODUCTS) {
        const cached = parsed[product.id];
        if (
          cached &&
          /^#[0-9A-F]{6}$/i.test(cached.primaryHex) &&
          (cached.status === 'extracted' || cached.status === 'verified')
        ) {
          this.themes[product.id] = cached;
          product.themeColor = cached.primaryHex;
        }
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }

  private persistToSession(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.themes));
    } catch {
      // Ignore quota / privacy storage errors
    }
  }

  private notify(): void {
    const snapshot = this.getAllThemes();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  getTheme(productId: string): ProductTheme {
    return this.themes[productId] ?? createNeutralTheme(productId, 'unresolved');
  }

  getAllThemes(): Record<string, ProductTheme> {
    return { ...this.themes };
  }

  extractFromFrontImage(productId: string, image: HTMLImageElement): ProductTheme {
    const existing = this.themes[productId];
    if (existing && (existing.status === 'extracted' || existing.status === 'verified')) {
      return existing;
    }

    const theme = extractPackagingThemeFromImage(productId, image);
    this.themes[productId] = theme;

    const product = PRODUCTS.find((p) => p.id === productId);
    if (product) {
      product.themeColor = theme.status === 'unresolved' ? null : theme.primaryHex;
    }

    if (theme.status === 'unresolved') {
      console.warn(
        `[IsabelColorRegistry] Unresolved packaging color for "${productId}": ${theme.error ?? 'unknown error'}`,
      );
    } else {
      this.persistToSession();
    }

    this.notify();
    return theme;
  }

  markUnresolved(productId: string, reason: string): ProductTheme {
    const theme = createNeutralTheme(productId, 'unresolved', reason);
    this.themes[productId] = theme;
    console.warn(`[IsabelColorRegistry] Unresolved packaging color for "${productId}": ${reason}`);
    this.notify();
    return theme;
  }

  subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const productColorRegistry = new ProductColorRegistry();

/** Apply the active product's extracted theme tokens to :root */
export function commitActiveThemeCssVars(theme: ProductTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--flav', theme.primaryHex);
  root.style.setProperty('--flav-light', theme.lightHex);
  root.style.setProperty('--flav-dark', theme.darkHex);
  root.style.setProperty('--flav-fg', theme.foregroundHex);
  root.style.setProperty('--flav-glow', theme.glowColor);
}
