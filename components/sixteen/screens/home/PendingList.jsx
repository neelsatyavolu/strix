'use client';
import { Card, EmptyState, Icon, List, ListRow } from '@/components/sixteen';
import { useTutorAssignments } from '@/lib/data/hooks';
import { dueLabel, openAssignments, plural } from './helpers';
import { RowSkeleton } from './HomeSkeleton';
import s from './Home.module.css';

// Tutor's read-only "Up next": what the watched student has waiting, with no
// start/resume actions (rows open the matching read-only screen).
export function PendingList({ studentId, firstName, reviewDue, focus, go }) {
  const { assignments, loading } = useTutorAssignments(studentId);
  const open = openAssignments(assignments);
  const weakest = focus[0];
  const nextDue = open[0] ? dueLabel(open[0].due_at) : null;

  const rows = [
    open.length > 0 && (
      <ListRow
        key="assignments"
        leading={<Icon name="clipboard-list" size={18} />}
        title={`${plural(open.length, 'open assignment')}`}
        subtitle={[open[0].title, nextDue].filter(Boolean).join(' · ')}
        onClick={() => go('plan')}
      />
    ),
    reviewDue > 0 && (
      <ListRow
        key="review"
        leading={<Icon name="repeat" size={18} />}
        title={`${plural(reviewDue, 'question')} due for review`}
        subtitle="Missed questions scheduled to come back"
        onClick={() => go('review')}
      />
    ),
    weakest && (
      <ListRow
        key="focus"
        leading={<Icon name="target" size={18} />}
        title={`Weakest skill: ${weakest.label}`}
        subtitle={`${weakest.accuracy ?? 0}% recent accuracy · ${plural(weakest.attempts, 'question')} answered`}
        onClick={() => go('progress', { tab: weakest.section })}
      />
    ),
  ].filter(Boolean);

  return (
    <Card padding="none" className={s.pending}>
      <h2 className={s.pendingTitle}>Waiting for {firstName}</h2>
      <List plain className={s.pendingRows}>
        {loading && rows.length === 0 ? <RowSkeleton /> : rows.length ? rows : (
          <EmptyState
            compact
            title="Nothing pending"
            body={`${firstName} has no open assignments or reviews due.`}
          />
        )}
      </List>
    </Card>
  );
}
