from typing import List, Literal, Optional
from pydantic import BaseModel, Field

PostureType = Literal["architect", "razor", "maverick"]
EnhanceMode = Literal["fast", "surgery"]


class EnhanceRequest(BaseModel):
    prompt: str = Field(..., max_length=4000, description="The raw prompt to enhance")
    posture: PostureType = Field(default="architect", description="Enhancement posture style")
    mode: EnhanceMode = Field(default="fast", description="fast for streaming/text or surgery for structured Pydantic analysis")
    stream: bool = Field(default=False, description="Whether to stream the output")


class DynamicChip(BaseModel):
    label: str = Field(description="Short, punchy 3-6 word constraint chip, e.g. '+ Target Node.js 22 LTS'")
    prompt_snippet: str = Field(description="Exact constraint text injected if clicked")


class IntentDiagnosis(BaseModel):
    domain: str = Field(description="Detected domain, e.g. Technical/Systems, Narrative, Business, Analytical")
    reasoning_demand: str = Field(description="Factual, Multi-step, Analytical, or Generative")
    clarity_score: float = Field(description="0.0 to 1.0 assessment of original prompt completeness")


class SurgeryResponse(BaseModel):
    result: str = Field(default="", description="The enhanced prompt text")
    enhanced_prompt: str = Field(description="The final, production-ready enhanced prompt text without chatter")
    clarifying_chips: List[DynamicChip] = Field(default_factory=list, description="Top 3 high-impact dynamic clarifying chips for this specific prompt")
    intent: IntentDiagnosis = Field(description="Diagnosis of user intent and domain")
    pruned_filler: List[str] = Field(default_factory=list, description="Specific filler words, conversational apologies, or fluff pruned")
    injected_clauses: List[str] = Field(default_factory=list, description="Specific technical constraints, roles, or structure added")
    rationale: str = Field(default="", description="1-2 sentence engineering justification of what was changed and why")
    provider: str = Field(default="gemini", description="AI provider that generated this response")
    posture: PostureType = Field(default="architect", description="Active posture used")
