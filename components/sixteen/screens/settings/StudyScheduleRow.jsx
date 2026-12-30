'use client';
import { Button, Icon, ListRow } from '@/components/sixteen';
import { useProfile } from '@/components/sixteen/session/ProfileContext';
import { dayList, reminderIcs, studyOf } from '@/lib/study/profile.mjs';

// The study days and minutes from setup, a calendar reminder for them, and a way to change them.
export default function StudyScheduleRow({ go }) {
  const { profile } = useProfile();
  const study = studyOf(profile);

  const download = () => {
    const url = URL.createObjectURL(new Blob([reminderIcs(study, profile?.test_date ?? null)], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'strix-study-plan.ics' });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ListRow
      leading={<Icon name="calendar-check" size={18} />}
      title="Study schedule"
      subtitle={`${dayList(study.days)} · ${study.minutes} minutes`}
      trailing={(
        <>
          <Button variant="ghost" size="sm" onClick={download}>Add to calendar</Button>
          <Button variant="secondary" size="sm" onClick={() => go('setup')}>Change</Button>
        </>
      )}
    />
  );
}
