'use client';

import React, { useCallback, useRef, useState, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { useDismissable } from '@/hooks/useDismissable';

export interface ActionDropdownItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger';
}

interface ActionDropdownProps {
  items: ActionDropdownItem[];
  disabled?: boolean;
  triggerClassName?: string;
  menuClassName?: string;
  forceUpwards?: boolean;
}

interface ActionDropdownPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  onDismiss: () => void;
  align?: 'start' | 'end';
  preferUpwards?: boolean;
  gap?: number;
}

const VIEWPORT_MARGIN = 8;
const CLIPPING_OVERFLOW = /^(auto|scroll|hidden|clip|overlay)$/;

/** Float the action panel next to the marked trigger in the same wrapper. */
export function ActionDropdownPanel({
  onDismiss,
  align = 'end',
  preferUpwards = false,
  gap = 8,
  onClick,
  style,
  children,
  ...props
}: ActionDropdownPanelProps) {
  const placeholderRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const dismissRefs = useMemo(() => [triggerRef, menuRef], []);
  const dismissRef = useRef(onDismiss);

  useLayoutEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  const dismiss = useCallback(() => dismissRef.current(), []);
  useDismissable(true, dismiss, dismissRefs, { returnFocusRef: triggerRef, captureEscape: true });

  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    if (!trigger.isConnected || !trigger.getClientRects().length) {
      dismiss();
      return;
    }

    const viewport = window.visualViewport;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const viewportTop = viewport?.offsetTop ?? 0;
    let left = viewportLeft + VIEWPORT_MARGIN;
    let top = viewportTop + VIEWPORT_MARGIN;
    let right = viewportLeft + (viewport?.width ?? document.documentElement.clientWidth) - VIEWPORT_MARGIN;
    let bottom = viewportTop + (viewport?.height ?? document.documentElement.clientHeight) - VIEWPORT_MARGIN;
    let scrollTopBoundary = top;
    let scrollBottomBoundary = bottom;

    for (let ancestor = trigger.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(ancestor);
      const clipsX = CLIPPING_OVERFLOW.test(overflowX);
      const clipsY = CLIPPING_OVERFLOW.test(overflowY);
      if (!clipsX && !clipsY) continue;

      const rect = ancestor.getBoundingClientRect();
      if (clipsX) {
        const edge = rect.left + ancestor.clientLeft;
        left = Math.max(left, edge);
        right = Math.min(right, edge + ancestor.clientWidth);
      }
      if (clipsY) {
        const edge = rect.top + ancestor.clientTop;
        const end = edge + ancestor.clientHeight;
        top = Math.max(top, edge);
        bottom = Math.min(bottom, end);
        if (ancestor.scrollHeight > ancestor.clientHeight) {
          scrollTopBoundary = Math.max(scrollTopBoundary, edge);
          scrollBottomBoundary = Math.min(scrollBottomBoundary, end);
        }
      }
    }

    const anchor = trigger.getBoundingClientRect();
    if (right <= left || bottom <= top || anchor.bottom <= top || anchor.top >= bottom || anchor.right <= left || anchor.left >= right) {
      dismiss();
      return;
    }

    menu.style.maxWidth = `${right - left}px`;
    const width = menu.offsetWidth;
    const height = menu.scrollHeight + menu.offsetHeight - menu.clientHeight;
    let spaceAbove = Math.max(0, anchor.top - gap - top);
    let spaceBelow = Math.max(0, bottom - anchor.bottom - gap);
    if (height > Math.max(spaceAbove, spaceBelow)) {
      // A short table can use surrounding space in its visible scrolling area.
      spaceAbove = Math.max(0, anchor.top - gap - scrollTopBoundary);
      spaceBelow = Math.max(0, scrollBottomBoundary - anchor.bottom - gap);
    }
    const opensUpwards = (preferUpwards && spaceAbove >= height)
      || (spaceBelow < height && (spaceAbove >= height || spaceAbove > spaceBelow));
    const availableHeight = opensUpwards ? spaceAbove : spaceBelow;
    if (!availableHeight) {
      dismiss();
      return;
    }

    const desiredLeft = align === 'start' ? anchor.left : anchor.right - width;
    menu.style.left = `${Math.max(left, Math.min(desiredLeft, right - width))}px`;
    menu.style.maxHeight = `${availableHeight}px`;
    menu.style.top = `${opensUpwards ? anchor.top - gap - menu.offsetHeight : anchor.bottom + gap}px`;
    menu.style.visibility = 'visible';
  }, [align, dismiss, gap, preferUpwards]);

  useLayoutEffect(() => {
    const trigger = placeholderRef.current?.parentElement?.querySelector<HTMLButtonElement>(
      ':scope > [data-action-dropdown-trigger]'
    );
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    triggerRef.current = trigger;
    positionMenu();
    if (menu.style.visibility === 'visible' && trigger.matches(':focus-visible')) {
      menu.querySelector<HTMLElement>('button:not(:disabled), a[href]')?.focus({ preventScroll: true });
    }

    const observer = new ResizeObserver(positionMenu);
    observer.observe(trigger);
    observer.observe(menu);
    for (let ancestor = trigger.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      observer.observe(ancestor);
    }

    const viewport = window.visualViewport;
    window.addEventListener('scroll', positionMenu, true);
    window.addEventListener('resize', positionMenu);
    viewport?.addEventListener('scroll', positionMenu);
    viewport?.addEventListener('resize', positionMenu);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', positionMenu, true);
      window.removeEventListener('resize', positionMenu);
      viewport?.removeEventListener('scroll', positionMenu);
      viewport?.removeEventListener('resize', positionMenu);
      triggerRef.current = null;
    };
  }, [positionMenu]);

  useLayoutEffect(() => {
    positionMenu();
  });

  return (
    <>
      <span ref={placeholderRef} hidden />
      {createPortal(
        <div
          {...props}
          ref={menuRef}
          onClick={(event) => {
            event.stopPropagation();
            onClick?.(event);
          }}
          style={{
            ...style,
            position: 'fixed',
            top: 0,
            left: 0,
            right: 'auto',
            bottom: 'auto',
            margin: 0,
            visibility: 'hidden',
            overflowY: 'auto',
            overscrollBehaviorY: 'contain',
            // Keep entry keyframes while applying measured coordinates immediately.
            transitionProperty: 'none',
            zIndex: 49, // Above workspace controls and below dialogs.
          }}
        >
          {children}
        </div>,
        document.body
      )}
    </>
  );
}

export function ActionDropdown({
  items,
  disabled = false,
  triggerClassName = '',
  menuClassName = '',
  forceUpwards = false,
}: ActionDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = useCallback(() => setIsOpen(false), []);

  const handleItemClick = (item: ActionDropdownItem) => {
    if (!item.disabled) {
      closeMenu();
      item.onClick();
    }
  };

  return (
    <div className="relative inline-block">
      <button
        data-action-dropdown-trigger
        aria-label="More actions"
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${triggerClassName}`}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {isOpen && (
        <ActionDropdownPanel
          onDismiss={closeMenu}
          preferUpwards={forceUpwards}
          className={`w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 ${menuClassName}`}
        >
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              disabled={item.disabled}
              onClick={() => handleItemClick(item)}
              className={`w-full px-4 py-2 text-sm flex items-center gap-2 text-left cursor-pointer transition-colors ${
                item.disabled
                  ? 'opacity-50 cursor-not-allowed'
                  : item.variant === 'danger'
                  ? 'text-red-600 hover:bg-red-50'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </ActionDropdownPanel>
      )}
    </div>
  );
}
