'use client';
import React from 'react';
import { Button, Icon, Input, SegmentedControl, Slide } from '@/components/sixteen';
import { cx } from '@/components/sixteen/core/cx';
import { Reveal } from '@/components/sixteen/motion';
import { useProfile } from '@/components/sixteen/session/ProfileContext';
import { useStudy } from '@/components/sixteen/session/useStudy';
import { saveStudySetup } from '@/lib/auth/actions';
import { CHECK_MINUTES, CHECK_QUESTIONS, SESSION_MINUTES } from '@/lib/study/compose.mjs';
import { TEST_BASICS } from '@/lib/study/guides.mjs';
import { dayDate, daysBetween, isoDay, upcomingSatDates } from '@/lib/study/pacing.mjs';
import { DAY_NAMES, LEVELS, OBSTACLES, TIMES, dayList, studyOf, suggestTarget } from '@/lib/study/profile.mjs';
import s from './Onboarding.module.css';
import t from './Setup.module.css';

// Setup — the few questions a plan needs, one at a time. Every new student sees
// it once, however they signed up; it can be skipped, and redone from Settings.

const STEPS = ['level', 'date', 'target', 'schedule', 'obstacle', 'ready'];
const OTHER = 'other';
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const AVERAGE_SCORE = 1029; // mean total, class of 2025 (reports.collegeboard.org)

const longDate = (iso) => dayDate(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const validScore = (v) => /^\d{3}$/.test(v) && Number(v) >= 200 && Number(v) <= 800 && Number(v) % 10 === 0;

function initialForm(profile) {
  const study = studyOf(profile);
  const today = isoDay(new Date());
  const date = profile?.test_date && profile.test_date > today ? profile.test_date : null;
  return {
    level: study.level,
    rw: study.lastScore?.rw ? String(study.lastScore.rw) : '',
    math: study.lastScore?.math ? String(study.lastScore.math) : '',
    date: !date ? null : upcomingSatDates(today).some((d) => d.date === date) ? date : OTHER,
    otherDate: date ?? '',
    target: profile?.target_score ?? null,
    days: study.days,
    minutes: study.minutes,
    time: study.time,
    obstacle: study.obstacle,
  };
}

const knownTotal = (f) => (f.level === 'scored' && validScore(f.rw) && validScore(f.math) ? Number(f.rw) + Number(f.math) : null);
const testDateOf = (f) => (f.date === OTHER ? f.otherDate || null : f.date === 'none' ? null : f.date);
const targetOf = (f) => f.target ?? suggestTarget(knownTotal(f));

function toInput(f) {
  return {
    targetScore: targetOf(f),
    testDate: testDateOf(f),
    study: {
      level: f.level,
      lastScore: f.level === 'scored' ? { rw: Number(f.rw), math: Number(f.math) } : null,
      days: f.days,
      minutes: f.minutes,
      time: f.time,
      obstacle: f.obstacle,
    },
  };
}

export default function Setup({ go, onDone }) {
  const { profile, refresh } = useProfile();
  const { startCheck } = useStudy(go);
  const [step, setStep] = React.useState(0);
  const [from, setFrom] = React.useState('right');
  const [form, setForm] = React.useState(() => initialForm(profile));
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const set = (patch) => { setError(''); setForm((f) => ({ ...f, ...patch })); };
  const move = (n) => { setError(''); setFrom(n > step ? 'right' : 'left'); setStep(n); };

  const save = async (input) => {
    setError('');
    setBusy(true);
    const res = await saveStudySetup(input).catch(() => ({ ok: false, error: 'Couldn’t reach Strix. Check your connection and try again.' }));
    setBusy(false);
    if (!res.ok) setError(res.error || 'Couldn’t save your plan. Try again.');
    return res.ok;
  };

  const leave = async (then) => {
    await refresh();
    onDone();
    then();
  };

  const next = async () => {
    const problem = problemWith(STEPS[step], form);
    if (problem) { setError(problem); return; }
    if (STEPS[step] === 'obstacle' && !(await save(toInput(form)))) return;
    move(step + 1);
  };

  // Skipping still records that we asked, so it doesn't come back every visit.
  const skip = async () => { if (await save({ study: {} })) await leave(() => go('dashboard')); };
  const asTutor = async () => { if (await save({ role: 'tutor', study: {} })) await leave(() => go('tutor')); };

  const cur = STEPS[step];
  const first = (profile?.full_name || '').trim().split(' ')[0];
  const shared = { form, set };

  return (
    <div className={s.screen}>
      <div className={cx(s.column, t.column)}>
        <div className={s.dots} role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
          {STEPS.map((id, i) => <span key={id} className={s.dot} data-state={i === step ? 'current' : i < step ? 'done' : undefined} />)}
        </div>
        <Slide id={step} from={from}>
          {cur === 'ready' ? (
            <Ready form={form} first={first} onCheck={() => leave(() => startCheck(toInput(form).study.lastScore))} onHome={() => leave(() => go('dashboard'))} />
          ) : (
            <form className={cx(s.stack, t.stack)} noValidate onSubmit={(e) => { e.preventDefault(); next(); }}>
              {cur === 'level' && <LevelStep {...shared} first={first} />}
              {cur === 'date' && <DateStep {...shared} />}
              {cur === 'target' && <TargetStep {...shared} />}
              {cur === 'schedule' && <ScheduleStep {...shared} />}
              {cur === 'obstacle' && <ObstacleStep {...shared} />}
              {error && <p className={s.fieldError} role="alert">{error}</p>}
              <div className={s.actions}>
                {step > 0 && <Button variant="ghost" size="lg" onClick={() => move(step - 1)} disabled={busy}>Back</Button>}
                <Button type="submit" size="lg" fullWidth loading={busy}>{cur === 'obstacle' ? 'Make my plan' : 'Continue'}</Button>
              </div>
              {step === 0 && (
                <p className={s.switchLine}>
                  <button type="button" className={s.link} onClick={skip} disabled={busy}>Skip for now</button>
                  {' or '}
                  <button type="button" className={s.link} onClick={asTutor} disabled={busy}>I’m a tutor</button>
                </p>
              )}
            </form>
          )}
        </Slide>
      </div>
    </div>
  );
}

function problemWith(step, f) {
  if (step === 'level' && !f.level) return 'Pick the one that fits best.';
  if (step === 'level' && f.level === 'scored' && !(validScore(f.rw) && validScore(f.math))) return 'Each score is between 200 and 800 and ends in 0.';
  if (step === 'date' && !f.date) return 'Pick a date, or choose “Not sure yet”.';
  if (step === 'date' && f.date === OTHER && !(f.otherDate > isoDay(new Date()))) return 'Pick a date after today.';
  if (step === 'schedule' && !f.days.length) return 'Pick at least one day.';
  return '';
}

function Heading({ title, why }) {
  return (
    <div className={s.heading}>
      <h1 className={s.title}>{title}</h1>
      <p className={s.subtitle}>{why}</p>
    </div>
  );
}

function Choices({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className={t.choices}>
      {options.map((o) => (
        <label key={o.value} className={t.choice}>
          <input type="radio" name={label} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className={t.choiceText}>
            <span className={t.choiceLabel}>{o.label}</span>
            {o.hint && <span className={t.choiceHint}>{o.hint}</span>}
          </span>
          <Icon name="check" size={18} className={t.check} />
        </label>
      ))}
    </div>
  );
}

function LevelStep({ form, set, first }) {
  return (
    <>
      <Heading title={first ? `Hi ${first}. Where are you starting?` : 'Where are you starting?'} why="So your first questions are neither too easy nor too hard. This takes about a minute." />
      <Choices label="Starting point" options={LEVELS} value={form.level} onChange={(level) => set({ level, target: null })} />
      <Reveal open={form.level === 'scored'}>
        <div className={t.pair}>
          <ScoreField id="su-rw" label="Reading & Writing" value={form.rw} onChange={(rw) => set({ rw, target: null })} />
          <ScoreField id="su-math" label="Math" value={form.math} onChange={(math) => set({ math, target: null })} />
        </div>
      </Reveal>
    </>
  );
}

function ScoreField({ id, label, value, onChange }) {
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <Input id={id} size="lg" inputMode="numeric" maxLength={3} placeholder="200–800" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </div>
  );
}

function DateStep({ form, set }) {
  const today = isoDay(new Date());
  const options = [
    ...upcomingSatDates(today, 4).map((d) => ({
      value: d.date,
      label: longDate(d.date),
      hint: `${Math.round(daysBetween(today, d.date) / 7)} weeks away`,
    })),
    { value: OTHER, label: 'Another date', hint: 'For example, a school-day SAT.' },
    { value: 'none', label: 'Not sure yet' },
  ];
  return (
    <>
      <Heading title="When’s your SAT?" why="Your reviews and practice tests are spaced to fit the time you have left." />
      <Choices label="Test date" options={options} value={form.date} onChange={(date) => set({ date })} />
      <Reveal open={form.date === OTHER}>
        <div className={s.field}>
          <label htmlFor="su-date" className={s.label}>Test date</label>
          <Input id="su-date" size="lg" type="date" min={today} value={form.otherDate} onChange={(e) => set({ otherDate: e.target.value })} />
        </div>
      </Reveal>
    </>
  );
}

function TargetStep({ form, set }) {
  const known = knownTotal(form);
  const target = targetOf(form);
  const note = known == null
    ? `The average is about ${AVERAGE_SCORE}. Look up the middle range for a college you like and aim for the top of it.`
    : target > known ? `That’s ${target - known} points above your last score.` : 'That’s at or below your last score. Aim a little higher?';
  return (
    <>
      <Heading title="What score do you want?" why="It shows how far you have to go. You can change it any time." />
      <div className={s.targetCard}>
        <div className={s.targetHead}>
          <label htmlFor="su-target" className={s.label}>Target score</label>
          <output htmlFor="su-target" className={s.targetValue}>{target}</output>
        </div>
        <input id="su-target" type="range" min="800" max="1600" step="10" value={target} onChange={(e) => set({ target: Number(e.target.value) })} className={s.range} />
        <div className={s.rangeScale}><span>800</span><span>1600</span></div>
      </div>
      <p className={s.hint}>{note}</p>
    </>
  );
}

function ScheduleStep({ form, set }) {
  const toggle = (d) => set({ days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] });
  return (
    <>
      <Heading title="When will you practice?" why="Short sessions on several days stick better than one long one." />
      <fieldset className={t.group}>
        <legend className={s.label}>Days</legend>
        <div className={t.days}>
          {WEEK.map((d) => (
            <button key={d} type="button" className={t.day} aria-pressed={form.days.includes(d)} aria-label={DAY_NAMES[d]} onClick={() => toggle(d)}>
              {DAY_NAMES[d].slice(0, 2)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className={t.group}>
        <span className={s.label}>Minutes a day</span>
        <SegmentedControl label="Minutes a day" fullWidth value={form.minutes} onChange={(minutes) => set({ minutes })} options={SESSION_MINUTES.map((m) => ({ value: m, label: String(m) }))} />
      </div>
      <div className={t.group}>
        <span className={s.label}>Time of day</span>
        <Choices label="Time of day" options={TIMES} value={form.time} onChange={(time) => set({ time })} />
      </div>
    </>
  );
}

function ObstacleStep({ form, set }) {
  const picked = OBSTACLES.find((o) => o.value === form.obstacle);
  return (
    <>
      <Heading title="What usually gets in the way?" why="Deciding now what you’ll do about it makes you more likely to keep going." />
      <Choices label="What gets in the way" options={OBSTACLES} value={form.obstacle} onChange={(obstacle) => set({ obstacle })} />
      <Reveal open={!!picked}>
        <div className={t.plan}>
          <span className={s.label}>Your plan</span>
          <p>{picked?.plan}</p>
        </div>
      </Reveal>
    </>
  );
}

function Ready({ form, first, onCheck, onHome }) {
  const [busy, setBusy] = React.useState(false);
  const run = (fn) => () => { setBusy(true); fn(); };
  const date = testDateOf(form);
  const time = TIMES.find((x) => x.value === form.time);
  const obstacle = OBSTACLES.find((o) => o.value === form.obstacle);
  return (
    <div className={cx(s.stack, t.stack)}>
      <Heading
        title={first ? `Your plan is ready, ${first}` : 'Your plan is ready'}
        why={`${time.cue}, ${form.minutes} minutes. ${dayList(form.days)}.`}
      />
      <dl className={t.summary}>
        <div><dt>Target</dt><dd>{targetOf(form)}</dd></div>
        <div><dt>Test day</dt><dd>{date ? `${longDate(date)}` : 'Not set'}</dd></div>
        {obstacle && <div><dt>If it gets hard</dt><dd>{obstacle.plan}</dd></div>}
      </dl>
      {form.level === 'new' && (
        <details className={t.basics}>
          <summary>How the SAT works<Icon name="chevron-down" size={16} /></summary>
          <ul>{TEST_BASICS.map((b) => <li key={b.title}><strong>{b.title}</strong>{b.body}</li>)}</ul>
        </details>
      )}
      <div className={t.start}>
        <h2>Start with a {CHECK_MINUTES}-minute check</h2>
        <p>{CHECK_QUESTIONS} mixed questions, no timer. You’ll get a rough score range, and your sessions will start with the skills worth the most points to you.</p>
      </div>
      <div className={t.finish}>
        <Button size="lg" fullWidth onClick={run(onCheck)} loading={busy}>Start the check</Button>
        <Button variant="ghost" size="lg" fullWidth onClick={run(onHome)} disabled={busy}>Go to Home</Button>
      </div>
    </div>
  );
}
