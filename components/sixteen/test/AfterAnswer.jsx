'use client';
import { MissPicker } from '../study/MissPicker';
import { Reveal } from '../motion';
import c from './chrome.module.css';

/**
 * AfterAnswer — the student's note once a practice question is finished: why
 * they missed it, or that a right answer was a guess (so it comes back).
 */
export function AfterAnswer({ done, missed, response, onNote, onGuide }) {
  return (
    <Reveal open={done} className={c.after}>
      {missed ? (
        <MissPicker value={response.missReason} onPick={(missReason) => onNote({ missReason })} onGuide={onGuide} />
      ) : (
        <button type="button" className={c.linkBtn} aria-pressed={!!response.guessed} onClick={() => onNote({ guessed: !response.guessed })}>
          {response.guessed ? 'Marked as a guess. It’ll come back in Review.' : 'I guessed'}
        </button>
      )}
    </Reveal>
  );
}
