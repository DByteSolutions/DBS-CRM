'use client';

import { useEffect, RefObject } from 'react';

export interface UseDismissableOptions {
  /** Optional ref to return keyboard focus to when dismissed via Escape. */
  returnFocusRef?: RefObject<HTMLElement | null>;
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
  const returnFocusRef = options?.returnFocusRef;

  useEffect(() => {
    if (!isOpen) return;

    const refList = Array.isArray(refs) ? refs : [refs];

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const isInside = refList.some((ref) => ref.current && ref.current.contains(target));
      if (!isInside) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        returnFocusRef?.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, refs, returnFocusRef]);
}
