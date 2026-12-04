/**
 * Reference-counted body scroll lock manager so CinematicIntro, LabelViewerModal,
 * and CartDrawer never clobber each other's overflow state.
 */
const activeLocks = new Set<string>();
const listeners = new Set<(locked: boolean) => void>();

function applyBodyOverflow(): void {
  if (typeof document === 'undefined') return;
  const locked = activeLocks.size > 0;
  document.documentElement.style.overflow = locked ? 'hidden' : '';
  document.body.style.overflow = locked ? 'hidden' : '';
  for (const listener of listeners) {
    listener(locked);
  }
}

export function acquireScrollLock(ownerId: string): void {
  if (activeLocks.has(ownerId)) return;
  activeLocks.add(ownerId);
  applyBodyOverflow();
}

export function releaseScrollLock(ownerId: string): void {
  if (!activeLocks.has(ownerId)) return;
  activeLocks.delete(ownerId);
  applyBodyOverflow();
}

export function isScrollLocked(): boolean {
  return activeLocks.size > 0;
}

export function subscribeScrollLock(
  listener: (locked: boolean) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
