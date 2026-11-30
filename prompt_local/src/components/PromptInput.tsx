"use client";

import React from "react";
import { Sparkles, History } from "lucide-react";
import type { Posture, HistoryItem } from "../types/enhancer";

const MAX_PROMPT_LENGTH = 4000;

interface PromptInputProps {
  prompt: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string;
  posture: Posture;
  historyCount: number;
  showHistory: boolean;
  history: HistoryItem[];
  onToggleHistory: () => void;
  onSelectHistory: (item: HistoryItem) => void;
}

export function PromptInput({
  prompt,
  onChange,
  onSubmit,
  loading,
  error,
  posture,
  historyCount,
  showHistory,
  history,
  onToggleHistory,
  onSelectHistory,
}: PromptInputProps): React.JSX.Element {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.ctrlKey && e.key === "Enter" && !loading && prompt.trim()) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <label htmlFor="prompt-input" className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
          Raw Prompt
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(): void => onToggleHistory()}
            className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>Recent ({historyCount})</span>
          </button>
          <span className="text-xs text-gray-400">
            {prompt.length}/{MAX_PROMPT_LENGTH}
          </span>
        </div>
      </div>

      {showHistory && history.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2 max-h-48 overflow-y-auto text-xs shadow-inner">
          <div className="font-semibold text-gray-500">Recent Prompts</div>
          {history.map((item: HistoryItem): React.JSX.Element => (
            <button
              key={item.id}
              type="button"
              onClick={(): void => onSelectHistory(item)}
              className="w-full text-left p-2 rounded bg-white hover:bg-blue-50 border border-gray-100 transition-colors truncate block cursor-pointer"
            >
              <span className="font-medium text-gray-700">{item.prompt}</span>
              <span className="text-gray-400 text-[10px] ml-2">({item.posture})</span>
            </button>
          ))}
        </div>
      )}

      <textarea
        id="prompt-input"
        maxLength={MAX_PROMPT_LENGTH}
        placeholder="e.g., write a python web scraper for books (Press Ctrl+Enter to enhance)"
        value={prompt}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>): void => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full min-h-[160px] p-3.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm text-gray-800 leading-relaxed resize-none shadow-xs transition-all"
      />

      {error && (
        <p role="alert" className="text-red-600 text-xs font-medium">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={(): void => onSubmit()}
        disabled={loading || !prompt.trim()}
        aria-busy={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shadow-sm"
      >
        {loading ? (
          <span className="flex items-center text-sm">
            <span className="animate-spin mr-2">◌</span>
            Optimizing Prompt...
          </span>
        ) : (
          <span className="flex items-center text-sm">
            <Sparkles className="w-4 h-4 mr-2" />
            Enhance Prompt ({posture})
          </span>
        )}
      </button>
    </div>
  );
}
