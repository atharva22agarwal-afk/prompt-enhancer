"use client";

import React, { useState } from "react";
import { Sparkles, Copy, Check, FileText, SplitSquareHorizontal, Activity, Wrench, Zap, Palette } from "lucide-react";
import type { ActiveTab, PostureConfig, TabConfig } from "../types/enhancer";
import { usePromptEnhancer } from "../hooks/usePromptEnhancer";
import { PromptInput } from "../components/PromptInput";
import { DynamicChipsBar } from "../components/DynamicChipsBar";
import { WordDiffViewer } from "../components/WordDiffViewer";
import { MetricsCard } from "../components/MetricsCard";

const POSTURES: readonly PostureConfig[] = [
  { id: "architect", label: "Architect", tagline: "Technical rigor", icon: Wrench },
  { id: "razor", label: "Razor", tagline: "Ultra-concise", icon: Zap },
  { id: "maverick", label: "Maverick", tagline: "Creative voice", icon: Palette },
] as const;

const TABS: readonly TabConfig[] = [
  { id: "result", label: "Enhanced Result", icon: FileText },
  { id: "diff", label: "Prompt Surgery (Diff)", icon: SplitSquareHorizontal },
  { id: "metrics", label: "Intent & Metrics", icon: Activity },
] as const;

export default function Home(): React.JSX.Element {
  const {
    prompt, setPrompt, enhanced, posture, setPosture, provider, degraded,
    loading, error, copied, surgeryData, history, showHistory,
    toggleHistory, handleEnhance, handleCopy, handleAddChip, selectHistoryItem,
  } = usePromptEnhancer();
  const [activeTab, setActiveTab] = useState<ActiveTab>("result");

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-4 sm:p-8 font-sans">
      <main className="max-w-6xl mx-auto space-y-5">
        <header className="text-center space-y-2">
          <div className="inline-flex p-2 bg-blue-100 rounded-full text-blue-600"><Sparkles className="w-5 h-5" /></div>
          <h1 className="text-3xl font-bold tracking-tight">Prompt Enhancer</h1>
          <p className="text-gray-500 text-xs sm:text-sm max-w-md mx-auto">
            Production-grade prompt surgery powered by FastAPI, Instructor, and hybrid guardrails.
          </p>
          <div className="pt-1 flex flex-wrap justify-center gap-2">
            {POSTURES.map((p: PostureConfig): React.JSX.Element => (
              <button
                key={p.id} type="button" onClick={(): void => setPosture(p.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-all ${
                  posture === p.id ? "bg-blue-600 text-white border-blue-600 shadow-xs" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                }`}
              >
                <p.icon className="w-3.5 h-3.5" /><span>{p.label}</span>
                <span className={`text-[10px] ${posture === p.id ? "text-blue-100" : "text-gray-400"}`}>({p.tagline})</span>
              </button>
            ))}
          </div>
          {provider && (
            <div className="pt-0.5">
              <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${degraded ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                {degraded ? "FreeLLMAPI fallback" : `Served by ${provider}`} ({posture})
              </span>
            </div>
          )}
        </header>

        <div className="grid lg:grid-cols-2 gap-5 items-start">
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-200 space-y-4">
            <PromptInput
              prompt={prompt} onChange={setPrompt} onSubmit={(): void => { void handleEnhance(); }} loading={loading}
              error={error} posture={posture} historyCount={history.length} showHistory={showHistory}
              history={history} onToggleHistory={toggleHistory} onSelectHistory={selectHistoryItem}
            />
            <DynamicChipsBar chips={surgeryData?.clarifying_chips} posture={posture} onSelectChip={handleAddChip} />
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-200 flex flex-col min-h-[420px]">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
              <div className="flex gap-1">
                {TABS.map((t: TabConfig): React.JSX.Element => (
                  <button
                    key={t.id} type="button" onClick={(): void => setActiveTab(t.id)}
                    className={`text-xs font-medium px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
                      activeTab === t.id ? "bg-gray-100 text-gray-900 font-semibold" : "text-gray-500 hover:text-gray-900"
                    }`}
                  >
                    <t.icon className="w-3.5 h-3.5" /><span>{t.label}</span>
                  </button>
                ))}
              </div>
              <button
                type="button" onClick={handleCopy} disabled={!enhanced}
                className="text-gray-400 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed p-1.5 rounded hover:bg-gray-100 cursor-pointer"
              >
                {copied ? <span className="text-emerald-600 text-xs font-medium flex items-center"><Check className="w-4 h-4 mr-1" /> Copied!</span> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {activeTab === "result" && (
                enhanced ? (
                  <pre className="whitespace-pre-wrap font-mono text-xs sm:text-sm text-gray-800 leading-relaxed p-4 bg-gray-50 rounded-xl border border-gray-100">
                    {enhanced}
                  </pre>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400 text-xs text-center min-h-[220px]">
                    Your enhanced prompt will appear here in real time.
                  </div>
                )
              )}
              {activeTab === "diff" && <WordDiffViewer original={prompt} enhanced={enhanced} />}
              {activeTab === "metrics" && <MetricsCard original={prompt} enhanced={enhanced} surgeryData={surgeryData} />}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
