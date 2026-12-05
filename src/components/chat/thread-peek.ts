"use client";

import { apiFetch } from "@/lib/api";
import { sessionPath } from "@/lib/api-paths";
import { profileQuery } from "@/lib/profile-id";
import type { SessionDetail } from "@/lib/types";

/** A thread's last answer: what a proposal's notification says it brings up. */
export async function lastAnswer(agentId: string, profile: string | null, sessionId: string): Promise<string> {
  const res = await apiFetch<SessionDetail>(sessionPath(agentId, sessionId, profileQuery(profile)));
  return [...(res.history ?? [])].reverse().find((m) => m.role === "assistant" && m.content.trim())?.content ?? "";
}
