"use client";

import { useCallback, useEffect, useState } from "react";
import { NO_MARKS, setMark, type ChatMarks } from "@/lib/chat-marks";

// How often an open page reads the account's pins and projects again, for what another computer changed.
const REFRESH_MS = 30_000;
import { MARKS_EVENT, changeMarks, readLocalMarks, refreshMarks, syncPrefs } from "@/lib/prefs-sync";

// Pinned and archived conversations. Every list re-reads on the same event, so pinning in the rail
// moves the row elsewhere at once; the back office keeps them for the member's other devices.
export function useChatMarks() {
  const [marks, setMarks] = useState<ChatMarks>(NO_MARKS);
  useEffect(() => {
    const sync = () => setMarks(readLocalMarks());
    sync();
    void syncPrefs();
    window.addEventListener(MARKS_EVENT, sync);
    window.addEventListener("storage", sync);
    // Back on the page, and every 30 s while it is shown: what the account's other computer pinned or moved.
    const again = () => {
      if (document.visibilityState === "visible") void syncPrefs().then(refreshMarks);
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    const timer = window.setInterval(again, REFRESH_MS);
    return () => {
      window.removeEventListener(MARKS_EVENT, sync);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
      window.clearInterval(timer);
    };
  }, []);

  // Each change is made again on the account's latest copy before it is sent: another computer's pins stay.
  const mark = useCallback((key: string, kind: "pinned" | "archived", on: boolean) => {
    setMarks(changeMarks((m) => setMark(m, key, kind, on)));
  }, []);

  // Any other change (projects, order of the pinned ones): the same way.
  const update = useCallback((change: (m: ChatMarks) => ChatMarks) => {
    setMarks(changeMarks(change));
  }, []);

  return { marks, mark, update };
}
