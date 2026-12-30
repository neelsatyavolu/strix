'use client';
import { Card, Section } from '@/components/sixteen';
import { missReason } from '@/lib/study/misses.mjs';
import s from './MissReasons.module.css';

/** MissReasons: how often each reason was picked for a missed question, and what to change. */
export function MissReasons({ misses, readOnly }) {
  if (!misses?.length) return null;
  const total = misses.reduce((sum, m) => sum + m.count, 0);
  const top = missReason(misses[0].value);
  return (
    <Section title={readOnly ? 'Why questions get missed' : 'Why you miss questions'} description={top.fix}>
      <Card padding="lg">
        <dl className={s.rows}>
          {misses.map((m) => (
            <div key={m.value} className={s.row}>
              <dt>{missReason(m.value).label}</dt>
              <span className={s.track} aria-hidden="true"><i style={{ width: `${(m.count / total) * 100}%` }} /></span>
              <dd>{m.count}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </Section>
  );
}
