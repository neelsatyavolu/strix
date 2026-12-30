'use client';
import { Badge, Button, Card, Icon, List, ListRow, Page, PageHeader, Section } from '@/components/sixteen';
import { useProfile } from '@/components/sixteen/session/ProfileContext';
import { useStudy } from '@/components/sixteen/session/useStudy';
import { usePlan } from '@/lib/data/hooks';
import { studyOf } from '@/lib/study/profile.mjs';
import { RoadToTest } from './plan/RoadToTest';
import { SkeletonList } from './plan/AssignmentBits';
import FromYourTutor from './plan/FromYourTutor';
import GoalSummary from './plan/GoalSummary';
import s from './plan/Plan.module.css';

// StudyPlan — "this week", derived from the student's goal, weak areas, recent
// practice, and due reviews, plus the work their tutor assigned. Every item is
// one click away from the exact practice it recommends.

const TASK_ICON = { check: 'compass', today: 'circle-play', test: 'timer', skill: 'target' };

function countdown(days) {
  if (days === 0) return 'test is today';
  if (days === 1) return 'test is tomorrow';
  return `test in ${days} days`;
}

// Header subtitle: the goal in one line, or a nudge to set one.
function goalLine(plan, firstName) {
  const parts = [];
  if (plan.target != null) parts.push(`Aiming for ${plan.target}`);
  if (plan.daysUntilTest != null) parts.push(countdown(plan.daysUntilTest));
  if (parts.length) {
    const line = parts.join(' · ');
    return line.charAt(0).toUpperCase() + line.slice(1);
  }
  return firstName
    ? `${firstName} hasn’t set a goal yet.`
    : 'Set a goal score and test date to shape your plan.';
}

function StudyPlan({ go, studentId = null, readOnly = false, studentName = null, studentProfile = null }) {
  const { profile: ownProfile } = useProfile();
  // When a tutor is viewing, use the watched student's goal + scoped data.
  const profile = studentId ? studentProfile : ownProfile;
  const { startToday, startCheck, practiceSkill } = useStudy(go);
  const { plan, loading } = usePlan(profile, studentId);
  const firstName = studentName ? studentName.split(' ')[0] : null;

  const startTask = (t) => {
    if (t.kind === 'check') startCheck();
    else if (t.kind === 'today') startToday(studyOf(profile).minutes);
    else if (t.kind === 'test') go('practice', { tab: 'full' });
    else practiceSkill(t);
  };

  const { done, goal } = plan.weekProgress;
  const pct = goal ? Math.min(100, (done / goal) * 100) : 0;

  return (
    <Page>
      <PageHeader title={firstName ? `${firstName}’s plan` : 'Plan'} subtitle={goalLine(plan, firstName)} />

      <Section
        title="This week"
        description={firstName
          ? `Built from ${firstName}’s goal, weak spots, and what’s due for review.`
          : 'Built from your goal, weak spots, and what’s due for review.'}
      >
        <Card className={s.progress}>
          <div className={s.progressHead}>
            <span>Days practiced this week</span>
            <span className="tnum">{done} of {goal}</span>
          </div>
          <div className={s.track} role="progressbar" aria-label="Days practiced this week" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={done}>
            <div className={s.fill} style={{ width: `${pct}%` }} />
          </div>
        </Card>

        {loading && plan.tasks.length === 0 ? (
          <SkeletonList rows={3} />
        ) : (
          <List>
            {plan.tasks.map((t, i) => (
              <ListRow
                key={t.id}
                leading={<Icon name={TASK_ICON[t.kind] || 'target'} size={18} />}
                title={
                  <span className={s.titleWithBadge}>
                    {t.title}
                    {t.kind === 'skill' && <Badge variant={t.section}>{t.section === 'rw' ? 'R&W' : 'Math'}</Badge>}
                  </span>
                }
                subtitle={t.reason}
                trailing={!readOnly && (
                  <Button
                    variant={i === 0 ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => startTask(t)}
                  >
                    Start
                  </Button>
                )}
              />
            ))}
          </List>
        )}
      </Section>

      <RoadToTest testDate={plan.testDate} lastTest={plan.lastTest} />

      {/* The signed-in student's own tutor work; a tutor manages it from Plan & assign. */}
      {!studentId && <FromYourTutor go={go} />}

      <GoalSummary plan={plan} go={go} readOnly={readOnly} firstName={firstName} />
    </Page>
  );
}

export default StudyPlan;
