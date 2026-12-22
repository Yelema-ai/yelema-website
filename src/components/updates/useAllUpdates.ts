"use client";

import { useEffect, useMemo, useState } from "react";
import { useExpertsContext } from "@/components/experts/ExpertsProvider";
import { sessionsStore } from "@/lib/sessions-client";
import type { SpaceSessions } from "@/lib/team-updates";
import type { Expert } from "@/lib/types";
import type { ChatSession } from "@/components/chat/types";

// Every Expert's conversations, for the Updates page: what each brought up on its own is read from the tab's sessions
// store (one grouped call per instance), kept live by its events.
export function useAllUpdates(): { experts: Expert[]; spaces: SpaceSessions<Expert, ChatSession>[]; loaded: boolean } {
  const { experts } = useExpertsContext();
  const team = useMemo(() => experts.filter((e) => e.profileId), [experts]);
  const signature = team.map((e) => `${e.agentId}|${e.profileId}`).join(",");
  const [held, setHeld] = useState<Record<string, ChatSession[]>>({});

  useEffect(() => {
    if (!team.length) return;
    let live = true;
    const key = (e: Expert) => `${e.agentId}|${e.profileId}`;
    const put = (e: Expert, list: ChatSession[]) => live && setHeld((h) => (h[key(e)] === list ? h : { ...h, [key(e)]: list }));
    for (const e of team) {
      const got = sessionsStore.get(e.agentId, e.profileId);
      if (got) put(e, got.sessions);
    }
    void Promise.all(team.map((e) => sessionsStore.read(e.agentId, e.profileId, 30_000).then((d) => put(e, d.sessions), () => undefined)));
    const offs = team.map((e) => sessionsStore.subscribe(e.agentId, e.profileId, (d) => put(e, d.sessions)));
    return () => {
      live = false;
      offs.forEach((off) => off());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const spaces = useMemo(() => team.map((e) => ({ expert: e, sessions: held[`${e.agentId}|${e.profileId}`] ?? [] })), [team, held]);
  return { experts: team, spaces, loaded: team.length > 0 && team.every((e) => `${e.agentId}|${e.profileId}` in held) };
}
