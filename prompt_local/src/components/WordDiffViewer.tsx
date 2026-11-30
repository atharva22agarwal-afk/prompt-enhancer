"use client";

import React, { useMemo } from "react";
import { diffWords, type Change } from "diff";

interface WordDiffViewerProps {
  original: string;
  enhanced: string;
}

interface DiffCalculation {
  changes: Change[];
  addedCount: number;
  removedCount: number;
}

export function WordDiffViewer({ original, enhanced }: WordDiffViewerProps): React.JSX.Element {
  const { changes, addedCount, removedCount } = useMemo<DiffCalculation>((): DiffCalculation => {
    if (!original.trim() && !enhanced.trim()) {
      return { changes: [] as Change[], addedCount: 0, removedCount: 0 };
    }
    const diff = diffWords(original.trim(), enhanced.trim());
    let added = 0;
    let removed = 0;

    for (const part of diff) {
      const words = part.value.trim().split(/\s+/).filter(Boolean).length;
      if (part.added) added += words;
      else if (part.removed) removed += words;
    }

    return { changes: diff, addedCount: added, removedCount: removed };
  }, [original, enhanced]);

  if (!original.trim() && !enhanced.trim()) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400 text-xs text-center p-6">
        Enter a prompt and enhance it to view word-level additions and subtractions.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Diff Stat Summary */}
      <div className="flex items-center gap-3 text-xs border-b border-gray-100 pb-2">
        <span className="font-semibold text-gray-600">Word Surgery Diff:</span>
        <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-medium">
          +{addedCount} injected
        </span>
        <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200 font-medium">
          -{removedCount} pruned
        </span>
      </div>

      {/* Word-level Unified Diff Rendering */}
      <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 text-xs sm:text-sm font-mono leading-relaxed whitespace-pre-wrap break-words max-h-[380px] overflow-y-auto">
        {changes.map((part: Change, idx: number): React.JSX.Element => {
          if (part.added) {
            return (
              <span
                key={idx}
                className="bg-emerald-100 text-emerald-950 px-1 py-0.5 rounded font-medium border border-emerald-200"
              >
                {part.value}
              </span>
            );
          }
          if (part.removed) {
            return (
              <span
                key={idx}
                className="bg-red-100 text-red-900 line-through px-1 py-0.5 rounded border border-red-200"
              >
                {part.value}
              </span>
            );
          }
          return <span key={idx} className="text-gray-800">{part.value}</span>;
        })}
      </div>
    </div>
  );
}
