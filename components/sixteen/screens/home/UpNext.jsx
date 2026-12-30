'use client';
import { Button, Card, Icon, SegmentedControl } from '@/components/sixteen';
import { SESSION_MINUTES } from '@/lib/study/compose.mjs';
import s from './Home.module.css';

const MAX_MORE = 3;

// The one thing to look at on Home: the recommended next step with a single
// primary action, and the lower-priority steps as quiet rows under it.
export function UpNext({ steps, minutes, onMinutes }) {
  const [primary, ...rest] = steps;
  if (!primary) return null;
  const more = rest.filter((st) => st.chip).slice(0, MAX_MORE);

  return (
    <Card padding="none" className={s.next}>
      <div className={s.nextMain}>
        <p className={s.label}>Up next</p>
        <h2 className={s.nextTitle}>{primary.title}</h2>
        {primary.body && <p className={s.nextBody}>{primary.body}</p>}
        {primary.picksMinutes && (
          <div className={s.minutes}>
            <SegmentedControl label="Session length" value={minutes} onChange={onMinutes} options={SESSION_MINUTES.map((m) => ({ value: m, label: `${m} min` }))} />
          </div>
        )}
        <div className={s.nextActions}>
          <Button size="lg" onClick={primary.run}>{primary.cta}</Button>
          {primary.secondary && (
            <Button variant="ghost" size="lg" onClick={primary.secondary.run}>{primary.secondary.label}</Button>
          )}
        </div>
      </div>
      {more.length > 0 && (
        <ul className={s.more} aria-label="Also waiting">
          {more.map((step) => (
            <li key={step.key}>
              <button type="button" className={s.moreRow} onClick={step.run}>
                <Icon name={step.icon} size={17} className={s.moreIcon} />
                <span className={s.moreText}>{step.chip}</span>
                <Icon name="chevron-right" size={16} className={s.moreChev} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
