'use client';
import { Button, Card, Cascade, EmptyState, List, Metric, Page, PageHeader, Section, Skeleton } from '@/components/sixteen';
import { cx } from '@/components/sixteen/core/cx';
import { usePracticeSession } from '@/components/sixteen/session/SessionContext';
import { useReviewQueue } from '@/lib/data/hooks';
import { MATH_DOMAINS, RW_DOMAINS } from '@/lib/cb/domains';
import s from './Review.module.css';

// Review — spaced-repetition practice. Each question you've missed comes back on
// a schedule as a new question on the same skill. Runs one section at a time
// because the practice surface is section-specific.

const SECTIONS = [
  { id: 'rw', label: 'Reading & Writing', domains: RW_DOMAINS },
  { id: 'math', label: 'Math', domains: MATH_DOMAINS },
];

function Review({ go, studentId = null, readOnly = false, studentName = null }) {
  const session = usePracticeSession();
  const { queue, loading, reload } = useReviewQueue(studentId);
  const firstName = studentName ? studentName.split(' ')[0] : null;

  const count = queue?.count ?? 0;
  const bySection = queue?.bySection ?? { rw: 0, math: 0 };
  const byDomain = queue?.byDomain ?? [];
  // One primary action: the section with more due.
  const primary = (bySection.math || 0) > (bySection.rw || 0) ? 'math' : 'rw';

  const startReview = (section) => {
    if (readOnly) return;
    session.start({ mode: 'review', section, timing: 'untimed' });
    go(section === 'math' ? 'math-question' : 'rw-question', { kind: 'drill' });
  };

  const subtitle = firstName
    ? `Skills ${firstName} missed come back on a schedule, usually as a new question.`
    : 'Skills you missed come back on a schedule, usually as a new question.';

  let body;
  if (loading && !queue) {
    body = <ReviewSkeleton />;
  } else if (!queue) {
    body = (
      <Card className={s.error} role="alert">
        <span>Couldn’t load the review queue.</span>
        <Button variant="secondary" size="sm" onClick={reload}>Try again</Button>
      </Card>
    );
  } else if (count === 0) {
    body = (
      <List>
        <EmptyState
          icon="check-circle-2"
          title="All caught up"
          body={firstName
            ? `Nothing is due for ${firstName} right now. Missed questions show up here when it’s time to see them again.`
            : 'Nothing is due right now. Questions you miss in practice show up here when it’s time to see them again.'}
          action={!readOnly && (
            <Button variant="secondary" onClick={() => go('practice')}>Practice instead</Button>
          )}
        />
      </List>
    );
  } else {
    body = (
      <Section
        title={`${count} due now`}
        description={readOnly ? `${firstName || 'Your student'} starts these from their own Review page.` : 'Review one section at a time.'}
      >
        <Cascade className={s.grid}>
          {SECTIONS.map((sec) => (
            <SectionQueue
              key={sec.id}
              section={sec}
              due={bySection[sec.id] || 0}
              domains={byDomain.filter((d) => sec.domains[d.domain] != null)}
              primary={sec.id === primary}
              readOnly={readOnly}
              onStart={() => startReview(sec.id)}
            />
          ))}
        </Cascade>
      </Section>
    );
  }

  return (
    <Page>
      <PageHeader
        title="Review"
        subtitle={subtitle}
      />
      {body}
    </Page>
  );
}

function SectionQueue({ section, due, domains, primary, readOnly, onStart }) {
  return (
    <Card padding="lg" className={s.card}>
      <div className={s.cardHead}>
        <span className={cx(s.dot, s[section.id])} aria-hidden="true" />
        <h3 className={s.cardTitle}>{section.label}</h3>
      </div>
      <Metric size="lg" value={due} unit={due === 1 ? 'question due' : 'questions due'} />
      {domains.length > 0 && (
        <ul className={s.domains}>
          {domains.map((d) => (
            <li key={d.domain} className={s.domain}>
              <span className={s.domainLabel}>{d.label}</span>
              <span className={s.domainCount}>{d.count}</span>
            </li>
          ))}
        </ul>
      )}
      {due === 0 ? (
        <p className={s.none}>Nothing due in {section.label}.</p>
      ) : !readOnly && (
        <Button
          variant={primary ? 'primary' : 'secondary'}
          onClick={onStart}
          className={s.start}
        >
          Start review
        </Button>
      )}
    </Card>
  );
}

function ReviewSkeleton() {
  return (
    <div className={s.grid}>
      {[0, 1].map((i) => (
        <Card key={i} padding="lg" className={s.card}>
          <Skeleton width="40%" height={15} />
          <Skeleton width={72} height={44} />
          <Skeleton width="80%" height={12} />
          <Skeleton width="65%" height={12} />
          <Skeleton width={120} height={36} radius="var(--radius-md)" />
        </Card>
      ))}
    </div>
  );
}

export default Review;
