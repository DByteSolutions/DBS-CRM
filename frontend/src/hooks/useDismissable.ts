'use client';

import { useEffect, RefObject } from 'react';

export interface UseDismissableOptions {
  /** Optional ref to return keyboard focus to when dismissed via Escape. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** Handle Escape before an enclosing dialog can consume it. */
  captureEscape?: boolean;
}

/**
 * Shared dismissal hook for dropdowns, popovers, and floating action menus.
 *
 * - Closes on pointer interaction outside all provided `refs` (capture phase so
 *   clicks on other buttons, links, or dropdown triggers are never swallowed).
 * - Closes on `Escape` (stopping propagation so parent modals stay open) and
 *   optionally returns focus to `returnFocusRef`.
 */
export function useDismissable(
  isOpen: boolean,
  onClose: () => void,
  refs: RefObject<HTMLElement | null> | Array<RefObject<HTMLElement | null>>,
  options?: UseDismissableOptions
): void {
  const { returnFocusRef, captureEscape = false } = options ?? {};

  useEffect(() => {
    if (!isOpen) return;

    const refList = Array.isArray(refs) ? refs : [refs];

    const handlePointerDown = (event: PointerEvent) => {
      const path = event.composedPath();
      const isInside = refList.some((ref) => ref.current && path.includes(ref.current));
      if (!isInside) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        returnFocusRef?.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown, captureEscape);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, captureEscape);
    };
  }, [isOpen, onClose, refs, returnFocusRef, captureEscape]);
}
