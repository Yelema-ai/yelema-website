"use client";

import { useMemo } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { offeredModel } from "@/lib/offered-models";
import { findModel, prettyModelLabel, prettyProvider, type ModelGroup } from "./types";

interface Props {
  groups: ModelGroup[];
  model: string | null; // selected model id; null => riding the instance default
  defaultModel: string | null; // instance default model id — pre-selected and badged
  defaultLabel: string; // resolved trigger label fallback (while loading / nothing matched)
  disabled?: boolean;
  onChange: (model: string | null, provider: string | null) => void;
}

// Model switcher: the instance's models that Yelema offers (`useChatModels`, `lib/offered-models.ts`),
// grouped by provider, the instance default badged. The check marks the explicit selection, or the
// instance default while none is picked, so the trigger label and the checked row name the same model.
export function ModelMenu({ groups, model, defaultModel, defaultLabel, disabled, onChange }: Props) {
  // The active model: the explicit selection, or the instance default when riding null.
  const activeId = model ?? defaultModel;
  const active = useMemo(() => findModel(groups, activeId), [groups, activeId]);
  // A conversation's own model the menu does not list (no longer offered) still shows by its name.
  const label = active ? prettyModelLabel(active.label) : model ? (offeredModel(model)?.label ?? model) : defaultLabel;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          title={`Modèle : ${label}`}
          aria-label={`Modèle : ${label}`}
          // In a narrow composer (container under 36rem): the icon alone, so the tools hold on one line.
          className="inline-flex h-8 max-w-[12rem] items-center gap-1.5 rounded-full bg-secondary/70 px-3 @max-xl:size-9 @max-xl:justify-center @max-xl:px-0 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate @max-xl:hidden">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 @max-xl:hidden" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-60 overflow-y-auto">
        {groups.map((g, gi) => {
          const labelId = `model-provider-${gi}`;
          return (
            <DropdownMenuGroup key={`${g.provider}:${gi}`} aria-labelledby={labelId}>
              {gi > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel id={labelId}>{prettyProvider(g.provider)}</DropdownMenuLabel>
              {g.models.map((m, mi) => (
                <DropdownMenuItem key={`${g.provider}:${m.id}:${mi}`} onSelect={() => onChange(m.id, m.provider)}>
                  <Check className={cn("h-4 w-4", m.id === activeId ? "opacity-100" : "opacity-0")} />
                  <span className="flex-1 truncate">{prettyModelLabel(m.label)}</span>
                  {m.id === defaultModel && (
                    <span className="ml-2 shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Par défaut
                    </span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
