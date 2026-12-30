'use client';
import { Button, EmptyState, List, ListRow, Section } from '@/components/sixteen';
import { SECTION_LABEL, accuracyColor, plural } from './helpers';

// The weakest skills by recent accuracy, each one click from a focused drill.
export function FocusSkills({ focus, readOnly, onPractice }) {
  return (
    <Section title="Skills to focus on">
      <List>
        {focus.length === 0 ? (
          <EmptyState compact title="No weak spots yet" body="Answer a few questions in a topic and the ones that need work show up here." />
        ) : focus.map((f) => {
          const acc = f.accuracy ?? 0;
          return (
            <ListRow
              key={`${f.section}-${f.id}`}
              title={f.label}
              subtitle={`${SECTION_LABEL[f.section]} · ${plural(f.attempts, 'question')}`}
              meta={<span style={{ color: accuracyColor(acc) }}>{acc}%</span>}
              trailing={readOnly ? null : (
                <Button variant="secondary" size="sm" onClick={() => onPractice(f)}>Practice</Button>
              )}
            />
          );
        })}
      </List>
    </Section>
  );
}
