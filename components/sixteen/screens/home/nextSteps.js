import { CHECK_MINUTES, CHECK_QUESTIONS } from '@/lib/study/compose.mjs';
import { dueLabel, plural, resumableLabel } from './helpers';

const todayBody = (due) => (due > 0
  ? 'Some questions you’ve missed before, mixed with the skills worth the most points to you.'
  : 'A mix of the skills worth the most points to you.');

// Build the student's "Up next" candidates in priority order:
// resume > tutor assignments > practice test due > starting check (new students)
// or today's session > reviews > score estimate > plan.
// The first step becomes the hero; later steps with a `chip` are shown as
// smaller secondary options. `act` supplies the handlers.
export function buildSteps({ resumable, assignments, reviewDue, hasData, isNew, scores, testDue, doneToday, nextDay, minutes }, act) {
  const steps = [];

  if (resumable) {
    steps.push({
      key: 'resume',
      icon: 'rotate-ccw',
      title: 'Pick up where you left off',
      body: `${resumableLabel(resumable)} · ${resumable.answered} of ${resumable.total} answered`,
      cta: 'Resume',
      run: act.resume,
      secondary: { label: 'Discard', run: act.discard },
      chip: 'Resume session',
    });
  }

  if (assignments.length) {
    const first = assignments[0];
    const due = dueLabel(first.due_at);
    const one = assignments.length === 1;
    steps.push({
      key: 'assignments',
      icon: 'clipboard-list',
      title: one ? first.title : `${assignments.length} assignments from your tutor`,
      body: one
        ? [due, 'Assigned by your tutor'].filter(Boolean).join(' · ')
        : `Next up: ${first.title}${due ? ` · ${due.toLowerCase()}` : ''}`,
      cta: one ? 'Open assignment' : 'Open assignments',
      run: () => act.go('plan'),
      chip: plural(assignments.length, 'assignment'),
    });
  }

  if (testDue) {
    steps.push({
      key: 'test',
      icon: 'timer',
      title: 'Take a full practice test today',
      body: 'It’s the best check on what still needs work, and it builds the stamina for test day. About two and a half hours.',
      cta: 'Choose a test',
      run: () => act.go('practice', { tab: 'full' }),
      chip: 'Full practice test due',
    });
  }

  if (isNew) {
    steps.push({
      key: 'check',
      icon: 'compass',
      title: 'Find your starting point',
      body: `${CHECK_QUESTIONS} mixed questions, about ${CHECK_MINUTES} minutes, no timer. You’ll get a rough score range and a first list of skills to work on.`,
      cta: 'Start the check',
      run: act.startCheck,
      secondary: { label: 'Skip to practice', run: () => act.startToday(minutes) },
      chip: 'Take the starting check',
    });
  } else {
    steps.push({
      key: 'today',
      icon: 'circle-play',
      title: doneToday ? 'You’re done for today' : 'Today’s session',
      body: doneToday
        ? `Come back ${nextDay}. Spacing your practice out helps it stick, but there’s more here if you want it.`
        : todayBody(reviewDue),
      cta: doneToday ? 'Do another' : 'Start',
      run: () => act.startToday(minutes),
      picksMinutes: true,
      chip: 'Today’s session',
    });
  }

  if (reviewDue > 0) {
    steps.push({ key: 'review', icon: 'repeat', chip: `${plural(reviewDue, 'review')} due`, run: () => act.go('review') });
  }

  if (hasData && scores?.total == null) {
    const missing = scores?.rw != null ? 'Math' : scores?.math != null ? 'Reading & Writing' : null;
    steps.push({
      key: 'score',
      icon: 'gauge',
      title: missing ? 'Complete your score estimate' : 'Get your score estimate',
      body: missing
        ? `Finish a full ${missing} section to get your total on the 1600 scale.`
        : 'Finish a full Reading & Writing or Math section to see where you would land on the 1600 scale.',
      cta: 'Take a full section',
      run: () => act.go('practice', { tab: 'full' }),
      chip: 'Take a full section',
    });
  }

  // Chip-only: the weekly plan (skipped when assignments already point there).
  if (hasData && !assignments.length) {
    steps.push({ key: 'plan', icon: 'calendar-days', chip: "This week's plan", run: () => act.go('plan') });
  }

  return steps;
}
