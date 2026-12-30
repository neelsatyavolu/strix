'use client';
import { Button, List, ListRow, Page, PageHeader, Section, Card } from '@/components/sixteen';
import { GuideBody } from '@/components/sixteen/study/Guide';
import { useStudy } from '@/components/sixteen/session/useStudy';
import { useStats } from '@/lib/data/hooks';
import { MATH_DOMAINS, RW_DOMAINS } from '@/lib/cb/domains';
import { SKILLS, domainForSkill, skillLabel } from '@/lib/cb/skills';
import { TEST_BASICS } from '@/lib/study/guides.mjs';
import { SKILL_SHARE, questionsPerTest } from '@/lib/study/skills.mjs';
import s from './Guides.module.css';

// Guides — how the SAT works, and a one-minute method for each skill on it.

const DOMAINS = [
  ...Object.entries(RW_DOMAINS).map(([code, label]) => ({ code, label, section: 'rw' })),
  ...Object.entries(MATH_DOMAINS).map(([code, label]) => ({ code, label, section: 'math' })),
];
const sectionOf = (skill) => (domainForSkill(skill) in RW_DOMAINS ? 'rw' : 'math');

function perTest(section, skill) {
  if (!SKILL_SHARE[section][skill]) return 'Rare on the test';
  const n = questionsPerTest(section, skill);
  return `About ${n} ${n === 1 ? 'question' : 'questions'} per test`;
}

export default function Guides({ go, skill = null }) {
  const { stats } = useStats();
  const { practiceSkill } = useStudy(go);
  const known = Object.fromEntries((stats?.priorities ?? []).map((p) => [p.skill, p]));

  if (skill && skillLabel(skill)) {
    const section = sectionOf(skill);
    return (
      <Page width="narrow">
        <PageHeader
          title={skillLabel(skill)}
          subtitle={perTest(section, skill)}
          actions={<Button onClick={() => practiceSkill({ section, skill })}>Practice this</Button>}
        />
        <Card padding="lg"><GuideBody skill={skill} /></Card>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title="Guides" subtitle="How the test works, and a one-minute method for every skill on it." />
      <Section title="How the SAT works">
        <dl className={s.basics}>
          {TEST_BASICS.map((b) => <div key={b.title}><dt>{b.title}</dt><dd>{b.body}</dd></div>)}
        </dl>
      </Section>
      <div className={s.columns}>
        {['rw', 'math'].map((section) => (
          <div key={section}>
            {DOMAINS.filter((d) => d.section === section).map((d) => (
              <Section key={d.code} title={d.label}>
                <List>
                  {SKILLS[d.code].map((k) => {
                    const p = known[k.code];
                    return (
                      <ListRow
                        key={k.code}
                        title={k.label}
                        subtitle={perTest(section, k.code)}
                        meta={p?.accuracy != null ? `${p.accuracy}%` : null}
                        onClick={() => go('guides', { skill: k.code })}
                      />
                    );
                  })}
                </List>
              </Section>
            ))}
          </div>
        ))}
      </div>
    </Page>
  );
}
