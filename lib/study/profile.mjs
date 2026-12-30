// The study preferences a student gives in setup. Stored in profiles.defaults.study.

export const LEVELS = [
  { value: 'new', label: 'I’m new to the SAT', hint: 'We’ll show you how it works.' },
  { value: 'some', label: 'I’ve practiced a bit', hint: 'No official score yet.' },
  { value: 'scored', label: 'I have a score', hint: 'SAT, PSAT or a Bluebook practice test.' },
];

export const TIMES = [
  { value: 'morning', label: 'Before school', cue: 'When I finish breakfast', hour: 7 },
  { value: 'afternoon', label: 'After school', cue: 'When I get home from school', hour: 16 },
  { value: 'evening', label: 'After dinner', cue: 'When I finish dinner', hour: 19 },
  { value: 'night', label: 'Before bed', cue: 'When I’ve brushed my teeth', hour: 21 },
];

export const OBSTACLES = [
  { value: 'forget', label: 'I forget', plan: 'When my reminder goes off, I’ll open Strix before anything else.' },
  { value: 'phone', label: 'My phone distracts me', plan: 'When I sit down to study, I’ll put my phone in another room.' },
  { value: 'busy', label: 'I run out of time', plan: 'If my day fills up, I’ll still do a 10-minute session.' },
  { value: 'tired', label: 'I’m too tired', plan: 'If I’m too tired for the full session, I’ll do 10 minutes and stop.' },
  { value: 'stuck', label: 'I get stuck and quit', plan: 'If I miss two in a row, I’ll open the guide and try one more.' },
];

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DEFAULT_STUDY = { level: null, lastScore: null, days: [1, 2, 4, 6], minutes: 20, time: 'evening', obstacle: null, setupAt: null };

/** Saved preferences with defaults filled in. @param {Record<string, any> | null | undefined} profile */
export const studyOf = (profile) => ({ ...DEFAULT_STUDY, ...(profile?.defaults?.study ?? {}) });

/** Has nothing to plan with and hasn't been asked yet. */
export const needsSetup = (profile) => !!profile
  && profile.role !== 'tutor'
  && !profile.defaults?.study?.setupAt
  && profile.target_score == null
  && !profile.test_date;

/** "Mon, Tue and Thu" */
export function dayList(days) {
  const names = [...days].sort((a, b) => a - b).map((d) => DAY_NAMES[d].slice(0, 3));
  if (days.length === 7) return 'Every day';
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The next chosen study day after today: "tomorrow" or a day name. */
export function nextStudyDay(days, from = new Date()) {
  for (let i = 1; i <= 7; i++) {
    const day = (from.getDay() + i) % 7;
    if (days.includes(day)) return i === 1 ? 'tomorrow' : `on ${DAY_NAMES[day]}`;
  }
  return 'tomorrow';
}

/** A target worth aiming for from a known total: far enough to matter, close enough to reach. */
export function suggestTarget(total) {
  if (total == null) return 1200;
  const step = total < 1000 ? 150 : total < 1300 ? 120 : total < 1450 ? 80 : 50;
  return Math.min(1600, Math.round((total + step) / 10) * 10);
}

const pad = (n) => String(n).padStart(2, '0');
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** A weekly calendar reminder for the chosen days, as an .ics file. */
export function reminderIcs({ days, time, minutes }, testDate, now = new Date()) {
  const hour = TIMES.find((t) => t.value === time)?.hour ?? 19;
  let first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
  while (!days.includes(first.getDay()) || first <= now) first = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 1, hour);
  const local = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const until = testDate ? `;UNTIL=${testDate.replaceAll('-', '')}T000000` : '';
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Strix//Study plan//EN', 'BEGIN:VEVENT',
    `UID:strix-study-${now.getTime()}@strixprep.com`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${local(first)}`,
    `DURATION:PT${minutes}M`,
    `RRULE:FREQ=WEEKLY;BYDAY=${[...days].sort((a, b) => a - b).map((d) => BYDAY[d]).join(',')}${until}`,
    `SUMMARY:SAT practice (${minutes} min)`,
    'DESCRIPTION:https://strixprep.com/app',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:SAT practice', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
