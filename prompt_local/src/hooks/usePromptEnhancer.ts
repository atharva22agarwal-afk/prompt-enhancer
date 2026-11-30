"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { Posture, SurgeryResponse, HistoryItem } from "../types/enhancer";

const MAX_PROMPT_LENGTH = 4000;
const FETCH_TIMEOUT_MS = 45000;
const STORAGE_KEY = "prompt_enhancer_history";
const FASTAPI_ENDPOINT = "http://127.0.0.1:8000/api/enhance";
const LOCAL_FALLBACK = "/api/enhance";

export interface UsePromptEnhancerReturn {
  prompt: string;
  setPrompt: (value: string) => void;
  enhanced: string;
  posture: Posture;
  setPosture: (posture: Posture) => void;
  provider: string;
  degraded: boolean;
  loading: boolean;
  error: string;
  copied: boolean;
  surgeryData: SurgeryResponse | null;
  history: HistoryItem[];
  showHistory: boolean;
  toggleHistory: () => void;
  handleEnhance: (overridePrompt?: string, overridePosture?: Posture) => Promise<void>;
  handleCopy: () => void;
  handleAddChip: (snippet: string) => void;
  selectHistoryItem: (item: HistoryItem) => void;
}

export function usePromptEnhancer(): UsePromptEnhancerReturn {
  const [prompt, setPrompt] = useState<string>("");
  const [enhanced, setEnhanced] = useState<string>("");
  const [posture, setPosture] = useState<Posture>("architect");
  const [provider, setProvider] = useState<string>("");
  const [degraded, setDegraded] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [surgeryData, setSurgeryData] = useState<SurgeryResponse | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const copyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect((): (() => void) => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setHistory(JSON.parse(saved) as HistoryItem[]);
    } catch {}
    return (): void => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const saveToHistory = useCallback(
    (orig: string, enh: string, pos: Posture, prov: string, surg?: SurgeryResponse): void => {
      setHistory((prev: HistoryItem[]): HistoryItem[] => {
        const item: HistoryItem = {
          id: Date.now().toString(),
          timestamp: Date.now(),
          prompt: orig,
          enhanced: enh,
          posture: pos,
          provider: prov,
          surgeryData: surg,
        };
        const updated = [item, ...prev.slice(0, 9)];
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    []
  );

  const handleEnhance = useCallback(
    async (overridePrompt?: string, overridePosture?: Posture): Promise<void> => {
      const textToEnhance = (overridePrompt ?? prompt).trim();
      const activePosture = overridePosture ?? posture;
      if (!textToEnhance) {
        setError("Please enter a prompt to enhance.");
        return;
      }
      if (textToEnhance.length > MAX_PROMPT_LENGTH) {
        setError(`Prompt exceeds ${MAX_PROMPT_LENGTH} characters.`);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const timeout = setTimeout((): void => controller.abort(), FETCH_TIMEOUT_MS);

      setLoading(true);
      setError("");
      setEnhanced("");
      setSurgeryData(null);
      setCopied(false);

      try {
        let res: Response | null = null;
        let isFastApi = false;
        try {
          res = await fetch(FASTAPI_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: textToEnhance, posture: activePosture, mode: "surgery" }),
            signal: controller.signal,
          });
          if (res.ok) isFastApi = true;
        } catch {}

        if (!isFastApi || !res || !res.ok) {
          res = await fetch(LOCAL_FALLBACK, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: textToEnhance, posture: activePosture, stream: true }),
            signal: controller.signal,
          });
        }

        if (!res.ok) {
          const errData = (await res.json().catch((): null => null)) as { detail?: string; error?: string } | null;
          throw new Error(errData?.detail ?? errData?.error ?? `Request failed (${res.status})`);
        }

        if (isFastApi) {
          const data = (await res.json()) as SurgeryResponse;
          const out = data.enhanced_prompt || data.result;
          setEnhanced(out);
          setSurgeryData(data);
          setProvider(data.provider || "gemini");
          setDegraded(data.provider === "freellmapi");
          saveToHistory(textToEnhance, out, activePosture, data.provider, data);
        } else {
          const prov = res.headers.get("x-provider") ?? "gemini-flash-lite";
          setProvider(prov);
          setDegraded(res.headers.get("x-degraded") === "true");
          if (res.body) {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let accum = "";
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              accum += decoder.decode(value, { stream: true });
              setEnhanced(accum);
            }
            if (accum.trim()) saveToHistory(textToEnhance, accum, activePosture, prov);
          }
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          setError("Enhancement timed out — AI upstream is busy.");
        } else {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        clearTimeout(timeout);
        setLoading(false);
      }
    },
    [prompt, posture, saveToHistory]
  );

  const handleCopy = useCallback((): void => {
    if (!enhanced) return;
    void navigator.clipboard.writeText(enhanced);
    setCopied(true);
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = setTimeout((): void => setCopied(false), 2000);
  }, [enhanced]);

  const handleAddChip = useCallback(
    (snippet: string): void => {
      const updated = prompt.trim() ? `${prompt.trim()}\n\n[Constraint: ${snippet}]` : snippet;
      setPrompt(updated);
      void handleEnhance(updated);
    },
    [prompt, handleEnhance]
  );

  const selectHistoryItem = useCallback((item: HistoryItem): void => {
    setPrompt(item.prompt);
    setEnhanced(item.enhanced);
    setPosture(item.posture);
    setProvider(item.provider);
    if (item.surgeryData) setSurgeryData(item.surgeryData);
    setShowHistory(false);
  }, []);

  const toggleHistory = useCallback((): void => {
    setShowHistory((prev: boolean): boolean => !prev);
  }, []);

  return {
    prompt,
    setPrompt,
    enhanced,
    posture,
    setPosture,
    provider,
    degraded,
    loading,
    error,
    copied,
    surgeryData,
    history,
    showHistory,
    toggleHistory,
    handleEnhance,
    handleCopy,
    handleAddChip,
    selectHistoryItem,
  };
}
