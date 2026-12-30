import Image from "next/image";
import {
  House,
  CirclePlay,
  RotateCcw,
  CalendarCheck,
  ChartLine,
  BookA,
  BookOpen,
  MessageCircle,
  ChevronRight,
  Repeat,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ScoreEyes } from "@/components/sixteen/stats/ScoreEyes";
import m from "./AppMock.module.css";

type NavItem = { label: string; icon: LucideIcon; badge?: number; active?: boolean };

const NAV: readonly NavItem[] = [
  { label: "Home", icon: House, active: true },
  { label: "Practice", icon: CirclePlay },
  { label: "Review", icon: RotateCcw, badge: 12 },
  { label: "Plan", icon: CalendarCheck },
  { label: "Progress", icon: ChartLine },
];
const TOOLS: readonly NavItem[] = [
  { label: "Guides", icon: BookOpen },
  { label: "Vocabulary", icon: BookA },
  { label: "Tutor", icon: MessageCircle },
];

const NEXT = [
  { icon: Repeat, label: "12 reviews due" },
  { icon: Target, label: "Drill Nonlinear functions" },
] as const;

const FOCUS = [
  { skill: "Boundaries", area: "Reading & Writing", pct: 58, low: true },
  { skill: "Nonlinear functions", area: "Math", pct: 61, low: false },
  { skill: "Inferences", area: "Reading & Writing", pct: 64, low: false },
] as const;

const RECENT = [
  { title: "Math section", when: "Yesterday · 44 questions · Score 700", pct: 86 },
  { title: "Transitions", when: "2 days ago · 10 questions", pct: 90 },
  { title: "Review", when: "3 days ago · 12 questions", pct: 83 },
] as const;

function NavRow({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <div className={`${m.item} ${item.active ? m.itemActive : ""}`}>
      <Icon />
      <span>{item.label}</span>
      {item.badge != null && <span className={m.badge}>{item.badge}</span>}
    </div>
  );
}

export function TrafficLights() {
  return (
    <span className={m.traffic}>
      <i className={m.red} />
      <i className={m.yellow} />
      <i className={m.green} />
    </span>
  );
}

function Sidebar() {
  return (
    <div className={m.sidebar}>
      <TrafficLights />
      <div className={m.brandRow}>
        <Image src="/assets/app-icon.svg" alt="" width={22} height={22} />
        Strix
      </div>
      <div className={m.group}>
        {NAV.map((it) => (
          <NavRow key={it.label} item={it} />
        ))}
      </div>
      <div className={m.group}>
        <div className={m.groupLabel}>Study tools</div>
        {TOOLS.map((it) => (
          <NavRow key={it.label} item={it} />
        ))}
      </div>
      <div className={m.account}>
        <span className={m.avatar}>MR</span>
        <span className={m.who}>
          Maya Rao
          <small>Target 1500</small>
        </span>
      </div>
    </div>
  );
}

function Dashboard() {
  return (
    <div className={m.content}>
      <div>
        <div className={m.pageTitle}>Good evening, Maya</div>
        <div className={m.pageSub}>24 days until test day</div>
      </div>

      <div className={m.lead}>
        <div className={`${m.card} ${m.upNext}`}>
          <div className={m.caption}>Up next</div>
          <div className={m.cardTitle}>Finish your Boundaries drill</div>
          <div className={m.cardSub}>Reading &amp; Writing · 6 of 10 answered</div>
          <span className={m.btnPrimary}>Resume</span>
          <div className={m.next}>
            {NEXT.map(({ icon: Icon, label }) => (
              <span key={label}>
                <Icon />
                {label}
                <ChevronRight />
              </span>
            ))}
          </div>
        </div>

        <div className={`${m.card} ${m.score}`}>
          <div className={m.caption}>Estimated score</div>
          <div className={m.metric}>
            1410 <small>/ 1600</small>
          </div>
          <ScoreEyes rw={710} math={700} size={108} />
        </div>
      </div>

      <div className={m.pair}>
        <div>
          <div className={m.heading}>Worth the most points</div>
          <div className={m.list}>
            {FOCUS.map((f) => (
              <div key={f.skill} className={m.row}>
                <span className={m.rowText}>
                  {f.skill}
                  <small>{f.area}</small>
                </span>
                <span className={f.low ? m.low : m.value}>{f.pct}%</span>
                <span className={m.btnSecondary}>Practice</span>
              </div>
            ))}
          </div>
        </div>
        <div className={m.recent}>
          <div className={m.heading}>Recent activity</div>
          <div className={m.list}>
            {RECENT.map((r) => (
              <div key={r.title} className={m.row}>
                <span className={m.rowText}>
                  {r.title}
                  <small>{r.when}</small>
                </span>
                <span className={m.high}>{r.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// The hero product shot: the new Strix app window (tinted sidebar, toolbar,
// Home dashboard), built in HTML/CSS so it stays crisp and theme-aware.
export default function AppWindowMock() {
  return (
    <div
      className={m.window}
      role="img"
      aria-label="The Strix app: a sidebar with Home, Practice, Review, Plan, Progress, Guides, Vocabulary and Tutor, and a Home screen showing the next drill to resume, an estimated score of 1410, and the skills to focus on."
    >
      <Sidebar />
      <div className={m.main}>
        <div className={m.toolbar}>
          <TrafficLights />
        </div>
        <Dashboard />
      </div>
    </div>
  );
}
