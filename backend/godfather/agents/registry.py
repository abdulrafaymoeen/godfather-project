import json
import re
from pathlib import Path
from typing import Any
from pydantic import BaseModel


class AgentConfig(BaseModel):
    id: str
    name: str
    tier: int
    role: str
    system_prompt: str
    temperature: float
    max_tokens: int
    model: str
    capabilities: list[str]
    subordinates: list[str] = []
    superior: str | None = None
    tools: list[str] = []


class Agent:
    def __init__(self, config: AgentConfig):
        self.id = config.id
        self.name = config.name
        self.tier = config.tier
        self.role = config.role
        self.system_prompt = config.system_prompt
        self.temperature = config.temperature
        self.max_tokens = config.max_tokens
        self.model = config.model
        self.capabilities = config.capabilities
        self.subordinates = config.subordinates
        self.superior = config.superior
        self.tools = config.tools
        self.status = "idle"
        self.current_operation_id = None
        self.context_utilization = 0.0
        self.last_heartbeat = None
    
    async def execute(self, prompt: str, context: dict[str, Any]) -> str:
        from ..gemini_client import gemini_client
        response, _ = await gemini_client.generate(
            prompt=prompt,
            system_prompt=self.system_prompt,
            temperature=self.temperature,
            max_tokens=self.max_tokens,
            agent_id=self.id,
        )
        return response


def get_agents_dir() -> Path:
    from ..config import settings
    return settings.project_root / ".godfather" / "agents"


# In-memory registry
_agent_registry: dict[str, Agent] = {}


def register_agent(agent: Agent):
    _agent_registry[agent.id] = agent


def get_agent(agent_id: str) -> Agent | None:
    return _agent_registry.get(agent_id)


async def load_agent(agent_id: str) -> Agent | None:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", agent_id):
        return None
    agent = _agent_registry.get(agent_id)
    if agent:
        return agent
    
    agents_dir = get_agents_dir()
    
    # Try different naming conventions
    possible_names = [
        f"{agent_id}.json",
        f"{agent_id.replace('-', '_')}.json",
    ]
    
    for name in possible_names:
        agent_file = agents_dir / name
        if agent_file.is_file() and agent_file.resolve().parent == agents_dir.resolve():
            with open(agent_file) as f:
                config_data = json.load(f)
            config = AgentConfig(**config_data)
            agent = Agent(config)
            register_agent(agent)
            return agent
    
    return None


async def list_agents() -> list[dict]:
    return [
        {
            "id": agent.id,
            "name": agent.name,
            "tier": agent.tier,
            "role": agent.role,
            "system_prompt": agent.system_prompt,
            "temperature": agent.temperature,
            "max_tokens": agent.max_tokens,
            "model": agent.model,
            "capabilities": agent.capabilities,
            "subordinates": agent.subordinates,
            "superior": agent.superior,
            "tools": agent.tools,
            "status": agent.status,
            "current_operation_id": agent.current_operation_id,
            "context_utilization": agent.context_utilization,
            "last_heartbeat": agent.last_heartbeat,
        }
        for agent in _agent_registry.values()
    ]


async def update_agent_config(agent_id: str, new_data: dict) -> bool:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", agent_id):
        return False
    agent = _agent_registry.get(agent_id)
    if not agent:
        return False
        
    # Update memory
    for k, v in new_data.items():
        if hasattr(agent, k):
            setattr(agent, k, v)
            
    # Update JSON
    agents_dir = get_agents_dir()
    possible_names = [f"{agent_id}.json", f"{agent_id.replace('-', '_')}.json"]
    for name in possible_names:
        agent_file = agents_dir / name
        if agent_file.is_file() and agent_file.resolve().parent == agents_dir.resolve():
            with open(agent_file, "r") as f:
                data = json.load(f)
            data.update(new_data)
            with open(agent_file, "w") as f:
                json.dump(data, f, indent=2)
            break
            
    return True

async def initialize_registry():
    agents_dir = get_agents_dir()
    if agents_dir.exists():
        for agent_file in agents_dir.glob("*.json"):
            if not agent_file.is_file() or agent_file.resolve().parent != agents_dir.resolve():
                continue
            with open(agent_file) as f:
                config_data = json.load(f)
            config = AgentConfig(**config_data)
            agent = Agent(config)
            register_agent(agent)
