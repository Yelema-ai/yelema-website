"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Clock, CornerDownRight, Folder, Radar, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useExpertsContext } from "@/components/experts/ExpertsProvider";
import { useATraiter } from "@/components/a-traiter/ATraiterProvider";
import { toast } from "sonner";
import type { InboxItem } from "@/lib/a-traiter";
import { useActivityState, useNotifications } from "@/components/activity/ActivityProvider";
import { ExpertAvatar } from "@/components/experts/ExpertAvatar";
import { useChatMarks } from "@/components/conversations/useChatMarks";
import { conversationStatus, expertKey, toMs } from "@/lib/activity";
import { projectsOf, type ChatProject } from "@/lib/chat-marks";
import { cleanReply } from "@/lib/chat-errors";
import { proposalLabel } from "@/lib/proposals";
import { runOutcome } from "@/lib/routines";
import { agentTabPath } from "@/lib/expert-tabs";
import { digHome, digMessage, teamProposals, updatesHost } from "@/lib/team-updates";
import type { Expert } from "@/lib/types";
import { DocumentCards } from "@/components/chat/DocumentCards";
import { turnDocs } from "@/lib/drive-links";
import { dayLabel, dig, factBody, factKey, factTitle, projectNamed, setLater, splitAvis, updateFacts, updateSummary } from "@/lib/updates";
import { cn } from "@/lib/utils";
import { frenchSpacing } from "@/lib/voice";
import { useChatContext } from "./ChatProvider";
import { passTexts } from "./thread-peek";
import type { ChatSession } from "./types";
import { useTeamUpdates } from "./useTeamUpdates";

// « Updates »: the proposals as cards, newest first, by day. In Djénéba's space, every Expert's, each card with the
// face and first name of who proposes it, and taking one up opens it in that Expert's space (Leslie, 14/12). « Oui, vas-y » and
// « Creuser » open the proposal's own conversation (filed in the project it names), which joins the list; the card
// stays here as a link to it. « Plus tard » puts it aside at the bottom.

const MAX_CARDS = 40;
// A pass's text, by expert, conversation and last activity: read once, kept in the browser between visits.
const texts = new Map<string, string>();
const KEPT = "yelema.updates.texts.v1";
const KEPT_MAX = 300;
let keptLoaded = false;
// Asked and not back yet: a list that grows while it reads does not ask them again.
const asking = new Set<string>();
const textKey = (r: { expert: { agentId: string }; session: { session_id: string; last_active: number } }) => `${r.expert.agentId}|${r.session.session_id}|${r.session.last_active}`;
function loadKept() {
  if (keptLoaded || typeof window === "undefined") return;
  keptLoaded = true;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEPT) ?? "[]") as [string, string][];
    if (Array.isArray(saved)) for (const [k, v] of saved) if (typeof k === "string" && typeof v === "string") texts.set(k, v);
  } catch {
    // A broken copy is read again from the instance.
  }
}
function saveKept() {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify([...texts].slice(-KEPT_MAX)));
  } catch {
    // Full or refused: the texts stay for this visit.
  }
}
type TextRow = { expert: { agentId: string; profileId: string }; session: { session_id: string; last_active: number } };
/** The passes' texts, one read per space (Leslie, 21/12 : one by one, the cards stayed grey); kept in the browser, so the next visit shows them at once. */
export function useUpdateTexts(rows: readonly TextRow[]): (r: TextRow) => string | undefined {
  const [, setRead] = useState(0);
  const ids = rows.map((r) => `${r.expert.agentId}|${r.session.session_id}|${r.session.last_active}`).join(",");
  useEffect(() => {
    loadKept();
    const spaces = new Map<string, { agentId: string; profile: string; sids: string[] }>();
    for (const r of rows) {
      if (texts.has(textKey(r)) || asking.has(textKey(r))) continue;
      asking.add(textKey(r));
      const k = `${r.expert.agentId}|${r.expert.profileId}`;
      const space = spaces.get(k) ?? { agentId: r.expert.agentId, profile: r.expert.profileId, sids: [] };
      space.sids.push(r.session.session_id);
      spaces.set(k, space);
    }
    const byId = new Map(rows.map((r) => [`${r.expert.agentId}|${r.session.session_id}`, r]));
    void Promise.all(
      [...spaces.values()].map(async ({ agentId, profile, sids }) => {
        const got = await passTexts(agentId, profile, sids).catch(() => ({}) as Record<string, string>);
        // Kept even when the list moved on meanwhile: the next render, which no longer asks them, shows them.
        for (const r of rows) if (sids.includes(r.session.session_id)) asking.delete(textKey(r));
        for (const [sid, text] of Object.entries(got)) {
          const r = byId.get(`${agentId}|${sid}`);
          if (r) texts.set(textKey(r), cleanReply(text));
        }
        saveKept();
        setRead((n) => n + 1);
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  return (r) => texts.get(textKey(r));
}

// A reply chosen on a card, sent once its conversation is open (ChatView takes it).
const queued = new Map<string, string>();
export function takeQueuedReply(sessionId: string): string | null {
  const t = queued.get(sessionId) ?? null;
  queued.delete(sessionId);
  return t;
}
// « Creuser avec Djénéba »: the first message of a new conversation in her space, and the project it goes in.
let queuedNew: { text: string; projectId: string | null } | null = null;
/** From the Updates page: a reply said once its conversation opens, or a new conversation's first message. */
export const queueReply = (sessionId: string, text: string) => void queued.set(sessionId, text);
export const queueNewChat = (next: { text: string; projectId: string | null }) => {
  queuedNew = next;
};
export function takeQueuedNewChat(): { text: string; projectId: string | null } | null {
  const t = queuedNew;
  queuedNew = null;
  return t;
}

// The name the client gave the Expert, its first word: « Aminata », never « Aminata Koné ».
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function UpdatesFeed() {
  const { agentId, profile, sessions, selectSession, startNewChat } = useChatContext();
  const { experts } = useExpertsContext();
  const router = useRouter();
  const activity = useActivityState();
  const { markRead } = useNotifications();
  const { marks, update } = useChatMarks();
  const team = useTeamUpdates(agentId, profile, sessions);
  // The Veilleur's proposals (Leslie, 21/12, A : « ne passe pas par Updates ») are cards here too, for the Experts this
  // Updates gathers; « À traiter » keeps them, and answering one place answers both.
  const aTraiter = useATraiter();
  const veille = useMemo(() => {
    const mine = new Set(team.spaces.map((sp) => `${sp.expert.agentId}|${sp.expert.profileId}`));
    return aTraiter.inbox.groups.flatMap((g) => g.items).filter((i) => i.source === "veilleur" && mine.has(`${i.agentId}|${i.profile}`));
  }, [aTraiter.inbox, team.spaces]);
  type Row = { expert: Expert; session: ChatSession; key: string };
  const rows: Row[] = useMemo(() => teamProposals(team.spaces, marks).slice(0, MAX_CARDS), [team.spaces, marks]);
  const statusOf = (r: Row) => conversationStatus(activity, r.key);
  const here = (e: Expert) => e.agentId === agentId && e.profileId === profile;
  // A proposal opens in its own Expert's space: here, the rail's; another's, its chat on that conversation.
  const goTo = (r: Row) => {
    if (here(r.expert)) selectSession(r.session.session_id);
    else router.push(`${agentTabPath(r.expert.agentId, "chat", r.expert.profileId)}?session=${encodeURIComponent(r.session.session_id)}`);
  };

  const textOf = useUpdateTexts(rows);
  const ids = rows.map((r) => r.key).join(",");

  // Opening Updates reads what is new, as a conversation does; the cards keep their « new » look for this visit.
  const fresh = useRef<Set<string> | null>(null);
  if (fresh.current === null && rows.length) fresh.current = new Set(rows.filter((r) => statusOf(r) === "unread").map((r) => r.key));
  useEffect(() => {
    const keys = rows.filter((r) => statusOf(r) === "unread").map((r) => r.key);
    if (!keys.length) return;
    const t = setTimeout(() => markRead(keys), 1_200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const dug = new Set(marks.dug ?? []);
  const later = new Set(marks.later ?? []);
  // The projects of the proposing Expert's space: a proposal is filed there.
  const projectOf = (r: Row, text: string): ChatProject | null => {
    const projects = projectsOf(marks, expertKey(r.expert.agentId, r.expert.profileId));
    const placed = marks.inProject?.[r.key];
    return (placed && projects.find((p) => p.id === placed)) || projectNamed(proposalLabel(r.session), text, projects);
  };
  // One card per fact of a pass (`---` between them), one per proposal otherwise; a fact has its own key for
  // « Plus tard » and « Oui, vas-y », its conversation stays the pass's.
  type Item = { r: Row; s: ChatSession; index: number; key: string; title: string; text: string | undefined; named: boolean };
  const items: Item[] = rows.flatMap((r) => {
    const s = r.session;
    const text = textOf(r);
    // A pass that, read, says nothing is no card: the listing had not told yet.
    if (text !== undefined && (!text.trim() || runOutcome(text) === "silent")) return [];
    const facts = text === undefined ? [] : updateFacts(text);
    // A pass with one subject is named by what it found, never by its routine (« Balayage des connexions »), unless the
    // engine gave it a title of its own.
    const label = proposalLabel(s);
    const found = text && label === (s.routine ?? "").trim() ? factTitle(text) : "";
    if (facts.length < 2) return [{ r, s, index: -1, key: r.key, title: found || label, text, named: !!found }];
    return facts.map((f, i) => ({ r, s, index: i, key: factKey(r.key, i), title: f.title, text: f.text, named: true }));
  });
  // Taken up with the proposing Expert's key, then opened in its space.
  const take = (it: Item, project: ChatProject | null) =>
    update((m) => {
      const next = dig(m, it.r.key, project?.id);
      return it.index < 0 ? next : dig(next, it.key);
    });
  const open = (it: Item, project: ChatProject | null, reply?: string) => {
    take(it, project);
    if (reply) queued.set(it.s.session_id, reply);
    goTo(it.r);
  };
  // In the team's Updates, a card that names another Expert is dug with Djénéba (Leslie, 14/12): a new conversation
  // here, opened by who proposed what, filed in her project of the same name. Her own cards open as before.
  const host = team.team ? updatesHost(experts) : null;
  const digsHere = (it: Item) => !!host && !here(it.r.expert) && here(host) && digHome(`${it.title}\n${it.text ?? ""}`, it.r.expert, experts, host) === "host";
  const digWithHost = (it: Item, project: ChatProject | null) => {
    take(it, project);
    const mine = project ? projectsOf(marks, expertKey(agentId, profile ?? "")).find((p) => fold(p.name) === fold(project.name)) : undefined;
    queuedNew = { text: digMessage(it.r.expert.displayName, it.title, it.text ?? ""), projectId: mine?.id ?? null };
    startNewChat();
  };

  const veilleKey = (v: InboxItem) => `veille:${v.agentId}/${v.id}`;
  type Entry = { at: number; it: Item; v?: undefined } | { at: number; v: InboxItem; it?: undefined };
  const entries: Entry[] = [
    ...items.filter((it) => !later.has(it.key)).map((it) => ({ at: toMs(it.s.last_active), it })),
    ...veille.filter((v) => !later.has(veilleKey(v))).map((v) => ({ at: v.createdAt, v })),
  ].sort((a, b) => b.at - a.at);
  const aside = [
    ...items.filter((it) => later.has(it.key)).map((it) => ({ key: it.key, title: it.title })),
    ...veille.filter((v) => later.has(veilleKey(v))).map((v) => ({ key: veilleKey(v), title: v.title })),
  ];
  const days: { label: string; entries: Entry[] }[] = [];
  for (const e of entries) {
    const label = dayLabel(e.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.entries.push(e);
    else days.push({ label, entries: [e] });
  }
  const expertOf = (v: InboxItem) => experts.find((e) => e.agentId === v.agentId && e.profileId === v.profile) ?? null;

  // A proposal of the Veilleur: « Oui, vas-y » accepts it (the Expert takes it up, in its conversation), « Creuser »
  // opens its conversation, else starts one here about it; either way it leaves « À traiter » too.
  const veilleCard = (v: InboxItem) => {
    const who = expertOf(v);
    const when = new Date(v.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const accept = async () => {
      if (await aTraiter.close(v, "traite", { decision: "accepte" })) toast.success(who ? `${firstName(who.displayName)} s’en occupe.` : "C’est lancé.");
    };
    const digIn = () => {
      void aTraiter.close(v, "traite");
      if (v.sessionId && who) {
        if (here(who)) selectSession(v.sessionId);
        else router.push(`${agentTabPath(who.agentId, "chat", who.profileId)}?session=${encodeURIComponent(v.sessionId)}`);
        return;
      }
      queuedNew = { text: who && !here(who) ? digMessage(who.displayName, v.title, v.detail ?? "") : `Creusons ce point : « ${v.title} »${v.detail ? `\n\n${v.detail}` : ""}`, projectId: null };
      startNewChat();
    };
    return (
      <article key={veilleKey(v)} data-update-veille={v.id} className="rounded-2xl border border-line bg-surface px-4 py-3.5 sm:px-5">
        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
          {who && (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-ink">
              <ExpertAvatar expert={{ ...who, gateway: null }} size="xs" />
              <span className="truncate">{firstName(who.displayName)}</span>
            </span>
          )}
          <span className="tabular-nums">{when}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-[12px] font-semibold text-ink-2">
            <Radar className="size-3" aria-hidden /> Veille
          </span>
        </div>
        <h3 className="text-[15px] font-bold leading-snug text-ink">{frenchSpacing(v.title)}</h3>
        {v.detail && <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{frenchSpacing(v.detail)}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void accept()} className="inline-flex min-h-9 items-center rounded-full bg-brand px-4 text-[13.5px] font-semibold text-on-brand hover:bg-brand/90">
            Oui, vas-y
          </button>
          <button type="button" onClick={digIn} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-4 text-[13.5px] font-semibold text-ink hover:bg-soft">
            <CornerDownRight className="size-4" aria-hidden /> Creuser
          </button>
          <button type="button" onClick={() => update((m) => setLater(m, veilleKey(v), true))} className="inline-flex min-h-9 items-center rounded-full px-3 text-[13.5px] font-semibold text-ink-3 hover:bg-soft hover:text-ink">
            Plus tard
          </button>
        </div>
      </article>
    );
  };

  if (!rows.length && !veille.length)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-ink-3">
        <span className="grid size-11 place-items-center rounded-[13px] bg-tint text-brand-ink">
          <Sparkles className="size-5" />
        </span>
        <p className="text-[14px]">Rien de nouveau pour l’instant.</p>
      </div>
    );

  const card = (it: Item) => {
    const { s, text, title } = it;
    const project = projectOf(it.r, text ?? "");
    const taken = dug.has(it.key);
    const many = it.index >= 0;
    const withHost = digsHere(it);
    // The work already done shows itself (Leslie, 10/12 : « le livrable quasi prêt, que ça soit plus visuel ») : its first page, then Télécharger.
    const docs = text ? turnDocs(text, []) : [];
    const summary = text === undefined ? null : frenchSpacing(it.named ? factBody(text, title) : updateSummary(text));
    const when = new Date(toMs(s.last_active)).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    return (
      <article
        key={it.key}
        data-update={many ? `${s.session_id}#${it.index}` : s.session_id}
        className={cn(
          "rounded-2xl border bg-surface px-4 py-3.5 sm:px-5",
          taken ? "border-line bg-soft/60" : fresh.current?.has(it.r.key) ? "border-brand/40 shadow-[0_1px_6px_rgba(20,10,60,0.06)]" : "border-line"
        )}
      >
        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
          {team.team && (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-ink" data-update-expert={it.r.expert.profileId}>
              <ExpertAvatar expert={{ ...it.r.expert, gateway: null }} size="xs" />
              <span className="truncate">{firstName(it.r.expert.displayName)}</span>
            </span>
          )}
          <span className="tabular-nums">{when}</span>
          {project && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-soft py-0.5 pl-1 pr-2.5 text-[12px] font-semibold text-ink-2">
              <span className="grid size-4 place-items-center rounded-[5px] text-white" style={{ background: project.color }} aria-hidden>
                <Folder className="size-2.5" />
              </span>
              {project.name}
            </span>
          )}
        </div>
        <h3 className="text-[15px] font-bold leading-snug text-ink">{frenchSpacing(title)}</h3>
        {summary === null ? (
          <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-soft" aria-hidden />
        ) : (
          summary && (() => {
            const { fact, avis } = splitAvis(summary);
            return (
              <>
                {fact && <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{fact}</p>}
                {avis && (
                  <p className="mt-2 rounded-[10px] bg-soft px-3 py-2 text-[14px] leading-relaxed text-ink-2">
                    <span className="font-semibold text-ink">Mon avis :</span> {avis}
                  </p>
                )}
              </>
            );
          })()
        )}
        {docs.length > 0 && <DocumentCards agentId={it.r.expert.agentId} docs={docs} />}
        {taken ? (
          <button
            type="button"
            onClick={() => goTo(it.r)}
            className="mt-3 flex w-full items-center gap-2 rounded-[10px] bg-soft px-3 py-2 text-left text-[13.5px] text-ink-2 hover:bg-soft-2"
          >
            <CornerDownRight className="size-4 shrink-0 text-brand-ink" aria-hidden />
            Suite dans <span className="min-w-0 truncate font-semibold text-brand-ink">{title}</span>
            <ArrowUpRight className="size-4 shrink-0 text-brand-ink" aria-hidden />
          </button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => open(it, project, many ? `Oui, vas-y pour : « ${title} »` : "Oui, vas-y.")} className="inline-flex min-h-9 items-center rounded-full bg-brand px-4 text-[13.5px] font-semibold text-on-brand hover:bg-brand/90">
              Oui, vas-y
            </button>
            <button
              type="button"
              data-dig={withHost ? "host" : "proposer"}
              onClick={() => (withHost ? digWithHost(it, project) : open(it, project, many ? `Creusons ce point : « ${title} »` : undefined))}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-4 text-[13.5px] font-semibold text-ink hover:bg-soft"
            >
              <CornerDownRight className="size-4" aria-hidden /> {withHost && host ? `Creuser avec ${firstName(host.displayName)}` : "Creuser"}
            </button>
            <button
              type="button"
              onClick={() => {
                update((m) => setLater(m, it.key, true));
                markRead([it.r.key]);
              }}
              className="inline-flex min-h-9 items-center rounded-full px-3 text-[13.5px] font-semibold text-ink-3 hover:bg-soft hover:text-ink"
            >
              Plus tard
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-5 sm:px-6">
      {days.map((d) => (
        <section key={d.label} className="flex flex-col gap-3">
          <p className="flex items-center gap-3 text-[12px] text-ink-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{d.label}</p>
          {d.entries.map((e) => (e.it ? card(e.it) : veilleCard(e.v)))}
        </section>
      ))}
      {aside.length > 0 && (
        <section className="mt-2 flex flex-col gap-1.5">
          <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            <Clock className="size-3.5" aria-hidden /> Pour plus tard
          </p>
          {aside.map((it) => (
            <div key={it.key} className="flex min-h-10 items-center gap-2 rounded-[10px] px-2.5 text-[13.5px] text-ink-2 hover:bg-soft">
              <span className="min-w-0 flex-1 truncate">{frenchSpacing(it.title)}</span>
              <button type="button" onClick={() => update((m) => setLater(m, it.key, false))} className="shrink-0 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-brand-ink hover:bg-soft-2">
                Reprendre
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
