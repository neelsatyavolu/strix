'use client';
import { Card, List, Section, Skeleton } from '@/components/sixteen';
import s from './Home.module.css';

export function RowSkeleton() {
  return (
    <div className={s.skelRow}>
      <div className={s.skelStack}>
        <Skeleton width="55%" height={14} />
        <Skeleton width="35%" height={12} />
      </div>
      <Skeleton width={36} height={14} />
    </div>
  );
}

// Loading placeholder shaped like the Home layout.
export function HomeSkeleton() {
  return (
    <div className={s.layout} aria-busy="true" aria-label="Loading">
      <div className={s.top}>
        <Card padding="none" className={s.next}>
          <div className={s.nextMain}>
            <Skeleton width={56} height={14} />
            <Skeleton width="60%" height={28} style={{ marginTop: 14 }} />
            <Skeleton width="80%" height={15} style={{ marginTop: 14 }} />
            <Skeleton width={164} height={42} radius="var(--radius-md)" style={{ marginTop: 26 }} />
          </div>
        </Card>
        <Card padding="lg" className={s.score}>
          <Skeleton width={104} height={14} />
          <Skeleton width={140} height={40} />
          <div className={s.skelEyes}>
            <Skeleton width={124} height={124} radius="50%" />
            <Skeleton width={124} height={124} radius="50%" />
          </div>
          <Skeleton width={190} height={12} />
        </Card>
      </div>
      <div className={s.columns}>
        <Section title="Skills to focus on"><List><RowSkeleton /><RowSkeleton /><RowSkeleton /></List></Section>
        <Section title="Recent activity"><List><RowSkeleton /><RowSkeleton /><RowSkeleton /></List></Section>
      </div>
    </div>
  );
}
