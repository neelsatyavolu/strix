'use client';
import React from 'react';
import { Button, Card, Cascade, Page, PageHeader, Skeleton } from '@/components/sixteen';
import { useStudy } from '@/components/sixteen/session/useStudy';
import { useProfile } from '@/components/sixteen/session/ProfileContext';
import { usePracticeSession } from '@/components/sixteen/session/SessionContext';
import { useStats, useSessions, useReviewQueue, useAssignments } from '@/lib/data/hooks';
import { isoDay, practiceTestDue } from '@/lib/study/pacing.mjs';
import { nextStudyDay, studyOf } from '@/lib/study/profile.mjs';
import { buildSteps } from './home/nextSteps';
import { greeting, openAssignments, plural } from './home/helpers';
import { UpNext } from './home/UpNext';
import { PendingList } from './home/PendingList';
import { ScoreCard } from './home/ScoreCard';
import { FocusSkills } from './home/FocusSkills';
import { RecentActivity } from './home/RecentActivity';
import { HowItWorks } from './home/HowItWorks';
import { HomeSkeleton } from './home/HomeSkeleton';
import s from './home/Home.module.css';

// Home — what to do next (one recommended step) and where the student stands
// (score estimate, weakest skills, recent sessions). A tutor watching a student
// (readOnly) sees the same picture in third person, with no start actions.

const RECENT = 6;

function statusLine(stats, { readOnly, firstName }) {
  const done = stats?.sectionTotals?.overall?.done
    ?? (stats?.sectionTotals?.rw?.done || 0) + (stats?.sectionTotals?.math?.done || 0);
  if (!(stats?.sessionCount > 0)) {
    return readOnly
      ? `${firstName} hasn't practiced yet.`
      : 'Welcome to Strix.';
  }
  const overall = stats.sectionTotals?.overall;
  const acc = overall?.recentAccuracy ?? overall?.accuracy;
  const parts = [`${plural(done, 'question')} answered`];
  if (acc != null) parts.push(`${acc}% recent accuracy`);
  return parts.join(' · ');
}

function Dashboard({ go, studentId = null, readOnly = false, studentName = null }) {
  const { displayName, profile } = useProfile();
  const { startToday, startCheck, practiceSkill } = useStudy(go);
  const study = studyOf(profile);
  const [minutes, setMinutes] = React.useState(study.minutes);
  // When a tutor is watching a student, address the student, not the tutor.
  const firstName = ((studentName || displayName) || '').split(' ')[0] || 'there';

  const session = usePracticeSession();
  const { stats, loading: statsLoading } = useStats(studentId);
  const { sessions, loading: sessionsLoading } = useSessions(200, studentId);
  const { queue: reviewQueue, loading: queueLoading } = useReviewQueue(studentId);
  const { assignments, loading: assignmentsLoading } = useAssignments();
  // Wait for everything that can change the recommended step, so the hero
  // doesn't swap once a slower request lands. (Cached revisits are instant.)
  const loading = statsLoading || queueLoading || (!readOnly && assignmentsLoading);

  const reviewDue = reviewQueue?.count ?? 0;
  const focus = stats?.focus || [];
  const hasData = (stats?.sessionCount || 0) > 0;
  const failed = !statsLoading && !stats;

  // A drill / review / assignment left unfinished can be picked back up (never in
  // a tutor's read-only view — the snapshot belongs to the signed-in account).
  const resumeNow = () => {
    const snap = session.resume();
    if (snap) go(snap.section === 'math' ? 'math-question' : 'rw-question', { kind: 'drill' });
  };

  const dayOf = (sess) => isoDay(new Date(sess.created_at));
  const today = isoDay(new Date());
  const doneToday = sessions.some((x) => x.config?.study === 'today' && dayOf(x) === today);
  const tests = sessions.filter((x) => x.mode === 'mock-full');
  const lastTest = tests[0] ? dayOf(tests[0]) : null;

  const steps = readOnly ? [] : buildSteps(
    {
      resumable: session.resumable,
      assignments: openAssignments(assignments),
      reviewDue,
      hasData,
      scores: stats?.scores,
      // Without stats we can't tell a new student from a failed load: no check.
      isNew: !failed && !hasData && !stats?.check,
      testDue: hasData && practiceTestDue(today, profile?.test_date ?? null, lastTest, sessions.length ? dayOf(sessions[sessions.length - 1]) : null),
      doneToday,
      nextDay: nextStudyDay(study.days),
      minutes,
    },
    { resume: resumeNow, discard: session.discardResumable, startToday, startCheck: () => startCheck(), go },
  );

  const header = (
    <PageHeader
      title={readOnly ? (studentName || 'Student') : `${greeting()}, ${firstName}`}
      subtitle={
        loading ? <Skeleton width={260} height={15} style={{ margin: '4px 0' }} />
          : failed ? null
            : statusLine(stats, { readOnly, firstName })
      }
      actions={readOnly || !hasData ? null : (
        <Button variant="secondary" onClick={() => go('practice')}>
          Start practice
        </Button>
      )}
    />
  );

  if (loading) {
    return <Page>{header}<HomeSkeleton /></Page>;
  }

  const next = readOnly
    ? <PendingList studentId={studentId} firstName={firstName} reviewDue={reviewDue} focus={focus} go={go} />
    : <UpNext steps={steps} minutes={minutes} onMinutes={setMinutes} />;
  const recent = <RecentActivity sessions={sessions.slice(0, RECENT)} loading={sessionsLoading} readOnly={readOnly} firstName={firstName} go={go} />;

  return (
    <Page>
      {header}
      <div className={s.layout}>
        {failed && (
          <Card className={s.error} role="alert">
            <span>{readOnly ? `${firstName}'s` : 'Your'} progress didn&apos;t load.</span>
            <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>Try again</Button>
          </Card>
        )}
        {failed ? next : (
          <Cascade className={s.top} data-reflow>
            {next}
            <ScoreCard stats={stats} readOnly={readOnly} firstName={firstName} go={go} />
          </Cascade>
        )}
        {failed ? recent : !readOnly && !hasData ? <HowItWorks /> : (
          <div className={s.columns} data-reflow>
            <FocusSkills skills={(stats?.priorities ?? []).slice(0, 5)} readOnly={readOnly} onPractice={practiceSkill} />
            {recent}
          </div>
        )}
      </div>
    </Page>
  );
}

export default Dashboard;
