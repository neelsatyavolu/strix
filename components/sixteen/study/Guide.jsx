'use client';
import { DirectionsModal } from '@/components/sixteen/test/QuestionAids';
import { skillLabel } from '@/lib/cb/skills';
import { guideFor } from '@/lib/study/guides.mjs';
import s from './Guide.module.css';

/** GuideBody — the one-minute method for a skill. */
export function GuideBody({ skill }) {
  const g = guideFor(skill);
  if (!g) return null;
  return (
    <div className={s.guide}>
      <p className={s.asks}>{g.asks}</p>
      <div>
        <h3 className={s.head}>How to do it</h3>
        <ol className={s.steps}>{g.steps.map((x) => <li key={x}>{x}</li>)}</ol>
      </div>
      {g.know && (
        <div>
          <h3 className={s.head}>Know this</h3>
          <ul className={s.know}>{g.know.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
      {g.calc && <div><h3 className={s.head}>With the calculator</h3><p>{g.calc}</p></div>}
      <div><h3 className={s.head}>Watch out for</h3><p>{g.trap}</p></div>
      <div className={s.example}>
        <h3 className={s.head}>Example</h3>
        <p className={s.q}>{g.example.q}</p>
        <p>{g.example.a}</p>
      </div>
    </div>
  );
}

/** GuideDialog — the same guide over a question. */
export function GuideDialog({ skill, open, onClose }) {
  return (
    <DirectionsModal open={open} onClose={onClose} title={skillLabel(skill) ?? 'Guide'} closeLabel="Close guide">
      <GuideBody skill={skill} />
    </DirectionsModal>
  );
}
