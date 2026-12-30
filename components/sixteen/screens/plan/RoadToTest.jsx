'use client';
import { List, ListRow, Section } from '@/components/sixteen';
import { dayDate, isoDay, roadToTest } from '@/lib/study/pacing.mjs';
import s from './Plan.module.css';

const short = (iso) => dayDate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** RoadToTest — the dates that matter between now and test day. */
export function RoadToTest({ testDate, lastTest }) {
  const road = roadToTest(isoDay(new Date()), testDate, lastTest);
  if (!road.length) return null;
  return (
    <Section title="Road to test day" description="Practice tests are two weeks apart, and the last one leaves a week to work on what it shows.">
      <List>
        {road.map((r) => (
          <ListRow
            key={r.id}
            leading={<span className={s.roadDate}>{short(r.date)}</span>}
            title={r.title}
            subtitle={r.link ? <>{r.body} <a href={r.link} target="_blank" rel="noopener noreferrer">College Board</a></> : r.body}
            className={s.roadRow}
          />
        ))}
      </List>
    </Section>
  );
}
