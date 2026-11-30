import type React from "react";

export type Posture = "architect" | "razor" | "maverick";

export interface DynamicChip {
  label: string;
  prompt_snippet: string;
}

export interface IntentDiagnosis {
  domain: string;
  reasoning_demand: string;
  clarity_score: number;
}

export interface SurgeryResponse {
  result: string;
  enhanced_prompt: string;
  clarifying_chips: DynamicChip[];
  intent: IntentDiagnosis;
  pruned_filler: string[];
  injected_clauses: string[];
  rationale: string;
  provider: string;
  posture: Posture;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  prompt: string;
  enhanced: string;
  posture: Posture;
  provider: string;
  surgeryData?: SurgeryResponse;
}

export interface PostureConfig {
  id: Posture;
  label: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
}

export type ActiveTab = "result" | "diff" | "metrics";

export interface TabConfig {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}
