// Everything that depends on how far away the test is: which test date, when to
// take practice tests, and how far apart reviews are.

const DAY = 86_400_000;

/** SAT weekend dates from satsuite.collegeboard.org/sat/dates-deadlines, checked
 * 2026-12-30. College Board calls the ones without a deadline "anticipated". */
export const SAT_DATES = [
  { date: '2027-03-06', register: '2027-02-19', late: '2027-02-23' },
  { date: '2027-05-01', register: '2027-04-16', late: '2027-04-20' },
  { date: '2027-06-05', register: '2027-05-21', late: '2027-05-25' },
  { date: '2027-08-28' },
  { date: '2027-09-18' },
  { date: '2027-10-09' },
  { date: '2027-11-06' },
  { date: '2027-12-04' },
  { date: '2028-03-04' },
  { date: '2028-05-06' },
  { date: '2028-06-03' },
];

const pad = (n) => String(n).padStart(2, '0');
/** Local calendar day as YYYY-MM-DD. @param {Date} d */
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Local noon of a YYYY-MM-DD, so adding days never slips across a clock change. */
export const dayDate = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`);
export const addDays = (iso, n) => isoDay(new Date(dayDate(iso).getTime() + n * DAY));
export const daysBetween = (a, b) => Math.round((dayDate(b).getTime() - dayDate(a).getTime()) / DAY);

export const upcomingSatDates = (today, limit = 6) => SAT_DATES.filter((d) => d.date > today).slice(0, limit);

const TEST_EVERY = 14; // days between practice tests
const LAST_TEST_BEFORE = 7; // the last one leaves a week to fix what it shows
const MAX_TESTS = 6;

/**
 * Practice-test days, counted back from the real one so they stay put as days pass.
 * @param {string} today @param {string | null} testDate
 * @param {string | null} [lastTest] day of the latest full practice test
 * @param {string | null} [started] first day of practice: with no test date, the first test comes a week later
 */
export function practiceTestDays(today, testDate, lastTest = null, started = null) {
  if (!testDate) return [lastTest ? later(addDays(lastTest, 21), today) : later(addDays(started ?? today, 7), today)];
  const left = daysBetween(today, testDate);
  if (left < 4) return [];
  if (left < LAST_TEST_BEFORE) {
    return lastTest && daysBetween(lastTest, today) < 7 ? [] : [addDays(testDate, -Math.min(left, 4))];
  }
  const days = [];
  for (let d = addDays(testDate, -LAST_TEST_BEFORE); d >= today && days.length < MAX_TESTS; d = addDays(d, -TEST_EVERY)) {
    days.unshift(d);
  }
  // One just taken covers a day that is nearly here.
  return days.filter((d) => !lastTest || daysBetween(lastTest, d) > 6);
}

const later = (a, b) => (a > b ? a : b);

/**
 * Is a full practice test the best use of today?
 * @param {string} today @param {string | null} testDate @param {string | null} [lastTest] @param {string | null} [started]
 */
export function practiceTestDue(today, testDate, lastTest = null, started = null) {
  const [next] = practiceTestDays(today, testDate, lastTest, started);
  return !!next && next <= today;
}

/** Everything between now and test day, in date order. */
export function roadToTest(today, testDate, lastTest = null) {
  if (!testDate || testDate <= today) return [];
  const known = SAT_DATES.find((d) => d.date === testDate);
  return [
    known?.register && known.register >= today && {
      id: 'register', date: known.register, title: 'Register by this day', body: 'Registration closes at 11:59 p.m. Eastern. Skip this if you already signed up.', link: 'https://mysat.collegeboard.org/',
    },
    ...practiceTestDays(today, testDate, lastTest).map((date, i, all) => ({
      id: `test-${date}`,
      date,
      kind: 'test',
      title: i === all.length - 1 ? 'Last full practice test' : 'Full practice test',
      body: i === all.length - 1 ? 'Then spend the days after it on what you missed.' : 'Two hours and 14 minutes, plus a break. Go over your misses the next day.',
    })),
    addDays(testDate, -5) >= today && {
      id: 'setup', date: addDays(testDate, -5), title: 'Exam setup opens in Bluebook', body: 'Open Bluebook on the device you will bring, finish exam setup and save your admission ticket.',
    },
    addDays(testDate, -1) >= today && {
      id: 'rest', date: addDays(testDate, -1), title: 'A light day', body: 'Ten minutes of review at most. Charge your device, pack your photo ID and go to bed on time.',
    },
    { id: 'sat', date: testDate, kind: 'sat', title: 'SAT', body: 'Bring your charged device, admission ticket, physical photo ID, a pen or pencil and a snack.' },
  ].filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * How much to stretch the review ladder. The best gap between reviews grows with
 * how long the memory has to last (Cepeda et al., 2008), so a close test squeezes
 * the whole ladder in and a distant one spreads it out.
 * @param {number | null} daysLeft
 * @param {number} ladderDays the ladder's own length
 */
export function reviewStretch(daysLeft, ladderDays) {
  if (daysLeft == null || daysLeft <= 0) return 1;
  const squeezed = (daysLeft * 0.8) / ladderDays;
  if (squeezed < 1) return squeezed;
  return Math.min(2, Math.max(1, (daysLeft * 0.3) / ladderDays));
}

/**
 * How many different days had practice in the seven days ending today.
 * @param {string[]} days @param {string} today
 */
export function daysPracticed(days, today) {
  const from = addDays(today, -6);
  return new Set(days.filter((d) => d >= from && d <= today)).size;
}
