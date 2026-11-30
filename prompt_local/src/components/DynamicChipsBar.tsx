"use client";

import React from "react";
import type { DynamicChip, Posture } from "../types/enhancer";

interface DynamicChipsBarProps {
  chips?: DynamicChip[];
  posture: Posture;
  onSelectChip: (snippet: string) => void;
}

const DEFAULT_POSTURE_CHIPS: Record<Posture, DynamicChip[]> = {
  architect: [
    { label: "+ Strict TypeScript", prompt_snippet: "Enforce strict TypeScript with zero any." },
    { label: "+ Include unit tests", prompt_snippet: "Include automated unit tests." },
    { label: "+ Output contract", prompt_snippet: "Define explicit output schema contract." },
  ],
  razor: [
    { label: "+ Under 100 words", prompt_snippet: "Limit output strictly to under 100 words." },
    { label: "+ Direct bullets only", prompt_snippet: "Deliver direct bullet points only." },
    { label: "+ Code only", prompt_snippet: "Provide raw code without conversational text." },
  ],
  maverick: [
    { label: "+ Punchy opening hook", prompt_snippet: "Lead with a compelling opening hook." },
    { label: "+ Ban AI clichés", prompt_snippet: "Avoid clichés like delve, tapestry, unwavering." },
    { label: "+ Natural first-person", prompt_snippet: "Write in an authentic, natural voice." },
  ],
};

export function DynamicChipsBar({ chips, posture, onSelectChip }: DynamicChipsBarProps): React.JSX.Element {
  const activeChips = chips && chips.length > 0 ? chips : DEFAULT_POSTURE_CHIPS[posture];
  const isDynamic = Boolean(chips && chips.length > 0);

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
          {isDynamic ? "Dynamic Clarifying Chips (from Instructor):" : "Quick Clarifying Chips (1-Click Deepen):"}
        </span>
        {isDynamic && (
          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            AI Generated
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {activeChips.map((chip: DynamicChip): React.JSX.Element => (
          <button
            key={chip.label}
            type="button"
            onClick={(): void => onSelectChip(chip.prompt_snippet)}
            className="text-xs bg-gray-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 border border-gray-200 text-gray-700 px-2.5 py-1 rounded-lg transition-colors cursor-pointer text-left"
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  );
}
