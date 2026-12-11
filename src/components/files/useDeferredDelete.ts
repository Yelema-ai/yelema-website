"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { driveChanged } from "@/lib/drive-store";

/** How long « Annuler » stays offered before the files really go (SACRI, 11/12). */
export const UNDO_MS = 10_000;

interface Pending {
  agentId: string;
  paths: string[];
  timer: ReturnType<typeof setTimeout>;
}

const url = (agentId: string, path: string) => `/api/agents/${agentId}/files?path=${encodeURIComponent(path)}`;

// « Supprimer » hides the deliverable at once and offers « Annuler » for ten seconds; only then do its files
// leave the drive. Leaving the page meanwhile sends the deletion on its way (keepalive).
export function useDeferredDelete() {
  const pending = useRef(new Map<string, Pending>());
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  const unhide = useCallback((paths: string[]) => setHidden((h) => new Set([...h].filter((p) => !paths.includes(p)))), []);

  const run = useCallback(
    async (id: string) => {
      const p = pending.current.get(id);
      if (!p) return;
      pending.current.delete(id);
      try {
        for (const path of p.paths) await apiFetch(url(p.agentId, path), { method: "DELETE" });
      } catch (e) {
        unhide(p.paths);
        toast.error((e as Error).message || "La suppression a échoué.");
      } finally {
        driveChanged(p.agentId);
      }
    },
    [unhide]
  );

  const remove = useCallback(
    (agentId: string, paths: string[], label: string) => {
      const id = `${agentId}:${paths[0]}`;
      setHidden((h) => new Set([...h, ...paths]));
      pending.current.set(id, { agentId, paths, timer: setTimeout(() => void run(id), UNDO_MS) });
      toast(`${label} supprimé`, {
        duration: UNDO_MS,
        action: {
          label: "Annuler",
          onClick: () => {
            const p = pending.current.get(id);
            if (!p) return;
            clearTimeout(p.timer);
            pending.current.delete(id);
            unhide(p.paths);
          },
        },
      });
    },
    [run, unhide]
  );

  useEffect(() => {
    const flush = () => {
      for (const [id, p] of pending.current) {
        clearTimeout(p.timer);
        for (const path of p.paths) void fetch(url(p.agentId, path), { method: "DELETE", keepalive: true, credentials: "same-origin" });
        pending.current.delete(id);
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      // Leaving Livrables inside the app: the deletions still happen.
      for (const id of [...pending.current.keys()]) {
        clearTimeout(pending.current.get(id)!.timer);
        void run(id);
      }
    };
  }, [run]);

  return { hidden, remove };
}
