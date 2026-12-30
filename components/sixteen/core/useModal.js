'use client';
import React from 'react';

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/**
 * Keyboard behavior for a dialog. While `open`: focus starts on its
 * `[data-autofocus]` control, Tab stays inside and Escape calls `onClose`.
 * Afterwards focus goes back to whatever opened it. Returns the dialog's ref.
 */
export function useModal(open, onClose) {
  const ref = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    ref.current?.querySelector('[data-autofocus]')?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, [open]);

  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const items = [...(ref.current?.querySelectorAll(FOCUSABLE) ?? [])];
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement !== edge && ref.current?.contains(document.activeElement)) return;
      e.preventDefault();
      (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return ref;
}
