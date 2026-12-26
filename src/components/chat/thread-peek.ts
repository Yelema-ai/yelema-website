"use client";

import { apiFetch } from "@/lib/api";
import { sessionPath } from "@/lib/api-paths";
import { profileQuery } from "@/lib/profile-id";
import { passAnswer } from "@/lib/updates";
import type { SessionDetail } from "@/lib/types";

/** A thread's last answer and its name: what a proposal's notification says it brings up, and under which title. */
export async function lastAnswer(agentId: string, profile: string | null, sessionId: string): Promise<{ text: string; title: string | null }> {
  const res = await apiFetch<SessionDetail>(sessionPath(agentId, sessionId, profileQuery(profile)));
  const text = [...(res.history ?? [])].reverse().find((m) => m.role === "assistant" && m.content.trim())?.content ?? "";
  return { text, title: (res as { title?: string | null }).title ?? null };
}

/** What a routine pass brought up, as it said it: later replies in its conversation do not change it. */
export async function passText(agentId: string, profile: string | null, sessionId: string): Promise<string> {
  const res = await apiFetch<SessionDetail>(sessionPath(agentId, sessionId, profileQuery(profile)));
  return passAnswer(res.history ?? []);
}

/** What several routine passes of one space brought up, in one read (Updates' cards). A pass not read is left out. */
export async function passTexts(agentId: string, profile: string | null, sessionIds: readonly string[]): Promise<Record<string, string>> {
  const q = new URLSearchParams({ ids: sessionIds.join(",") });
  if (profile) q.set("profile", profile);
  const res = await apiFetch<{ texts: Record<string, string> }>(`/api/agents/${encodeURIComponent(agentId)}/chat/pass-texts?${q}`);
  return res.texts ?? {};
}
