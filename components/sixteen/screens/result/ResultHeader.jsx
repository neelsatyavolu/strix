'use client';
import { Badge, Card, Cascade, Metric, ScoreEyes } from '@/components/sixteen';
import { Ring } from '@/components/sixteen/stats/Ring';
import { AccuracyRing } from '@/components/sixteen/stats/AccuracyRing';
import { SECTION_LABEL } from './format';
import s from './ResultHeader.module.css';

/**
 * ResultHeader — the top of every result / review screen: what this was
 * (section · mode · date), a title, the score, outcome counts, and the
 * next action.
 *
 * score: { value, max?, label, hint?, eyes? } — `max` 800 draws a section score
 *   as one ring; `eyes` ({ rw, math }) adds both rings beside a total; without
 *   `max` it is an accuracy percentage.
 * stats: [{ label, value, color? }]
 */
export function ResultHeader({ section, meta = [], title, subtitle, score, stats = [], actions }) {
  const metaText = meta.filter(Boolean).join(' · ');
  return (
    <header className={s.header}>
      <div className={s.top}>
        <div className={s.text}>
          {(section || metaText) && (
            <div className={s.meta}>
              {section && <Badge variant={section}>{SECTION_LABEL[section]}</Badge>}
              {metaText && <span>{metaText}</span>}
            </div>
          )}
          <h1 className={s.title}>{title}</h1>
          {subtitle && <p className={s.subtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={s.actions}>{actions}</div>}
      </div>

      {(score || stats.length > 0) && (
        <Card padding="lg">
          <Cascade className={s.band}>
            {score && <ScoreBlock score={score} />}
            {stats.length > 0 && (
              <div className={s.stats}>
                {stats.map((st) => (
                  <Metric key={st.label} label={st.label} value={st.value} color={st.color} />
                ))}
              </div>
            )}
          </Cascade>
        </Card>
      )}
    </header>
  );
}

function ScoreBlock({ score }) {
  const { value, max, label, hint, eyes } = score;
  if (eyes) {
    return (
      <div className={s.score}>
        <ScoreEyes rw={eyes.rw} math={eyes.math} size={112} />
        <Metric size="lg" label={label} value={value} unit={`/ ${max}`} hint={hint} />
      </div>
    );
  }
  return (
    <div className={s.score}>
      {max ? (
        <Ring pct={((value - 200) / (max - 200)) * 100} size={104} stroke={9}>
          <span className={s.ringValue}>{value}</span>
        </Ring>
      ) : <AccuracyRing value={value} size={104} stroke={9} />}
      <div className={s.scoreText}>
        <span className={s.scoreLabel}>{label}</span>
        <span className={s.hint}>{hint || (max ? `Out of ${max}` : 'Of the questions answered')}</span>
      </div>
    </div>
  );
}
