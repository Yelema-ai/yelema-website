"use client";

import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { usePendingApprovals } from "@/components/activity/ActivityProvider";
import { ApprovalRow } from "@/components/approvals/ApprovalRow";
import { BackButton } from "@/components/ui/back-button";

// What the experts wait for, newest first, each answered here: the same row as in the bell.
export function PendingApprovalsPage() {
  const router = useRouter();
  const { items } = usePendingApprovals();
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pt-6 pb-28 sm:px-8">
      <BackButton label="Retour" onClick={() => router.back()} />
      <h1 className="mt-4 flex items-center gap-3 font-display text-[28px] font-bold tracking-tight text-ink sm:text-[32px]">
        À valider
        {items.length > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-orange-600 px-2 text-[15px] text-white">{items.length}</span>}
      </h1>
      {items.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 text-center text-ink-3">
          <ShieldCheck className="size-8" strokeWidth={1.6} />
          <p className="text-[15px]">Rien à valider pour l’instant.</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          {items.map((p) => (
            <ApprovalRow key={p.requestId} p={p} large />
          ))}
        </div>
      )}
    </div>
  );
}
