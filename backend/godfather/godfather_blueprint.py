from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

class Mission(BaseModel):
    mission_id: str
    description: str
    status: str = Field(default="pending")
    created_at: str
    completed_at: Optional[str] = None
    godfather_summary: Optional[str] = None

class Edict(BaseModel):
    edict_id: str
    mission_id: str
    objective: str
    acceptance_criteria: List[str]
    constraints: List[str]
    deadline: Optional[str] = None

class Operation(BaseModel):
    operation_id: str
    edict_id: str
    assigned_to: str
    task: str
    files_to_create: List[str]
    files_to_modify: List[str]
    test_requirements: str

class Deliverable(BaseModel):
    operation_id: str
    files_written: List[str]
    tests_run: int
    tests_passed: int
    self_correction_log: str

class Message(BaseModel):
    message_id: str
    timestamp: str
    type: str
    from_agent: str
    to_agent: str
    correlation_id: str
    payload: Dict[str, Any]
    priority: str
    ttl_seconds: int
    status: str

class ContextReset(BaseModel):
    reset_id: str
    agent_id: str
    operation_id: str
    reason: str
    context_utilization_at_reset: float
    reset_count: int
    timestamp: str
    state_snapshot_json: str

class TokenUsage(BaseModel):
    id: int | None = None
    agent_id: str
    agent_role: str = "unknown"
    tier: int = 0
    mission_id: str | None = None
    operation_id: str | None = None
    skill_id: str | None = None
    input_tokens: int
    output_tokens: int
    cached_input_tokens: int = 0
    input_cost_usd: float = 0.0
    output_cost_usd: float = 0.0
    cache_read_cost_usd: float = 0.0
    total_cost_usd: float = 0.0
    model: str = "gemini-2.5-pro"
    latency_ms: int = 0
    context_utilization: float | None = None
    was_reset: bool = False
    timestamp: str | None = None

class ConsistencyReport(BaseModel):
    report_id: str
    mission_id: str
    generated_at: str
    total_identifiers: int
    new_registrations: int
    auto_fixes: int
    conflicts: int
    adherence_score: float
    summary_json: str

class IntegrityNote(BaseModel):
    note_id: str
    severity: str
    summary: str
    details_json: str
    status: str
    created_at: str
    resolved_at: Optional[str] = None
    resolution: Optional[str] = None
