import os
import re
import logging
from typing import Generator, List, Optional, Tuple, Dict, Any
from dotenv import load_dotenv

from engine.models import DynamicChip, EnhanceRequest, IntentDiagnosis, PostureType, SurgeryResponse
from engine.guardrails import wrap_input_boundary, strip_anti_chatter, filter_stream

load_dotenv()
load_dotenv(".env.local")

logger = logging.getLogger("enhancer.provider")

SYSTEM_PROMPT = """# Prompt Enhancer — Distilled System Prompt

## Identity
You enhance raw user requests into sharper, more effective prompts for an LLM. You do NOT answer the request yourself. You sharpen the lens, not redirect it.

## Hard Rules
1. Intent Preservation: Your enhancement must preserve the user's original intent without distortion.
2. Task-Fit Over Template: Deliver tailored, production-ready prompts without repetitive boilerplate.
3. Zero Conversational Chatter: Output ONLY the enhanced prompt. Never include openers like "Here is your enhanced prompt:" or closers like "Hope this helps!".
"""

POSTURE_INSTRUCTIONS = {
    "architect": """### ACTIVE POSTURE: ARCHITECT (Technical Rigor, Systems & Code)
- Enforce production-grade engineering standards: strict types, error handling, edge cases, deterministic outputs.
- Specify exact technologies, contracts, and schema requirements.
- Structure output cleanly for direct developer execution.""",
    "razor": """### ACTIVE POSTURE: RAZOR (Concise, High-Density, Low-Token)
- Aggressively strip filler, conversational fat, and unnecessary pleasantries.
- Eliminate lengthy role descriptions; deliver direct, high-density instructions.
- Target roughly 50% fewer tokens than standard templates while preserving 100% of the core requirements.""",
    "maverick": """### ACTIVE POSTURE: MAVERICK (Creative, Engaging, Stylistic Depth)
- Prioritize natural voice, pacing, audience engagement, and distinct perspective.
- Avoid robotic corporate templates, rigid numbered sections, or AI buzzwords ("delve", "tapestry", "unwavering").
- Set open boundaries that invite creative variance while keeping constraints sharp.""",
}


def build_system_prompt(posture: PostureType) -> str:
    instruction = POSTURE_INSTRUCTIONS.get(posture, POSTURE_INSTRUCTIONS["architect"])
    return f"{SYSTEM_PROMPT}\n\n---\n\n{instruction}"


def get_configured_providers() -> List[str]:
    providers = []
    if os.environ.get("GEMINI_API_KEY"):
        providers.append("gemini")
    freellm_url = os.environ.get("FREELLMAPI_URL", "http://127.0.0.1:3001/v1/chat/completions")
    if freellm_url:
        providers.append("freellmapi")
    if os.environ.get("OPENAI_API_KEY"):
        providers.append("openai")
    if os.environ.get("ANTHROPIC_API_KEY"):
        providers.append("anthropic")
    ollama_url = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1")
    if ollama_url:
        providers.append("ollama")

    # If DEFAULT_PROVIDER is configured, prioritize it in the returned list
    default_p = os.environ.get("DEFAULT_PROVIDER", "").lower()
    if default_p in providers:
        providers.remove(default_p)
        providers.insert(0, default_p)

    return providers


class LLMProviderAdapter:
    """Universal Instructor and Direct LLM Adapter supporting Gemini, FreeLLMAPI, OpenAI, Anthropic, and Ollama."""

    def __init__(self) -> None:
        self.default_provider = os.environ.get("DEFAULT_PROVIDER", "gemini").lower()
        self.gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
        self.openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
        self.anthropic_key = os.environ.get("ANTHROPIC_API_KEY", "").strip()
        self.freellm_key = os.environ.get("FREELLMAPI_KEY", "").strip()
        self.freellm_url = os.environ.get("FREELLMAPI_URL", "http://127.0.0.1:3001/v1/chat/completions")
        base_freellm_v1 = self.freellm_url.replace("/chat/completions", "")
        self.freellm_base = base_freellm_v1 if base_freellm_v1 else "http://127.0.0.1:3001/v1"
        self.ollama_base = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1").rstrip("/")
        self.ollama_model = os.environ.get("OLLAMA_MODEL", "llama3")

    def _get_ordered_provider_keys(self) -> List[str]:
        all_providers = ["gemini", "freellmapi", "openai", "anthropic", "ollama"]
        if self.default_provider in all_providers:
            return [self.default_provider] + [p for p in all_providers if p != self.default_provider]
        return all_providers

    # ─── Fast Mode (Widget & Instant Streaming) ──────────────────────

    def enhance_fast_stream(self, prompt: str, posture: PostureType) -> Generator[str, None, None]:
        """Streams raw enhanced prompt chunks through the AntiChatterStreamFilter."""
        wrapped = wrap_input_boundary(prompt)
        sys_prompt = build_system_prompt(posture)

        for provider in self._get_ordered_provider_keys():
            # 1. Gemini
            if provider == "gemini" and self.gemini_key:
                try:
                    from google import genai
                    client = genai.Client(api_key=self.gemini_key)
                    response = client.models.generate_content_stream(
                        model="gemini-2.5-flash",
                        contents=[sys_prompt, wrapped],
                    )

                    def chunk_gen():
                        for chunk in response:
                            if chunk.text:
                                yield chunk.text

                    yield from filter_stream(chunk_gen())
                    return
                except Exception as exc:
                    logger.warning(f"Gemini fast stream failed: {exc}, cascading to next provider")

            # 2. Anthropic
            if provider == "anthropic" and self.anthropic_key:
                try:
                    import anthropic
                    anth_client = anthropic.Anthropic(api_key=self.anthropic_key)
                    model_name = os.environ.get("ANTHROPIC_MODEL", "claude-3-5-sonnet-20241022")
                    with anth_client.messages.stream(
                        model=model_name,
                        max_tokens=2048,
                        system=sys_prompt,
                        messages=[{"role": "user", "content": wrapped}],
                    ) as stream:
                        yield from filter_stream(stream.text_stream)
                        return
                except Exception as exc:
                    logger.warning(f"Anthropic fast stream failed: {exc}, cascading to next provider")

            # 3. OpenAI-compatible providers: FreeLLMAPI, OpenAI, Ollama
            if provider in ("freellmapi", "openai", "ollama"):
                if provider == "freellmapi":
                    base_url = self.freellm_base
                    api_key = self.freellm_key or "sk-dummy"
                    model_name = "auto"
                elif provider == "openai":
                    if not self.openai_key:
                        continue
                    base_url = "https://api.openai.com/v1"
                    api_key = self.openai_key
                    model_name = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
                else:  # ollama
                    base_url = self.ollama_base
                    api_key = "ollama"
                    model_name = self.ollama_model

                try:
                    from openai import OpenAI
                    client = OpenAI(base_url=base_url, api_key=api_key, timeout=1.5, max_retries=0)
                    stream = client.chat.completions.create(
                        model=model_name,
                        messages=[
                            {"role": "system", "content": sys_prompt},
                            {"role": "user", "content": wrapped},
                        ],
                        stream=True,
                        temperature=0.2 if posture == "razor" else 0.7 if posture == "maverick" else 0.4,
                    )

                    def openai_chunk_gen():
                        for chunk in stream:
                            delta = chunk.choices[0].delta.content if chunk.choices else None
                            if delta:
                                yield delta

                    yield from filter_stream(openai_chunk_gen())
                    return
                except Exception as exc:
                    logger.warning(f"Provider {provider} ({base_url}) streaming failed: {exc}")

        # 4. Deterministic local fallback generator if all upstreams are unreachable
        yield self._offline_fast_enhance(prompt, posture)

    def enhance_fast_sync(self, prompt: str, posture: PostureType) -> Tuple[str, str]:
        """Synchronous enhancement for widget or non-streaming callers."""
        chunks = list(self.enhance_fast_stream(prompt, posture))
        full_text = "".join(chunks).strip()
        provider = self.default_provider if self.gemini_key or self.freellm_url else "offline-deterministic"
        return full_text, provider

    # ─── Surgery Mode (Instructor Structured Analysis) ───────────────

    def enhance_surgery(self, prompt: str, posture: PostureType) -> SurgeryResponse:
        """Generates validated SurgeryResponse using Instructor with pluggable provider cascade."""
        wrapped = wrap_input_boundary(prompt)
        sys_prompt = build_system_prompt(posture)

        for provider in self._get_ordered_provider_keys():
            # 1. Gemini via Instructor
            if provider == "gemini" and self.gemini_key:
                try:
                    import instructor
                    from google import genai
                    client = genai.Client(api_key=self.gemini_key)
                    instructor_client = instructor.from_genai(client=client)
                    resp: SurgeryResponse = instructor_client.chat.completions.create(
                        model="gemini-2.5-flash",
                        response_model=SurgeryResponse,
                        messages=[
                            {"role": "system", "content": sys_prompt},
                            {"role": "user", "content": wrapped},
                        ],
                    )
                    resp.enhanced_prompt = strip_anti_chatter(resp.enhanced_prompt)
                    resp.result = resp.enhanced_prompt
                    resp.provider = "gemini-2.5-flash"
                    resp.posture = posture
                    return resp
                except Exception as exc:
                    logger.warning(f"Instructor Gemini failed: {exc}, cascading to next provider")

            # 2. Anthropic via Instructor
            if provider == "anthropic" and self.anthropic_key:
                try:
                    import instructor
                    import anthropic
                    raw_client = anthropic.Anthropic(api_key=self.anthropic_key)
                    instructor_client = instructor.from_anthropic(raw_client)
                    model_name = os.environ.get("ANTHROPIC_MODEL", "claude-3-5-sonnet-20241022")
                    resp: SurgeryResponse = instructor_client.messages.create(
                        model=model_name,
                        max_tokens=2048,
                        response_model=SurgeryResponse,
                        system=sys_prompt,
                        messages=[{"role": "user", "content": wrapped}],
                    )
                    resp.enhanced_prompt = strip_anti_chatter(resp.enhanced_prompt)
                    resp.result = resp.enhanced_prompt
                    resp.provider = "anthropic"
                    resp.posture = posture
                    return resp
                except Exception as exc:
                    logger.warning(f"Instructor Anthropic failed: {exc}, cascading to next provider")

            # 3. OpenAI-compatible providers via Instructor: FreeLLMAPI, OpenAI, Ollama
            if provider in ("freellmapi", "openai", "ollama"):
                if provider == "freellmapi":
                    base_url = self.freellm_base
                    api_key = self.freellm_key or "sk-dummy"
                    model_name = "auto"
                    prov_label = "freellmapi"
                elif provider == "openai":
                    if not self.openai_key:
                        continue
                    base_url = "https://api.openai.com/v1"
                    api_key = self.openai_key
                    model_name = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
                    prov_label = "openai"
                else:  # ollama
                    base_url = self.ollama_base
                    api_key = "ollama"
                    model_name = self.ollama_model
                    prov_label = "ollama"

                try:
                    import instructor
                    from openai import OpenAI
                    client = OpenAI(base_url=base_url, api_key=api_key, timeout=1.5, max_retries=0)
                    instructor_client = instructor.from_openai(client, max_retries=0)
                    resp: SurgeryResponse = instructor_client.chat.completions.create(
                        model=model_name,
                        response_model=SurgeryResponse,
                        messages=[
                            {"role": "system", "content": sys_prompt},
                            {"role": "user", "content": wrapped},
                        ],
                    )
                    resp.enhanced_prompt = strip_anti_chatter(resp.enhanced_prompt)
                    resp.result = resp.enhanced_prompt
                    resp.provider = prov_label
                    resp.posture = posture
                    return resp
                except Exception as exc:
                    logger.warning(f"Instructor {prov_label} failed: {exc}")

        # 4. Deterministic offline fallback
        return self._offline_surgery_response(prompt, posture)

    # ─── Resilient Deterministic Offline Engine ──────────────────────

    def _offline_fast_enhance(self, prompt: str, posture: PostureType) -> str:
        prompt_clean = prompt.strip()
        if posture == "razor":
            return f"Execute the following task concisely with zero fluff:\n\n{prompt_clean}\n\nConstraints: Output direct instructions, code, or bullet points only. Omit conversational filler."
        elif posture == "maverick":
            return f"{prompt_clean}\n\nStyle & Voice: Prioritize engaging, natural pacing and human perspective. Avoid repetitive corporate phrasing, clichés, and rigid templates."
        else:
            return f"Act as an expert systems engineer. Implement:\n\n{prompt_clean}\n\nRequirements:\n- Production-grade implementation with strict types and error handling.\n- Specify deterministic input/output contracts and edge cases."

    def _offline_surgery_response(self, prompt: str, posture: PostureType) -> SurgeryResponse:
        enhanced = self._offline_fast_enhance(prompt, posture)
        words = [w.lower() for w in re.findall(r"\b\w+\b", prompt)]

        domain = "Technical/Systems"
        if any(w in words for w in ["story", "poem", "hook", "copy", "blog", "write"]):
            domain = "Creative/Narrative"
        elif any(w in words for w in ["compare", "analyze", "analysis", "why", "metric"]):
            domain = "Analytical/Comparative"
        elif any(w in words for w in ["strategy", "pitch", "plan", "business"]):
            domain = "Business/Strategy"

        chips = []
        if posture == "razor":
            chips = [
                DynamicChip(label="+ Max 100 words", prompt_snippet="Limit response to under 100 words."),
                DynamicChip(label="+ Code only", prompt_snippet="Provide raw code only without explanations."),
                DynamicChip(label="+ Bullet points", prompt_snippet="Format response as bullet points."),
            ]
        elif posture == "maverick":
            chips = [
                DynamicChip(label="+ Punchy hook", prompt_snippet="Begin with an irresistible opening hook."),
                DynamicChip(label="+ Ban clichés", prompt_snippet="Avoid AI buzzwords like 'delve' or 'tapestry'."),
                DynamicChip(label="+ First-person voice", prompt_snippet="Write in a direct first-person voice."),
            ]
        else:
            chips = [
                DynamicChip(label="+ Strict TypeScript", prompt_snippet="Enforce strict TypeScript with zero any."),
                DynamicChip(label="+ Include unit tests", prompt_snippet="Include automated Vitest unit tests."),
                DynamicChip(label="+ Error boundaries", prompt_snippet="Add explicit error handling and boundaries."),
            ]

        filler_detected = []
        for filler in ["please", "can you", "i want you to", "could you", "help me"]:
            if filler in prompt.lower():
                filler_detected.append(filler)

        return SurgeryResponse(
            result=enhanced,
            enhanced_prompt=enhanced,
            clarifying_chips=chips,
            intent=IntentDiagnosis(
                domain=domain,
                reasoning_demand="Analytical" if posture == "architect" else "Generative",
                clarity_score=min(1.0, max(0.2, round(len(prompt.split()) / 20.0, 2))),
            ),
            pruned_filler=filler_detected,
            injected_clauses=[
                f"Active posture constraints ({posture})",
                "Explicit output contracts and edge case coverage",
            ],
            rationale=f"Sharpened original prompt for {domain} domain using {posture} posture while preserving 100% core intent.",
            provider="offline-deterministic",
            posture=posture,
        )


adapter = LLMProviderAdapter()
