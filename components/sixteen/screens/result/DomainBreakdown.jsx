'use client';
import { Card } from '@/components/sixteen';
import { DomainBar } from '@/components/sixteen/stats/DomainBar';
import { SECTION_COLOR } from './format';
import s from './DomainBreakdown.module.css';

/**
 * DomainBreakdown — accuracy per domain: label, a correct-vs-total bar, and
 * the tally. domains: [{ domain, label, correct, total }]
 */
export function DomainBreakdown({ domains = [], section }) {
  const color = SECTION_COLOR[section] || 'var(--text-primary)';
  if (!domains.length) return null;
  return (
    <Card className={s.list}>
      {domains.map((d) => {
        const pct = d.total ? Math.round((d.correct / d.total) * 100) : 0;
        return (
          <div key={d.domain || d.label} className={s.row}>
            <span className={s.label}>{d.label}</span>
            <DomainBar segments={[{ value: pct, label: 'Correct', color }]} total={100} showLegend={false} />
            <span className={s.figures}>
              <span className={s.pct}>{pct}%</span>
              <span className={s.count}>{d.correct} of {d.total}</span>
            </span>
          </div>
        );
      })}
    </Card>
  );
}
