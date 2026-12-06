"use client";

import { useEffect, useRef } from "react";
import type { Markmap } from "markmap-view";
import { boardTree, type Board } from "@/lib/whiteboard";

/** La couleur de l'entreprise, lue sur la page (variable `--brand`), pour le centre de la carte. */
function brandColor(el: Element): string {
  return getComputedStyle(el).getPropertyValue("--brand").trim() || "#301667";
}

/**
 * Le tableau blanc en carte mentale (Markmap, Leslie 02/12 option A). La bibliothèque n'est chargée qu'à l'ouverture
 * du tableau ; à chaque relecture du fichier de l'Expert, la carte reçoit les nouvelles branches et se recadre en
 * douceur, sans repartir de zéro.
 */
export function MindMap({ board }: { board: Board }) {
  const svg = useRef<SVGSVGElement>(null);
  const mm = useRef<Markmap | null>(null);
  const latest = useRef(board);
  latest.current = board;

  useEffect(() => {
    let gone = false;
    void import("markmap-view").then(({ Markmap }) => {
      if (gone || !svg.current) return;
      const root = boardTree(latest.current, brandColor(svg.current));
      // Sur un téléphone, branches plus serrées et textes plus étroits : la carte reste lisible sans zoomer.
      const narrow = svg.current.clientWidth < 640;
      mm.current = Markmap.create(
        svg.current,
        {
          autoFit: true,
          duration: 450,
          maxWidth: narrow ? 150 : 260,
          paddingX: narrow ? 6 : 10,
          spacingHorizontal: narrow ? 28 : 90,
          spacingVertical: 10,
          initialExpandLevel: -1,
          maxInitialScale: 1.4,
          color: (n) => String((n.payload as { color?: string } | undefined)?.color ?? "#8D68FA"),
          lineWidth: (n) => Math.max(1.5, 4 - n.state.depth),
        },
        root,
      );
    });
    return () => {
      gone = true;
      mm.current?.destroy();
      mm.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mm.current;
    if (!m || !svg.current) return;
    void m.setData(boardTree(board, brandColor(svg.current))).then(() => m.fit());
  }, [board]);

  return (
    <svg
      ref={svg}
      data-mind-map=""
      className="size-full [&_.markmap-foreign]:text-[14.5px] [&_.markmap-foreign]:leading-snug [&_.markmap-foreign]:text-ink [&_mark]:rounded [&_mark]:bg-[#FFF1A8] [&_mark]:px-1 [&_mark]:text-[#17112b] [&_small]:ml-1 [&_small]:text-[12px] [&_small]:text-ink-3 [&_strong]:font-semibold"
      style={{ ["--markmap-font" as string]: "400 15px/20px var(--font-sans, sans-serif)", ["--markmap-text-color" as string]: "var(--ink)", ["--markmap-circle-open-bg" as string]: "var(--surface)" }}
    />
  );
}
