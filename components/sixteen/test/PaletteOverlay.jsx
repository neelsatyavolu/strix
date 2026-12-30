'use client';
import { useModal } from '../core/useModal';
import { usePresence } from '../motion';
import { QuestionPalette } from './QuestionPalette';
import s from './QuestionPalette.module.css';

/** The question palette, growing out of the footer button over a light shade. */
export function PaletteOverlay({ open, onClose, ...palette }) {
  const shown = usePresence(open);

  const ref = useModal(open, onClose);

  if (!shown) return null;
  const leaving = !open || undefined;
  return (
    <>
      <div className={`scrim ${s.shade}`} data-leaving={leaving} onClick={onClose} />
      <div className={s.spot} data-palette={leaving ? undefined : ''}>
        <div ref={ref} className={`pop ${s.pop}`} data-leaving={leaving} inert={!open}>
          <QuestionPalette {...palette} />
        </div>
      </div>
    </>
  );
}
