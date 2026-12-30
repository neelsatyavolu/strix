'use client';
import React from 'react';
import { Reveal, SegmentedControl, Section, Skeleton } from '@/components/sixteen';
import { cx } from '@/components/sixteen/core/cx';
import { usePracticeSession } from '@/components/sixteen/session/SessionContext';
import { useStats } from '@/lib/data/hooks';
import StartBar from './StartBar';
import s from './Practice.module.css';
import {
  BASE_CATS, COUNT_OPTIONS, DIFFICULTY_OPTIONS, SECTION_LABEL, SECTION_OPTIONS, TIMING_OPTIONS,
  drillMinutes, timingHint, validSection,
} from './practiceConfig';

const DIFF_IDS = new Set(DIFFICULTY_OPTIONS.map((o) => o.value));
const COUNTS = new Set(COUNT_OPTIONS.map((o) => Number(o.value)));

// Drill — pick a section, a topic (or one skill in it), difficulty + count, then start.
export default function DrillTab({ go, initial = {}, readOnly = false, studentId = null, studentName }) {
  const session = usePracticeSession();
  const { stats, loading } = useStats(studentId);
  const [section, setSection] = React.useState(() => validSection(initial.domain));
  const [cat, setCat] = React.useState(initial.category || null);
  const [skill, setSkill] = React.useState(initial.skill || null); // null = every skill in the topic
  const [diff, setDiff] = React.useState(() => (DIFF_IDS.has(initial.difficulty) ? initial.difficulty : 'all'));
  const [count, setCount] = React.useState(() => (COUNTS.has(Number(initial.count)) ? Number(initial.count) : 10));
  const [timed, setTimed] = React.useState('untimed'); // 'untimed' | 'per-q' | 'total'

  const cats = stats?.categories?.[section]?.length ? stats.categories[section] : BASE_CATS[section];
  const selected = cats.find((c) => c.id === cat) || cats[0];
  const selectedSkill = selected.skills.find((sk) => sk.code === skill) || null;
  const statsPending = loading && !stats;

  const start = () => {
    session.start({ section, mode: 'drill', category: selected.id, skill: selectedSkill?.code, difficulty: diff, count, timing: timed });
    go(section === 'math' ? 'math-question' : 'rw-question', { kind: 'drill' });
  };

  const diffWord = diff === 'all' ? '' : `${DIFFICULTY_OPTIONS.find((o) => o.value === diff).label} `;
  const minutes = drillMinutes({ section, count, timing: timed });
  const title = `${count} ${diffWord}questions · ${(selectedSkill || selected).label}`;
  const detail = [
    SECTION_LABEL[section],
    diff === 'all' && 'adaptive difficulty',
    timed === 'untimed' ? 'untimed' : 'timed',
    `~${minutes} min`,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <SegmentedControl
        label="Section"
        options={SECTION_OPTIONS}
        value={section}
        onChange={(v) => { setSection(v); setCat(null); setSkill(null); }}
        className={s.sectionPicker}
      />

      <div className={s.drillGrid}>
        <Section title={readOnly && studentName ? `Topic, with ${studentName}'s accuracy` : 'Topic'}>
          <div role="radiogroup" aria-label="Topic" className={s.options}>
            {cats.map((c) => (
              <div key={c.id} className={cx(s.topic, c.id === selected.id && s.topicOn)}>
                <OptionRow
                  item={c}
                  selected={c.id === selected.id}
                  pending={statsPending}
                  onSelect={() => { setCat(c.id); setSkill(null); }}
                />
                <Reveal open={c.id === selected.id}>
                  <div role="radiogroup" aria-label={`Skill in ${c.label}`} className={s.skills}>
                    <OptionRow
                      item={{ label: 'All skills' }}
                      selected={c.id === selected.id && !selectedSkill}
                      onSelect={() => setSkill(null)}
                      nested
                    />
                    {c.skills.map((sk) => (
                      <OptionRow
                        key={sk.code}
                        item={sk}
                        selected={sk.code === selectedSkill?.code}
                        pending={statsPending}
                        onSelect={() => setSkill(sk.code)}
                        nested
                      />
                    ))}
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Options" className={s.drillOptions}>
          <div className={s.fields}>
            <Field label="Difficulty">
              <SegmentedControl label="Difficulty" options={DIFFICULTY_OPTIONS} value={diff} onChange={setDiff} fullWidth />
            </Field>
            <Field label="Questions">
              <SegmentedControl
                label="Questions"
                options={COUNT_OPTIONS}
                value={String(count)}
                onChange={(v) => setCount(Number(v))}
                fullWidth
              />
            </Field>
            <Field label="Timing" hint={timingHint({ section, count, timing: timed })}>
              <SegmentedControl label="Timing" options={TIMING_OPTIONS} value={timed} onChange={setTimed} fullWidth />
            </Field>
          </div>
        </Section>
      </div>

      <StartBar
        title={title}
        detail={detail}
        label="Start drill"
        onStart={start}
        readOnly={readOnly}
        studentName={studentName}
      />
    </>
  );
}

// One radio row: a topic, or (nested) one skill inside the selected topic.
function OptionRow({ item, selected, pending = false, onSelect, nested = false }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cx(s.option, nested && s.skill)}
    >
      <span className={cx(s.radio, selected && s.radioOn)} aria-hidden="true" />
      <span className={s.optionMain}>
        <span className={s.optionTitle}>{item.label}</span>
        {nested ? null : pending ? (
          <Skeleton width={80} height={10} style={{ marginTop: 4 }} />
        ) : (
          <span className={s.optionSub}>{item.done ? `${item.done} answered` : 'Not practiced yet'}</span>
        )}
      </span>
      {!pending && item.done > 0 && (
        <span className={s.optionMeta}>
          {item.accuracy}%<span className={s.optionMetaUnit}> correct</span>
        </span>
      )}
    </button>
  );
}

function Field({ label, hint, children }) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      {children}
      {hint && <span className={s.fieldHint}>{hint}</span>}
    </div>
  );
}
