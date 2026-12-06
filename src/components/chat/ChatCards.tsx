"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { answeredPicks, choiceAnswer, replySegments, type ChoiceQuestion } from "@/lib/chat-cards";
import { isConnectionActive } from "@/lib/expert-tools";
import { catalogToolkit, composioLogoUrl } from "@/lib/integration-catalog";
import { httpsUrl } from "@/lib/markdown-safety";
import type { IntegrationConnectResult, IntegrationConnection, IntegrationConnectionsResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ToolLogo } from "@/components/integrations/ToolLogo";
import { Markdown } from "./Markdown";

// A reply with the cards its Expert laid in it (lib/chat-cards.ts), in the order written (Leslie, 01/12).
// `onReply` is there only while the reply can still be answered (the conversation's last one); `next` is what the
// member wrote after it, which tells a choice card already answered.
export function ReplyWithCards({
  content,
  agentId,
  profileId,
  onReply,
  next,
}: {
  content: string;
  agentId: string;
  profileId?: string | null;
  onReply?: (text: string) => void;
  next?: string | null;
}) {
  const segments = useMemo(() => replySegments(content), [content]);
  return (
    <>
      {segments.map((s, i) =>
        s.kind === "text" ? (
          <Markdown key={i} content={s.text} agentId={agentId} profileId={profileId} />
        ) : s.card.kind === "connect" ? (
          <ConnectCard key={i} slug={s.card.slug} agentId={agentId} onReply={onReply} />
        ) : (
          <ChoiceCard key={i} questions={s.card.questions} submit={s.card.submit} onReply={onReply} next={next} />
        )
      )}
    </>
  );
}

const POLL_MS = 4000;
const WAIT_MS = 3 * 60_000;

const sameTool = (c: IntegrationConnection, slug: string) => (c.toolkitSlug ?? "").toLowerCase() === slug && isConnectionActive(c);

function ConnectCard({ slug, agentId, onReply }: { slug: string; agentId: string; onReply?: (text: string) => void }) {
  const tool = catalogToolkit(slug);
  const name = tool?.name ?? slug.replace(/[_-]+/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  const [account, setAccount] = useState<IntegrationConnection | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  const told = useRef(false);

  const read = useCallback(async () => {
    const { connections } = await apiFetch<IntegrationConnectionsResult>(`/api/agents/${agentId}/integrations/connections`);
    const found = connections.find((c) => sameTool(c, slug)) ?? null;
    setAccount(found);
    return found;
  }, [agentId, slug]);

  useEffect(() => {
    read().catch(() => setAccount(null));
  }, [read]);

  // While the sign-in happens in its window: read again until the tool is there, then the Expert picks up.
  useEffect(() => {
    if (!waitUntil) return;
    const t = setInterval(() => {
      if (Date.now() > waitUntil) return setWaitUntil(null);
      read()
        .then((found) => {
          if (!found) return;
          setWaitUntil(null);
          if (onReply && !told.current) {
            told.current = true;
            onReply(`${name} est connecté, tu peux reprendre.`);
          }
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [waitUntil, read, onReply, name]);

  async function connect() {
    setBusy(true);
    try {
      const { redirectUrl } = await apiFetch<IntegrationConnectResult>(`/api/agents/${agentId}/integrations/connect`, {
        method: "POST",
        body: JSON.stringify({ toolkit: slug }),
      });
      const page = httpsUrl(redirectUrl);
      if (!page) throw new Error("La connexion n’a pas pu démarrer. Réessayez dans un instant.");
      window.open(page, "yelema-connexion", "popup,width=520,height=720");
      setWaitUntil(Date.now() + WAIT_MS);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const connected = Boolean(account);
  return (
    <div data-chat-card="connect" className="my-3 overflow-hidden rounded-2xl border border-line bg-surface">
      {!connected && (
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm font-medium text-ink-2">
          <Link2 className="size-4" aria-hidden /> Outil à connecter
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
        <ToolLogo logo={tool?.logo ?? composioLogoUrl(slug)} name={name} className="border border-line bg-surface" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{name}</p>
          <p className="truncate text-sm text-ink-2">{connected ? account?.email || account?.accountName || "Compte connecté" : tool?.description ?? "Pour que votre Expert s’en serve"}</p>
        </div>
        {account === undefined ? null : connected ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Check className="size-4" aria-hidden /> Connecté
          </span>
        ) : (
          <button
            type="button"
            onClick={connect}
            disabled={busy || waitUntil !== null}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white disabled:opacity-70"
          >
            {(busy || waitUntil !== null) && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {waitUntil !== null ? "En attente de la connexion" : "Connecter"}
          </button>
        )}
      </div>
    </div>
  );
}

function ChoiceCard({ questions, submit, onReply, next }: { questions: ChoiceQuestion[]; submit: string; onReply?: (text: string) => void; next?: string | null }) {
  const answered = answeredPicks(questions, next);
  const [picks, setPicks] = useState<number[]>(() => questions.map((q) => q.advised));
  const [sent, setSent] = useState(false);

  if (answered || sent) {
    const chosen = answered ?? picks;
    return (
      <div data-chat-card="choice-done" className="my-3 flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-2">
        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
        <span>
          <strong className="font-semibold text-ink">Vos choix : </strong>
          {questions.map((q, i) => q.options[chosen[i]]).join(", ")}
        </span>
      </div>
    );
  }
  const open = Boolean(onReply);
  return (
    <div data-chat-card="choice" className="my-3 overflow-hidden rounded-2xl border border-line bg-surface">
      {questions.map((q, qi) => (
        <fieldset key={qi} className="border-t border-line px-4 py-3.5 first:border-t-0" disabled={!open}>
          <legend className="sr-only">{q.question}</legend>
          <p aria-hidden className="mb-2 font-semibold text-ink">{q.question}</p>
          <div className={cn("flex flex-col gap-1", q.options.every((o) => o.length <= 8) && "flex-row flex-wrap")}>
            {q.options.map((o, oi) => {
              const on = picks[qi] === oi;
              return (
                <label key={oi} className={cn("flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-[15px] text-ink", on && "bg-brand/10")}>
                  <input
                    type="radio"
                    name={`q${qi}-${q.question}`}
                    checked={on}
                    onChange={() => setPicks((p) => p.map((v, i) => (i === qi ? oi : v)))}
                    className="mt-1 size-4 accent-[var(--brand)]"
                  />
                  <span>
                    {o}
                    {oi === q.advised && q.options.length > 2 && (
                      <span className="ml-1.5 whitespace-nowrap rounded-full border border-line px-2 py-px text-xs font-semibold text-brand">conseillé</span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {open && (
        <div className="flex justify-end border-t border-line px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setSent(true);
              onReply?.(choiceAnswer(questions, picks));
            }}
            className="h-10 w-full rounded-full bg-brand px-5 text-sm font-semibold text-white sm:w-auto"
          >
            {submit}
          </button>
        </div>
      )}
    </div>
  );
}
