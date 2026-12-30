'use client';
import { Button, Card, ScoreEyes } from '@/components/sixteen';
import { totalDelta } from './helpers';
import s from './Home.module.css';

const MISSING = { rw: 'Reading & Writing', math: 'Math' };

function note(scores, check, { readOnly, firstName }) {
  if (check) return 'A rough range from the starting check. A full practice test makes it sharper.';
  const missing = ['rw', 'math'].filter((id) => scores[id] == null);
  if (missing.length === 0) return `From ${readOnly ? `${firstName}'s` : 'your'} latest full sections.`;
  if (missing.length === 2) {
    return readOnly
      ? `${firstName} gets an estimate after a full section in each subject.`
      : 'The starting check gives you a rough range. A full practice test gives you a score.';
  }
  return `A full ${MISSING[missing[0]]} section completes the total.`;
}

// Where the student stands: the two section estimates as two eyes, and the total.
export function ScoreCard({ stats, readOnly, firstName, go }) {
  const scores = stats?.scores || { rw: null, math: null, total: null };
  // The starting check stands in until there's a score from a full section.
  const check = scores.rw == null && scores.math == null ? stats?.check ?? null : null;
  const delta = totalDelta(stats);
  // With neither score, "Up next" already offers a full section.
  const canStart = !readOnly && (scores.rw == null) !== (scores.math == null);

  return (
    <Card padding="lg" className={s.score}>
      <h2 className={s.label}>Estimated score</h2>
      <p className={s.total}>
        {check?.total ? <span className={s.totalValue}>{check.total.low}–{check.total.high}</span> : scores.total == null ? <span className={s.totalNone}>No total yet</span> : (
          <>
            <span className={s.totalValue}>{scores.total}</span>
            <span className={s.totalMax}>/ 1600</span>
            {!!delta && <span className={delta > 0 ? s.up : s.down}>{delta > 0 ? `+${delta}` : delta}</span>}
          </>
        )}
      </p>
      <ScoreEyes rw={scores.rw ?? check?.rw?.mid} math={scores.math ?? check?.math?.mid} />
      <p className={s.scoreNote}>{note(scores, check, { readOnly, firstName })}</p>
      {canStart && (
        <Button variant="secondary" size="sm" onClick={() => go('practice', { tab: 'full' })}>Take a full section</Button>
      )}
    </Card>
  );
}
