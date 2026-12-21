"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Clock, CornerDownRight, FileCheck2, Inbox, Loader2, Radar, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useActivityState, useNotifications } from "@/components/activity/ActivityProvider";
import { useATraiter } from "@/components/a-traiter/ATraiterProvider";
import { InboxRow } from "@/components/a-traiter/InboxRow";
import { ApprovalRow, useApprovalFace } from "@/components/approvals/ApprovalRow";
import { DocumentCards } from "@/components/chat/DocumentCards";
import { queueNewChat, queueReply, useUpdateTexts } from "@/components/chat/UpdatesFeed";
import type { ChatSession } from "@/components/chat/types";
import { useChatMarks } from "@/components/conversations/useChatMarks";
import { ExpertAvatar } from "@/components/experts/ExpertAvatar";
import { conversationStatus, toMs } from "@/lib/activity";
import { dueText, SOURCE_LABEL, type InboxItem } from "@/lib/a-traiter";
import { setMark } from "@/lib/chat-marks";
import { turnDocs } from "@/lib/drive-links";
import { agentTabPath } from "@/lib/expert-tabs";
import { relativeFr } from "@/lib/fr-dates";
import { proposalLabel } from "@/lib/proposals";
import { runOutcome } from "@/lib/routines";
import { digHome, digMessage, teamProposals, updatesHost } from "@/lib/team-updates";
import type { Expert } from "@/lib/types";
import { dayLabel, dig, factBody, factKey, factTitle, setLater, splitAvis, updateFacts, updateSummary } from "@/lib/updates";
import { entryKey, inboxSections, readyText, SECTION_LABEL, type InboxEntry, type SectionId } from "@/lib/updates-inbox";
import { cn } from "@/lib/utils";
import { frenchSpacing } from "@/lib/voice";
import { useAllUpdates } from "./useAllUpdates";

// « Updates » (Leslie, 21/12): one menu entry, two tabs, each a list with one line per subject and its detail beside
// it (under it on a phone). Updates first: what the team brought up on its own, each line saying what is already
// made. À traiter second: what waits on the member, what blocks first. Both have « Tout marquer comme lu », and every
// subject has a way to say no.

export type UpdatesTab = "updates" | "a-traiter";

const MAX_LINES = 60;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const hour = (t: number) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const PRIMARY = "inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[14px] font-semibold text-on-brand hover:bg-brand/90";
const SECONDARY = "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-soft";
const QUIET = "inline-flex min-h-10 items-center rounded-full px-3 text-[14px] font-semibold text-ink-3 hover:bg-soft hover:text-ink";
const REFUSE = "inline-flex min-h-10 items-center rounded-full border border-ko/30 px-4 text-[14px] font-semibold text-ko hover:bg-ko-pale";

function MarkAll({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={!count}
      onClick={onClick}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold text-ink-2 hover:bg-soft disabled:opacity-50"
    >
      <Check className="size-4" />
      <span className="max-sm:hidden">Tout marquer comme lu</span>
      <span className="sm:hidden">Tout lu</span>
    </button>
  );
}

function Line({ selected, unread, onClick, icon, avatar, title, who, sub, chip, when, tone }: {
  selected: boolean;
  unread: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  avatar: React.ReactNode;
  title: string;
  who: string;
  sub: string;
  chip?: string | null;
  when: string;
  tone: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-update-line
      className={cn(
        "grid w-full grid-cols-[22px_34px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-line px-3.5 py-2.5 text-left transition-colors sm:px-4",
        selected ? "bg-tint shadow-[inset_3px_0_0_var(--brand)]" : "hover:bg-soft"
      )}
    >
      <span className="grid size-[22px] place-items-center rounded-[7px]" style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }} aria-hidden>
        {icon}
      </span>
      {avatar}
      <span className="min-w-0">
        <span className={cn("block truncate text-[14.5px] text-ink", unread ? "font-bold" : "font-semibold")}>{frenchSpacing(title)}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-ink-3">
          <span className="shrink-0 font-semibold" style={{ color: tone }}>{who}</span>
          {chip && <span className="shrink-0 rounded-md bg-soft-2 px-1.5 text-[12px] font-semibold text-ink">{chip}</span>}
          <span className="min-w-0 truncate">{sub}</span>
        </span>
      </span>
      <span className="flex items-center gap-1.5 text-[12px] tabular-nums text-ink-3">
        {when}
        {unread && <span className="size-2 rounded-full bg-brand" aria-label="Non lu" />}
      </span>
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-ink-3">
      <span className="grid size-11 place-items-center rounded-[13px] bg-tint text-brand-ink">
        <Sparkles className="size-5" />
      </span>
      <p className="text-[14.5px]">{text}</p>
    </div>
  );
}

function Split({ list, detail, open, onBack }: { list: React.ReactNode; detail: React.ReactNode; open: boolean; onBack: () => void }) {
  return (
    <div className="flex min-h-0 flex-1">
      <div className={cn("min-h-0 w-full overflow-y-auto lg:w-[480px] lg:shrink-0 lg:border-r lg:border-line", open && "max-lg:hidden")}>{list}</div>
      <div className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto bg-bg", !open && "max-lg:hidden")}>
        {open && (
          <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1.5 px-4 pt-2 text-[14px] font-semibold text-ink-2 lg:hidden">
            <ArrowLeft className="size-4" /> Retour
          </button>
        )}
        {detail}
      </div>
    </div>
  );
}

// ---------- Updates ----------

type Proposal = { expert: Expert; session: ChatSession; key: string };
type Item = { r: Proposal; index: number; key: string; title: string; text: string | undefined; named: boolean };
type Entry = { key: string; at: number; it: Item; v?: undefined } | { key: string; at: number; v: InboxItem; it?: undefined };
const veilleKey = (v: InboxItem) => `veille:${v.agentId}/${v.id}`;

function UpdatesList() {
  const router = useRouter();
  const { experts, spaces, loaded } = useAllUpdates();
  const activity = useActivityState();
  const { markRead } = useNotifications();
  const { marks, update } = useChatMarks();
  const aTraiter = useATraiter();
  const rows = useMemo(() => teamProposals(spaces, marks).slice(0, MAX_LINES), [spaces, marks]);
  const textOf = useUpdateTexts(rows);
  const [who, setWho] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // The Veilleur's proposals are Updates too (Leslie, 21/12), answered on the instance's list.
  const veille = useMemo(() => aTraiter.inbox.groups.flatMap((g) => g.items).filter((i) => i.source === "veilleur"), [aTraiter.inbox]);

  const archived = new Set(marks.archived);
  const dug = new Set(marks.dug ?? []);
  const later = new Set(marks.later ?? []);
  const items: Item[] = rows
    .flatMap((r) => {
      const text = textOf(r);
      // A pass that, read, says nothing is no line.
      if (text !== undefined && (!text.trim() || runOutcome(text) === "silent")) return [];
      const facts = text === undefined ? [] : updateFacts(text);
      const label = proposalLabel(r.session);
      const found = text && label === (r.session.routine ?? "").trim() ? factTitle(text) : "";
      if (facts.length < 2) return [{ r, index: -1, key: r.key, title: found || label, text, named: !!found }];
      return facts.map((f, i) => ({ r, index: i, key: factKey(r.key, i), title: f.title, text: f.text, named: true }));
    })
    .filter((it) => !archived.has(it.key));
  const expertOf = (agentId: string, profile: string) => experts.find((e) => e.agentId === agentId && e.profileId === profile) ?? null;
  const all: Entry[] = [
    ...items.map((it) => ({ key: it.key, at: toMs(it.r.session.last_active), it })),
    ...veille.filter((v) => !archived.has(veilleKey(v))).map((v) => ({ key: veilleKey(v), at: v.createdAt, v })),
  ].sort((x, y) => y.at - x.at);
  const authorOf = (e: Entry) => (e.it ? `${e.it.r.expert.agentId}|${e.it.r.expert.profileId}` : `${e.v.agentId}|${e.v.profile}`);
  const unread = (e: Entry) => (e.it ? !dug.has(e.key) && conversationStatus(activity, e.it.r.key) === "unread" : !aTraiter.seen.has(e.key));
  const authors = [...new Set(all.map(authorOf))].map((k) => expertOf(k.split("|")[0], k.split("|")[1])).filter((e): e is Expert => !!e);
  const shown = all.filter((e) => !later.has(e.key) && (!who || authorOf(e) === who));
  const aside = all.filter((e) => later.has(e.key));
  const days: { label: string; entries: Entry[] }[] = [];
  for (const e of shown) {
    const label = dayLabel(e.at);
    const last = days[days.length - 1];
    if (last?.label === label) last.entries.push(e);
    else days.push({ label, entries: [e] });
  }
  const unreadOnes = all.filter(unread);
  const readAll = () => {
    markRead([...new Set(unreadOnes.flatMap((e) => (e.it ? [e.it.r.key] : [])))]);
    aTraiter.markSeen(unreadOnes.flatMap((e) => (e.v ? [e.key] : [])));
  };
  const selected = all.find((e) => e.key === open) ?? null;
  const pick = (e: Entry) => {
    setOpen(e.key);
    if (e.it) markRead([e.it.r.key]);
    else aTraiter.markSeen([e.key]);
  };

  const host = updatesHost(experts);
  const goTo = (it: Item, reply?: string) => {
    update((m) => {
      const next = dig(m, it.r.key);
      return it.index < 0 ? next : dig(next, it.key);
    });
    if (reply) queueReply(it.r.session.session_id, reply);
    router.push(`${agentTabPath(it.r.expert.agentId, "chat", it.r.expert.profileId)}?session=${encodeURIComponent(it.r.session.session_id)}`);
  };
  const digIt = (it: Item) => {
    const isHost = !!host && host.agentId === it.r.expert.agentId && host.profileId === it.r.expert.profileId;
    if (host && !isHost && digHome(`${it.title}\n${it.text ?? ""}`, it.r.expert, experts, host) === "host") {
      update((m) => dig(m, it.key));
      queueNewChat({ text: digMessage(it.r.expert.displayName, it.title, it.text ?? ""), projectId: null });
      router.push(agentTabPath(host.agentId, "chat", host.profileId));
      return;
    }
    goTo(it, it.index >= 0 ? `Creusons ce point : « ${it.title} »` : undefined);
  };
  const later_ = (key: string) => {
    update((m) => setLater(m, key, true));
    setOpen(null);
  };
  const refuse = (e: Entry) => {
    setOpen(null);
    if (e.v) {
      void aTraiter.close(e.v, "ignore");
      toast("Refusé : l’Expert n’en fera rien.");
      return;
    }
    update((m) => setMark(m, e.key, "archived", true));
    markRead([e.it.r.key]);
    toast(`Refusé : ${firstName(e.it.r.expert.displayName)} n’en fera rien.`, { action: { label: "Annuler", onClick: () => update((m) => setMark(m, e.key, "archived", false)) } });
  };
  const acceptVeille = async (v: InboxItem) => {
    const w = expertOf(v.agentId, v.profile);
    if (await aTraiter.close(v, "traite", { decision: "accepte" })) {
      setOpen(null);
      toast.success(w ? `${firstName(w.displayName)} s’en occupe.` : "C’est lancé.");
    }
  };
  const digVeille = (v: InboxItem) => {
    const w = expertOf(v.agentId, v.profile);
    void aTraiter.close(v, "traite");
    if (!w) return;
    if (v.sessionId) return router.push(`${agentTabPath(w.agentId, "chat", w.profileId)}?session=${encodeURIComponent(v.sessionId)}`);
    queueNewChat({ text: `Creusons ce point : « ${v.title} »${v.detail ? `\n\n${v.detail}` : ""}`, projectId: null });
    router.push(agentTabPath(w.agentId, "chat", w.profileId));
  };

  const line = (e: Entry) => {
    if (e.v) {
      const w = expertOf(e.v.agentId, e.v.profile);
      return (
        <Line key={e.key} selected={open === e.key} unread={unread(e)} onClick={() => pick(e)} icon={<Radar className="size-3.5" />}
          avatar={w ? <ExpertAvatar expert={{ ...w, gateway: null }} size="sm" /> : <span />} title={e.v.title} who={w ? firstName(w.displayName) : "Veille"}
          sub={e.v.detail?.split("\n")[0] ?? ""} when={hour(e.at)} tone="#0E9AA7" />
      );
    }
    const it = e.it;
    const docs = it.text ? turnDocs(it.text, []) : [];
    const sub = it.text === undefined ? "" : (it.named ? factBody(it.text, it.title) : updateSummary(it.text)).split("\n")[0];
    return (
      <Line key={e.key} selected={open === e.key} unread={unread(e)} onClick={() => pick(e)}
        icon={docs.length ? <FileCheck2 className="size-3.5" /> : <Sparkles className="size-3.5" />}
        avatar={<ExpertAvatar expert={{ ...it.r.expert, gateway: null }} size="sm" />} title={it.title} who={firstName(it.r.expert.displayName)}
        chip={readyText(docs.length)} sub={sub} when={hour(e.at)} tone={docs.length ? "var(--ok)" : "var(--brand-ink)"} />
    );
  };

  const head = (w: Expert | null, at: number, tag?: string) => (
    <div className="flex items-center gap-3">
      {w && <ExpertAvatar expert={{ ...w, gateway: null }} size="md" />}
      <span className="min-w-0">
        <span className="block text-[15px] font-bold text-ink">{w?.displayName ?? "Veille"}</span>
        <span className="block text-[13px] text-ink-3">{tag ?? w?.title ?? w?.role ?? ""}</span>
      </span>
      <span className="ml-auto text-[13px] tabular-nums text-ink-3">{hour(at)}</span>
    </div>
  );

  const detail = (e: Entry) => {
    if (e.v) {
      const v = e.v;
      return (
        <article className="mx-auto max-w-[720px] px-5 py-6 sm:px-9" data-update-detail={e.key}>
          {head(expertOf(v.agentId, v.profile), e.at, "Veille")}
          <h2 className="mt-5 font-display text-[23px] font-bold leading-tight text-ink">{frenchSpacing(v.title)}</h2>
          {v.detail && <p className="mt-3 whitespace-pre-line text-[15.5px] leading-relaxed text-ink-2">{frenchSpacing(v.detail)}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void acceptVeille(v)} className={PRIMARY}>Oui, vas-y</button>
            <button type="button" onClick={() => digVeille(v)} className={SECONDARY}>Creuser</button>
            <button type="button" onClick={() => later_(e.key)} className={QUIET}>Plus tard</button>
            <button type="button" onClick={() => refuse(e)} className={REFUSE}>Refuser</button>
          </div>
        </article>
      );
    }
    const it = e.it;
    const text = it.text;
    const docs = text ? turnDocs(text, []) : [];
    const summary = text === undefined ? null : frenchSpacing(it.named ? factBody(text, it.title) : updateSummary(text));
    const { fact, avis } = summary ? splitAvis(summary) : { fact: "", avis: "" };
    const taken = dug.has(it.key);
    return (
      <article className="mx-auto max-w-[720px] px-5 py-6 sm:px-9" data-update-detail={e.key}>
        {head(it.r.expert, e.at)}
        <h2 className="mt-5 font-display text-[23px] font-bold leading-tight text-ink">{frenchSpacing(it.title)}</h2>
        {summary === null ? (
          <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-soft" aria-hidden />
        ) : (
          <>
            {fact && <p className="mt-3 whitespace-pre-line text-[15.5px] leading-relaxed text-ink-2">{fact}</p>}
            {avis && (
              <div className="mt-4 rounded-xl border border-line border-l-4 border-l-brand bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink-2">
                <span className="font-bold text-ink">Je propose</span>
                <br />
                {avis}
              </div>
            )}
          </>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {taken ? (
            <button type="button" onClick={() => goTo(it)} className={SECONDARY}>
              <CornerDownRight className="size-4" /> Ouvrir la conversation
            </button>
          ) : (
            <>
              <button type="button" onClick={() => goTo(it, it.index >= 0 ? `Oui, vas-y pour : « ${it.title} »` : "Oui, vas-y.")} className={PRIMARY}>Oui, vas-y</button>
              <button type="button" onClick={() => digIt(it)} className={SECONDARY}>Creuser</button>
              <button type="button" onClick={() => later_(e.key)} className={QUIET}>Plus tard</button>
              <button type="button" onClick={() => refuse(e)} className={REFUSE}>Refuser</button>
            </>
          )}
        </div>
        {docs.length > 0 && (
          <section className="mt-5">
            <p className="mb-1 flex items-center gap-1.5 text-[13px] font-bold text-ok">
              <FileCheck2 className="size-4" /> Déjà prêt
            </p>
            <DocumentCards agentId={it.r.expert.agentId} docs={docs} />
          </section>
        )}
      </article>
    );
  };

  const chip = (on: boolean) => cn("shrink-0 rounded-full border px-3 py-1 text-[13px] font-semibold", on ? "border-ink bg-ink text-bg" : "border-line text-ink-2 hover:bg-soft");
  const list = (
    <>
      <div className="flex items-start gap-2 px-3.5 pb-1 pt-3 sm:px-4">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          <button type="button" onClick={() => setWho(null)} className={chip(!who)}>Tout</button>
          {authors.map((x) => {
            const k = `${x.agentId}|${x.profileId}`;
            return (
              <button key={k} type="button" onClick={() => setWho(who === k ? null : k)} className={chip(who === k)}>
                {firstName(x.displayName)}
              </button>
            );
          })}
        </div>
        <MarkAll count={unreadOnes.length} onClick={readAll} />
      </div>
      {!loaded && !all.length ? (
        <div className="flex justify-center py-16 text-ink-3">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : !all.length ? (
        <Empty text="Rien de nouveau pour l’instant." />
      ) : (
        <>
          {days.map((d) => (
            <section key={d.label}>
              <p className="px-4 pb-1.5 pt-4 text-[11.5px] font-bold uppercase tracking-[0.06em] text-ink-3">{d.label}</p>
              {d.entries.map(line)}
            </section>
          ))}
          {aside.length > 0 && (
            <section>
              <p className="flex items-center gap-1.5 px-4 pb-1.5 pt-4 text-[11.5px] font-bold uppercase tracking-[0.06em] text-ink-3">
                <Clock className="size-3.5" /> Pour plus tard
              </p>
              {aside.map(line)}
            </section>
          )}
        </>
      )}
    </>
  );

  return (
    <Split
      list={list}
      open={!!selected}
      onBack={() => setOpen(null)}
      detail={selected ? detail(selected) : <div className="max-lg:hidden"><Empty text="Choisis une ligne pour la lire." /></div>}
    />
  );
}

/** Whether any Update is unread: the dot on its tab. */
function useUpdatesUnread(): boolean {
  const { spaces } = useAllUpdates();
  const activity = useActivityState();
  const { marks } = useChatMarks();
  return useMemo(() => teamProposals(spaces, marks, { fresh: true }).some((p) => conversationStatus(activity, p.key) === "unread"), [spaces, marks, activity]);
}

// ---------- À traiter ----------

const SECTION_TONE: Record<SectionId, string> = { bloque: "var(--ko)", promesses: "#7C4DFF", questions: "#2E6BE6", info: "var(--ink-3)" };
const SECTION_DOT: Record<SectionId, string> = { bloque: "🔴", promesses: "🟣", questions: "🔵", info: "⚪" };

function ATraiterList() {
  const { inbox, loaded, partial, refresh, seen, markSeen } = useATraiter();
  const face = useApprovalFace();
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => refresh(), [refresh]);
  const sections = inboxSections(inbox);
  const all = sections.flatMap((s) => s.entries);
  const keys = all.map(entryKey);
  const selected = all.find((e) => entryKey(e) === open) ?? null;
  const pick = (e: InboxEntry) => {
    setOpen(entryKey(e));
    markSeen([entryKey(e)]);
  };

  const line = (e: InboxEntry, id: SectionId) => {
    const k = entryKey(e);
    const tone = SECTION_TONE[id];
    if (e.type === "approval") {
      const who = face({ agentId: e.p.agentId, profile: e.p.profile });
      return (
        <Line key={k} selected={open === k} unread={!seen.has(k)} onClick={() => pick(e)} icon={<Inbox className="size-3.5" />} avatar={<ExpertAvatar expert={who} size="sm" />}
          title={e.p.message.split("\n")[0] || "Accord demandé"} who={firstName(who.displayName)} sub="attend ton accord" when={relativeFr(e.p.askedAt, now)} tone={tone} />
      );
    }
    const i = e.i;
    const who = face({ agentId: i.agentId, profile: i.profile });
    const due = dueText(i.dueAt, now);
    return (
      <Line key={k} selected={open === k} unread={!seen.has(k)} onClick={() => pick(e)} icon={<Inbox className="size-3.5" />} avatar={<ExpertAvatar expert={who} size="sm" />}
        title={i.title} who={firstName(who.displayName)} sub={i.detail?.split("\n")[0] ?? SOURCE_LABEL[i.source]} when={due?.text ?? relativeFr(i.createdAt, now)} tone={tone} />
    );
  };

  const list = (
    <>
      <div className="flex items-center justify-end gap-2 px-3.5 pb-1 pt-3 sm:px-4">
        {partial && <p className="mr-auto text-[12.5px] text-ink-3">Une partie n’a pas pu être lue.</p>}
        <MarkAll count={keys.filter((k) => !seen.has(k)).length} onClick={() => markSeen(keys)} />
      </div>
      {!loaded && !all.length ? (
        <div className="flex justify-center py-16 text-ink-3">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : !all.length ? (
        <Empty text="Rien à traiter pour l’instant." />
      ) : (
        sections.map((s) => (
          <section key={s.id} data-section={s.id}>
            <p className="px-4 pb-1.5 pt-4 text-[11.5px] font-bold uppercase tracking-[0.06em] text-ink-3">
              {SECTION_DOT[s.id]} {SECTION_LABEL[s.id]}
            </p>
            {s.entries.map((e) => line(e, s.id))}
          </section>
        ))
      )}
    </>
  );

  return (
    <Split
      list={list}
      open={!!selected}
      onBack={() => setOpen(null)}
      detail={
        selected ? (
          <div className="mx-auto max-w-[720px] px-5 py-6 sm:px-9">
            {selected.type === "approval" ? <ApprovalRow p={selected.p} large /> : <InboxRow item={selected.i} now={now} />}
          </div>
        ) : (
          <div className="max-lg:hidden">
            <Empty text="Choisis une ligne pour la traiter." />
          </div>
        )
      }
    />
  );
}

// ---------- The page ----------

export function UpdatesPage({ initial = "updates" }: { initial?: UpdatesTab }) {
  const [tab, setTab] = useState<UpdatesTab>(initial);
  const { unseen } = useATraiter();
  const dot = useUpdatesUnread();
  const go = (t: UpdatesTab) => {
    setTab(t);
    window.history.replaceState(null, "", t === "updates" ? "/updates" : "/a-traiter");
  };
  const tabClass = (on: boolean) =>
    cn("-mb-px flex min-h-11 items-center gap-2 border-b-[2.5px] px-1 text-[15px] font-bold", on ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink");
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <header className="shrink-0 px-4 pt-5 sm:px-6">
        <h1 className="font-display text-[26px] font-bold tracking-tight text-ink">Updates</h1>
        <nav className="mt-2 flex gap-6 border-b border-line" aria-label="Updates et À traiter">
          <button type="button" onClick={() => go("updates")} className={tabClass(tab === "updates")} aria-current={tab === "updates" ? "page" : undefined}>
            Updates
            {dot && <span className="size-2 rounded-full bg-brand" aria-label="Nouveautés" />}
          </button>
          <button type="button" onClick={() => go("a-traiter")} className={tabClass(tab === "a-traiter")} aria-current={tab === "a-traiter" ? "page" : undefined}>
            À traiter
            {unseen > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ko px-1.5 text-[11.5px] font-bold text-white">{unseen > 99 ? "99+" : unseen}</span>}
          </button>
        </nav>
      </header>
      {tab === "updates" ? <UpdatesList /> : <ATraiterList />}
    </div>
  );
}
