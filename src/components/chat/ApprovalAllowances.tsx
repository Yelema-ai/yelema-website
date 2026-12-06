"use client";

import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import type { ApprovalRequest } from "@/lib/approval";
import { standingApprovals, standingLabel } from "@/lib/approval";

// « Toujours » given on a card, kept in sight just above the bar: one line per action, the oldest folded
// behind « N autres » (OpenBot's « allowed in this conversation », Leslie 03/12).
export function ApprovalAllowances({ messages, onRevoke }: { messages: readonly { approvals?: readonly ApprovalRequest[] }[]; onRevoke: (line: string) => void }) {
  const lines = standingApprovals(messages);
  const [open, setOpen] = useState(false);
  if (!lines.length) return null;
  const shown = open ? lines : lines.slice(0, 1);
  return (
    <div className="mb-2 space-y-1.5" data-allowances>
      {shown.map((line) => (
        <div key={line} className="flex items-center gap-2 rounded-xl border border-line bg-soft px-3 py-2 text-[13px] text-ink-2">
          <ShieldCheck className="size-4 shrink-0 text-ok" />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold text-ink">{standingLabel(line)}</span> : sans vous redemander
          </span>
          <button type="button" onClick={() => onRevoke(line)} className="shrink-0 font-semibold text-brand hover:underline">
            Retirer
          </button>
        </div>
      ))}
      {lines.length > 1 && (
        <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1 px-1 text-[12px] font-semibold text-ink-3 hover:text-ink">
          {open ? <><X className="size-3" /> Replier</> : `+ ${lines.length - 1} autre${lines.length > 2 ? "s" : ""}`}
        </button>
      )}
    </div>
  );
}
