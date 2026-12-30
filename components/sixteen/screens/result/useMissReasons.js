'use client';
import React from 'react';

/**
 * Miss reasons for the questions of saved sessions. Kept above the rows, so a
 * row that closes and reopens still shows the pick. Saves go out one at a time.
 * @param {{ rw?: string | null, math?: string | null } | null} savedIds
 */
export function useMissReasons(savedIds) {
  const [picks, setPicks] = React.useState({}); // question id -> { value, failed }
  const queue = React.useRef(Promise.resolve());

  const pick = (question, missReason, before) => {
    const sessionId = savedIds?.[question.section];
    const set = (value, failed) => setPicks((p) => ({ ...p, [question.id]: { value, failed } }));
    set(missReason, false);
    queue.current = queue.current.then(async () => {
      try {
        const res = await fetch(`/api/sessions/${sessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId: question.id, missReason }),
        });
        if (!(await res.json()).success) throw new Error('not saved');
      } catch {
        set(before, true);
      }
    });
  };

  return { picks, pick, canPick: (question) => !!savedIds?.[question?.section] };
}
