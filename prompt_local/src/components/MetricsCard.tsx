"use client";

import React, { useMemo } from "react";
import type { SurgeryResponse } from "../types/enhancer";

interface MetricsCardProps {
  original: string;
  enhanced: string;
  surgeryData?: SurgeryResponse | null;
}

interface MetricsCalculation {
  inputWords: number;
  outputWords: number;
  wordDelta: number;
  expansionRatio: string;
}

export function MetricsCard({ original, enhanced, surgeryData }: MetricsCardProps): React.JSX.Element {
  const { inputWords, outputWords, wordDelta, expansionRatio } = useMemo<MetricsCalculation>((): MetricsCalculation => {
    const inWords = original.trim() ? original.trim().split(/\s+/).filter(Boolean).length : 0;
    const outWords = enhanced.trim() ? enhanced.trim().split(/\s+/).filter(Boolean).length : 0;
    const delta = outWords - inWords;
    const ratio = inWords > 0 && outWords > 0 ? (outWords / inWords).toFixed(2) : "1.00";
    return { inputWords: inWords, outputWords: outWords, wordDelta: delta, expansionRatio: ratio };
  }, [original, enhanced]);

  const domain = surgeryData?.intent?.domain ?? "—";
  const reasoningDemand = surgeryData?.intent?.reasoning_demand ?? "—";
  const clarityScore =
    surgeryData?.intent?.clarity_score !== undefined
      ? `${Math.round(surgeryData.intent.clarity_score * 100)}%`
      : "—";

  return (
    <div className="space-y-4 text-xs">
      {/* Real Math KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
          <span className="text-gray-400 block text-[10px] uppercase font-semibold">Raw Words</span>
          <span className="text-base font-bold text-gray-800">{inputWords}</span>
        </div>
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
          <span className="text-gray-400 block text-[10px] uppercase font-semibold">Enhanced Words</span>
          <span className="text-base font-bold text-gray-800">{outputWords}</span>
        </div>
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
          <span className="text-gray-400 block text-[10px] uppercase font-semibold">Word Delta</span>
          <span className={`text-base font-bold ${wordDelta >= 0 ? "text-blue-600" : "text-amber-600"}`}>
            {wordDelta >= 0 ? `+${wordDelta}` : wordDelta}
          </span>
        </div>
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
          <span className="text-gray-400 block text-[10px] uppercase font-semibold">Density Ratio</span>
          <span className="text-base font-bold text-emerald-600">{expansionRatio}x</span>
        </div>
      </div>

      {/* Real Intent Diagnosis from Instructor */}
      <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-100 space-y-2">
        <div className="flex justify-between items-center">
          <span className="font-semibold text-gray-700">Intent & Domain Diagnosis:</span>
          <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-[11px] font-medium">
            {domain}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600">
          <div>
            <span className="text-gray-400 block text-[10px] uppercase">Reasoning Demand:</span>
            <span className="font-medium text-gray-800">{reasoningDemand}</span>
          </div>
          <div>
            <span className="text-gray-400 block text-[10px] uppercase">Clarity Index:</span>
            <span className="font-medium text-emerald-700">{clarityScore}</span>
          </div>
        </div>
      </div>

      {/* Rationale and Surgery Details */}
      {surgeryData?.rationale && (
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-1">
          <span className="font-semibold text-gray-700 block">Engineering Rationale:</span>
          <p className="text-gray-600 leading-relaxed text-[11px]">{surgeryData.rationale}</p>
        </div>
      )}

      {/* Pruned & Injected Clauses Details */}
      {surgeryData?.pruned_filler && surgeryData.pruned_filler.length > 0 && (
        <div className="text-[11px] text-gray-500">
          <span className="font-semibold text-gray-600">Pruned Fluff: </span>
          {surgeryData.pruned_filler.join(", ")}
        </div>
      )}
    </div>
  );
}
