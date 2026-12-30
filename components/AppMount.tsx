"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { Ring } from "@/components/sixteen/stats/Ring";
import { PracticeSessionProvider } from "@/components/sixteen/session/SessionContext";
import { ProfileProvider, useProfile } from "@/components/sixteen/session/ProfileContext";
import s from "./AppMount.module.css";

// Desktop auto-update toast — inert in a plain browser.
const UpdatePopup = dynamic(() => import("@/components/sixteen/updates/UpdatePopup"), {
  ssr: false,
});

// The Sixteen app is a stateful client SPA. Render it client-only — there's no
// SSR benefit and it sidesteps window/document access during server render.
const SixteenApp = dynamic(() => import("@/components/sixteen/SixteenApp"), {
  ssr: false,
});

function Gate() {
  const { loading } = useProfile();
  if (loading) {
    return (
      <div role="status" aria-label="Loading Strix" className={s.splash}>
        {[0, 1].map((eye) => (
          <Ring key={eye} pct={100} size={56} stroke={6}>
            <span className={s.pupil} />
          </Ring>
        ))}
      </div>
    );
  }
  return <SixteenApp />;
}

export default function AppMount() {
  useEffect(() => {
    const w = window as unknown as { strix?: { isDesktop?: boolean } };
    if (w.strix?.isDesktop) {
      document.documentElement.classList.add("desktop");
    }
  }, []);

  return (
    <ProfileProvider>
      <PracticeSessionProvider>
        <Gate />
        <UpdatePopup />
      </PracticeSessionProvider>
    </ProfileProvider>
  );
}
