import { MATH_GUIDES } from './guides-math.mjs';
import { RW_GUIDES } from './guides-rw.mjs';

/** The guide for a College Board skill code, or null. @param {string | null | undefined} skill */
export const guideFor = (skill) => (skill ? MATH_GUIDES[skill] ?? RW_GUIDES[skill] ?? null : null);

/** How the test works, for someone who has never seen it. */
export const TEST_BASICS = [
  { title: 'Two halves', body: 'Reading & Writing comes first: 54 questions in 64 minutes. After a 10-minute break, Math: 44 questions in 70 minutes.' },
  { title: 'Each half has two modules', body: 'How you do on the first module decides whether the second is easier or harder. The harder one is the only way to the top scores, so take the first module seriously.' },
  { title: 'Guess when you’re stuck', body: 'Wrong answers cost nothing. Never leave a blank.' },
  { title: 'You can skip around', body: 'Inside a module you can flag a question, move on and come back. Get the ones you know first.' },
  { title: 'Every Math question allows a calculator', body: 'A graphing calculator is built in. Learning to use it well is one of the quickest ways to gain points.' },
  { title: 'Scores run from 400 to 1600', body: 'Each half is worth 200 to 800. Many colleges take your best score from each half, across test dates.' },
];
