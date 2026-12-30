import { Target, RotateCcw, CalendarCheck, Check } from "lucide-react";
import s from "./Landing.module.css";
import p from "./Practice.module.css";

const STEPS = [
  {
    icon: Target,
    title: "A daily session that fits your time",
    body: "Pick 10, 20, 30 or 45 minutes. You get a mix of the skills worth the most points to you, at a level you can learn from.",
  },
  {
    icon: RotateCcw,
    title: "Mistakes that come back",
    body: "Say why you missed it, then meet the same skill again on a new question. The gaps are spaced to fit your test date.",
  },
  {
    icon: CalendarCheck,
    title: "A plan that starts where you are",
    body: "A 20-minute check gives you a rough score range, and a one-minute guide shows the method for every skill.",
  },
] as const;

const SKILLS = [
  { name: "Boundaries", area: "Reading and Writing", domain: "rw", pct: 58 },
  { name: "Nonlinear functions", area: "Math", domain: "math", pct: 61 },
  { name: "Inferences", area: "Reading and Writing", domain: "rw", pct: 64 },
  { name: "Linear equations", area: "Math", domain: "math", pct: 88 },
] as const;

const WEEK = [
  { day: "M", state: "done" },
  { day: "T", state: "done" },
  { day: "W", state: "done" },
  { day: "T", state: "today" },
  { day: "F", state: "" },
  { day: "S", state: "" },
  { day: "S", state: "" },
] as const;

function dayClass(state: (typeof WEEK)[number]["state"]) {
  if (state === "done") return `${p.day} ${p.dayDone}`;
  if (state === "today") return `${p.day} ${p.dayToday}`;
  return p.day;
}

function PracticeVisual() {
  return (
    <div
      className={p.stage}
      role="img"
      aria-label="Strix practice views: focus skills with accuracy and a Drill button, 12 review questions due today, and this week's plan with three of five days done."
    >
      <div className={p.card}>
        <div className={p.cardHead}>
          <span className={p.title}>Focus skills</span>
          <span className={p.caption}>Accuracy, last 30 days</span>
        </div>
        {SKILLS.map((k) => (
          <div key={k.name} className={p.row}>
            <span className={p.rowText}>
              {k.name}
              <small>{k.area}</small>
            </span>
            <span className={p.meter}>
              <i style={{ width: `${k.pct}%` }} />
            </span>
            <span className={p.value}>{k.pct}%</span>
            <span className={p.drill}>Drill</span>
          </div>
        ))}
      </div>

      <div className={p.pair}>
        <div className={p.card}>
          <div className={p.title}>Review</div>
          <div className={p.bigNum}>12</div>
          <div className={p.caption}>questions due today</div>
        </div>
        <div className={p.card}>
          <div className={p.title}>This week</div>
          <div className={p.week}>
            {WEEK.map((d, i) => (
              <span key={i} className={dayClass(d.state)}>
                {d.state === "done" ? <Check /> : d.day}
              </span>
            ))}
          </div>
          <div className={p.caption}>3 of 5 days done</div>
        </div>
      </div>
    </div>
  );
}

export default function PracticeSection() {
  return (
    <section id="practice" className={s.section} aria-labelledby="practice-title">
      <div className={`${s.wrap} ${s.split}`}>
        <div>
          <h2 id="practice-title" className={s.h2} data-rise>
            Practice that knows what to fix.
          </h2>
          <ul className={s.steps} data-rise="each">
            {STEPS.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon aria-hidden />
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div data-rise>
          <PracticeVisual />
        </div>
      </div>
    </section>
  );
}
