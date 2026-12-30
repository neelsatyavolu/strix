'use client';
import { DOMAIN_TO_CATEGORY } from '@/lib/cb/domains';
import { domainForSkill } from '@/lib/cb/skills';
import { useProfile } from './ProfileContext';
import { usePracticeSession } from './SessionContext';

/** Start today's session, the starting check, or a drill on one skill. */
export function useStudy(go) {
  const session = usePracticeSession();
  const { profile } = useProfile();

  return {
    startToday: (minutes) => {
      session.start({ study: 'today', section: 'rw', mode: 'drill', minutes, timing: 'untimed' });
      go('rw-question', { kind: 'drill' });
    },
    startCheck: (known = profile?.defaults?.study?.lastScore ?? null) => {
      session.start({ study: 'check', section: 'rw', mode: 'check', timing: 'untimed', known });
      go('rw-question', { kind: 'check' });
    },
    practiceSkill: ({ section, skill }) => {
      session.start({ section, mode: 'drill', category: DOMAIN_TO_CATEGORY[domainForSkill(skill)], skill, difficulty: 'all', count: 10, timing: 'untimed' });
      go(section === 'math' ? 'math-question' : 'rw-question', { kind: 'drill' });
    },
  };
}
