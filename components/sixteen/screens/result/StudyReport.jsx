'use client';
import { Button, Card, Icon, List, ListRow, Metric, Page, PageHeader, ScoreEyes, Section } from '@/components/sixteen';
import { useProfile } from '@/components/sixteen/session/ProfileContext';
import { useStudy } from '@/components/sixteen/session/useStudy';
import { combineEstimates } from '@/lib/study/estimate.mjs';
import { tallyMisses } from '@/lib/study/misses.mjs';
import { nextStudyDay, studyOf } from '@/lib/study/profile.mjs';
import { rankSkills } from '@/lib/study/skills.mjs';
import { skillLabel } from '@/lib/cb/skills';
import { QuestionList } from './QuestionList';
import { SECTION_LABEL, formatDuration, tally } from './format';
import s from './StudyReport.module.css';

// StudyReport — what a mixed set showed, and the one thing to do next. The
// starting check gives a rough range and first priorities; today's session
// gives a count, the reasons behind the misses, and when to come back.

const TOP_SKILLS = 4;

export function StudyReport({ go, session }) {
  const r = session.result;
  const isCheck = session.config?.study === 'check';
  const review = r.review.map((item) => ({ ...item, moduleLabel: SECTION_LABEL[item.question.section] }));
  const leave = (then) => { session.reset(); then(); };
  const home = <Button variant="secondary" onClick={() => leave(() => go('dashboard'))}>Back to Home</Button>;

  return (
    <Page>
      {isCheck
        ? <CheckResult r={r} leave={leave} home={home} go={go} />
        : <TodayResult r={r} responses={session.responses} home={home} />}
      <Section title="Questions" description="Open the ones you missed and say why. It takes a second and shows you what to change.">
        <QuestionList review={review} savedIds={r.savedIds} />
      </Section>
    </Page>
  );
}

function CheckResult({ r, leave, home, go }) {
  const { profile } = useProfile();
  const { startToday } = useStudy(go);
  const { rw, math } = r.estimates ?? {};
  const total = combineEstimates(rw, math);
  const now = new Date().toISOString();
  const answers = r.review.map((i) => ({ section: i.question.section, skill: i.question.skill, isCorrect: i.isCorrect, at: now }));
  const top = rankSkills(answers, { rw: rw?.mid ?? null, math: math?.mid ?? null }).slice(0, TOP_SKILLS);
  const { minutes } = studyOf(profile);

  return (
    <>
      <PageHeader
        title="Here’s your starting point"
        subtitle={total
          ? 'Sixteen questions can only give a rough range. It gets sharper after a full practice test.'
          : 'Answer some questions in both halves to get a score range. You can start practicing without one.'}
        actions={<>{home}<Button onClick={() => leave(() => startToday(minutes))}>Start your first session</Button></>}
      />
      {total && (
        <Card padding="lg" className={s.check}>
          <ScoreEyes rw={rw.mid} math={math.mid} size={112} />
          <Metric size="lg" label="Rough score range" value={`${total.low}–${total.high}`} hint={`Reading & Writing ${rw.low}–${rw.high} · Math ${math.low}–${math.high}`} />
        </Card>
      )}
      <Section title="Where your points are" description="Skills that come up often and that you haven’t nailed yet. Your sessions start with these.">
        <List>
          {top.map((k) => (
            <ListRow
              key={k.skill}
              title={skillLabel(k.skill)}
              subtitle={`${SECTION_LABEL[k.section]} · about ${k.perTest} ${k.perTest === 1 ? 'question' : 'questions'} per test`}
              onClick={() => leave(() => go('guides', { skill: k.skill }))}
            />
          ))}
        </List>
      </Section>
    </>
  );
}

function TodayResult({ r, responses, home }) {
  const { profile } = useProfile();
  const { days } = studyOf(profile);
  const counts = tally(r.review);
  const reasons = tallyMisses(r.review.map((i) => responses[i.question.id]?.missReason));
  const back = counts.incorrect + r.review.filter((i) => i.isCorrect && responses[i.question.id]?.guessed).length;
  const time = formatDuration(r.elapsedMs || null);

  return (
    <>
      <PageHeader title="Done for today" subtitle={`Your next session is ${nextStudyDay(days)}.`} actions={home} />
      <Card padding="lg" className={s.today}>
        <Metric size="lg" label="Right first time" value={r.correct} unit={`/ ${r.total}`} />
        <Metric label="Coming back in Review" value={back} hint={back ? 'Spaced to fit your test date' : 'Nothing to redo'} />
        {time && <Metric label="Time" value={time} />}
      </Card>
      {reasons[0] && (
        <Card padding="lg" className={s.reason}>
          <Icon name="lightbulb" size={20} />
          <div>
            <p className={s.reasonTitle}>Most common reason today: {reasons[0].label.toLowerCase()}</p>
            <p className={s.reasonBody}>{reasons[0].fix}</p>
          </div>
        </Card>
      )}
    </>
  );
}
