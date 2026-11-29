import json
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

from .config import settings

class JDFile(BaseModel):
    agent_id: str
    tier: int
    role: str
    system_prompt: str
    temperature: float
    tool_access: List[str]
    naming_conventions: Dict[str, str]
    constraints: List[str]
    escalation_chain: List[str]
    max_context_utilization: float = Field(default=0.45)
    reset_policy: str = Field(default="on_threshold")

class SessionState(BaseModel):
    agent_id: str
    operation_id: str
    task: str
    progress: Dict[str, Any]
    pending_decisions: List[str]
    consigliere_notes: List[Dict[str, Any]]
    last_file_context: Dict[str, Any]
    reset_reason: str
    reset_count: int
    timestamp: str

def get_jd_file_path(agent_id: str) -> Path:
    return settings.project_root / ".godfather" / "agents" / f"{agent_id}.json"

def load_jd_file(agent_id: str) -> Optional[JDFile]:
    jd_file_path = get_jd_file_path(agent_id)
    if not jd_file_path.exists():
        return None
    with open(jd_file_path, "r") as f:
        data = json.load(f)
    return JDFile(**data)

def save_jd_file(jd_file: JDFile):
    jd_file_path = get_jd_file_path(jd_file.agent_id)
    jd_file_path.parent.mkdir(parents=True, exist_ok=True)
    with open(jd_file_path, "w") as f:
        json.dump(jd_file.dict(), f, indent=2)

def get_session_state_path(agent_id: str) -> Path:
    return settings.project_root / ".godfather" / "sessions" / agent_id / "state.json"

def load_session_state(agent_id: str) -> Optional[SessionState]:
    session_state_path = get_session_state_path(agent_id)
    if not session_state_path.exists():
        return None
    with open(session_state_path, "r") as f:
        data = json.load(f)
    return SessionState(**data)

def save_session_state(session_state: SessionState):
    session_state_path = get_session_state_path(session_state.agent_id)
    session_state_path.parent.mkdir(parents=True, exist_ok=True)
    with open(session_state_path, "w") as f:
        json.dump(session_state.dict(), f, indent=2)
