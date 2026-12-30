'use client';
import { Button, List, ListRow, Section } from '@/components/sixteen';
import { SECTION_LABEL } from './helpers';

// The skills worth the most points right now: common on the test, and not solid yet.
export function FocusSkills({ skills, readOnly, onPractice }) {
  return (
    <Section title="Worth the most points">
      <List>
        {skills.map((k) => (
          <ListRow
            key={k.skill}
            title={k.label}
            subtitle={`${SECTION_LABEL[k.section]} · about ${k.perTest} per test`}
            meta={k.accuracy != null ? `${k.accuracy}%` : 'New'}
            trailing={readOnly ? null : (
              <Button variant="secondary" size="sm" onClick={() => onPractice(k)}>Practice</Button>
            )}
          />
        ))}
      </List>
    </Section>
  );
}
