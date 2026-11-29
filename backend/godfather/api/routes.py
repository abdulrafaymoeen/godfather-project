from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from typing import Any
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from pydantic import BaseModel

from ..models import Message, Mission, Operation
from ..database import get_db
from ..agents.registry import list_agents, load_agent, update_agent_config
from ..workflow import godfather_app
from ..consigliere import consigliere
from ..rate_limiter import rate_limiter, cost_tracker
from ..config import local_browser_request, settings
from ..websocket_manager import websocket_manager
from ..skills import skills_library
from ..file_lock import lock_manager


def _extract_text(content) -> str:
    """Extract plain text from LangChain message content (handles thinking model list output)."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = [
            p.get("text", "") if isinstance(p, dict) else str(p)
            for p in content
            if not (isinstance(p, dict) and p.get("type") == "thinking")
        ]
        return "\n".join(p for p in parts if p)
    return str(content)


router = APIRouter()


class ChatRequest(BaseModel):
    message: str
    mission_id: str | None = None


class ExecuteRequest(BaseModel):
    agent_id: str
    prompt: str
    mission_id: str | None = None


@router.get("/mission/spec")
async def get_mission_spec():
    """Get the current mission spec file content."""
    spec_path = settings.godfather_dir / "mission.md"
    if not spec_path.exists():
        return {"content": "# Mission Specification\n\nDiscuss with Godfather to build this spec."}
    with open(spec_path, "r", encoding="utf-8") as f:
        return {"content": f.read()}

class SpecUpdate(BaseModel):
    content: str

@router.put("/mission/spec")
async def update_mission_spec(data: SpecUpdate):
    """Update the mission spec file content."""
    spec_path = settings.godfather_dir / "mission.md"
    with open(spec_path, "w", encoding="utf-8") as f:
        f.write(data.content)
    return {"status": "ok"}

@router.get("/config")
async def get_config():
    """Return the fields shown by the local dashboard."""
    return {
        "workspace_root": str(settings.project_root.absolute()),
        "vertex_ai": {
            "project_id": settings.project_id,
            "location": settings.location,
            "model": settings.model,
        },
    }

class ConfigUpdate(BaseModel):
    project_id: str
    location: str
    model: str

@router.put("/config")
async def update_config(config_data: ConfigUpdate):
    """Update Vertex AI configuration."""
    config_path = settings.godfather_dir / "config.default.json"
    if config_path.exists():
        with open(config_path) as f:
            data = json.load(f)
        
        if "vertex_ai" not in data:
            data["vertex_ai"] = {}
            
        data["vertex_ai"]["project_id"] = config_data.project_id
        data["vertex_ai"]["location"] = config_data.location
        data["vertex_ai"]["model"] = config_data.model
        
        with open(config_path, "w") as f:
            json.dump(data, f, indent=4)
            
        # Update current running settings
        settings.project_id = config_data.project_id
        settings.location = config_data.location
        settings.model = config_data.model
        
        from ..gemini_client import gemini_client
        gemini_client.model = config_data.model
        gemini_client.project_id = config_data.project_id
        gemini_client.location = config_data.location
        # Force re-init next time
        gemini_client._initialized = False
        
        return {"status": "ok"}
    return {"error": "Config not found"}

@router.get("/agents")
async def get_agents():
    return await list_agents()


class AgentUpdate(BaseModel):
    system_prompt: str
    temperature: float
    max_tokens: int
    model: str
    capabilities: list[str]
    tools: list[str]


@router.put("/agents/{agent_id}")
async def update_agent(agent_id: str, agent_data: AgentUpdate):
    async for db in get_db():
        await db.execute(
            """
            UPDATE agents
            SET system_prompt = ?, temperature = ?, max_tokens = ?, model = ?, capabilities = ?, tools = ?
            WHERE id = ?
            """,
            (
                agent_data.system_prompt,
                agent_data.temperature,
                agent_data.max_tokens,
                agent_data.model,
                json.dumps(agent_data.capabilities),
                json.dumps(agent_data.tools),
                agent_id,
            ),
        )
        await db.commit()
        
    await update_agent_config(agent_id, {
        "system_prompt": agent_data.system_prompt,
        "temperature": agent_data.temperature,
        "max_tokens": agent_data.max_tokens,
        "model": agent_data.model,
        "capabilities": agent_data.capabilities,
        "tools": agent_data.tools,
    })
    
    return {"status": "ok"}

@router.get("/agents/{agent_id}")
async def get_agent(agent_id: str):
    return await load_agent(agent_id)


@router.post("/missions")
async def create_mission(description: str):
    mission_id = f"mission-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6]}"
    mission = Mission(mission_id=mission_id, description=description)
    
    async for db in get_db():
        await db.execute(
            "INSERT INTO missions (mission_id, description, status, created_at) VALUES (?, ?, ?, ?)",
            (mission.mission_id, mission.description, mission.status, mission.created_at)
        )
        await db.commit()
        return mission


@router.get("/missions")
async def list_missions():
    async for db in get_db():
        async with db.execute("SELECT * FROM missions ORDER BY created_at DESC") as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


@router.get("/missions/{mission_id}")
async def get_mission(mission_id: str):
    async for db in get_db():
        async with db.execute("SELECT * FROM missions WHERE mission_id = ?", (mission_id,)) as cursor:
            row = await cursor.fetchone()
            if row:
                return dict(row)
    return {"error": "Mission not found"}


@router.post("/chat")
async def chat(request: ChatRequest):
    """Execute a chat message through the Godfather workflow."""
    mission_id = request.mission_id or f"mission-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6]}"
    
    async for db in get_db():
        await db.execute(
            "INSERT OR IGNORE INTO missions (mission_id, description, status, created_at) VALUES (?, ?, ?, ?)",
            (mission_id, request.message, "in_progress", datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
        )
        await db.commit()
    
    try:
        initial_state = {
            "user_input": request.message,
            "messages": [("user", request.message)],
            "files_modified": [],
            "operations_completed": [],
        }
        result = await godfather_app.ainvoke(initial_state, {"configurable": {"thread_id": mission_id}})
    except Exception as e:
        import traceback
        print(f"[ERROR] Workflow failed: {e}")
        print(f"[ERROR] Traceback: {traceback.format_exc()}")
        return {"error": str(e), "traceback": traceback.format_exc()}
    
    return {
        "mission_id": mission_id,
        "messages": result["messages"],
        "files_modified": result["files_modified"],
        "operations_completed": result["operations_completed"],
    }


@router.post("/execute")
async def execute_agent(request: ExecuteRequest):
    """Execute a specific agent with a prompt."""
    if not settings.enable_cloud_calls:
        raise HTTPException(status_code=503, detail="Remote model calls are disabled.")
    allowed, message = await rate_limiter.check_rate_limit(request.agent_id)
    if not allowed:
        return {"error": message}
    
    within_budget, budget_msg = cost_tracker.check_budget()
    if not within_budget:
        return {"error": budget_msg}
    
    agent = await load_agent(request.agent_id)
    if not agent:
        return {"error": f"Agent {request.agent_id} not found"}
    
    from ..gemini_client import gemini_client
    
    response, token_usage = await gemini_client.generate(
        prompt=request.prompt,
        system_prompt=agent.system_prompt,
        temperature=agent.temperature,
        max_tokens=agent.max_tokens,
        agent_id=request.agent_id,
        mission_id=request.mission_id,
    )
    
    cost_tracker.add_cost(token_usage.total_cost_usd)
    
    return {
        "response": response,
        "agent_id": request.agent_id,
        "token_usage": {
            "input_tokens": token_usage.input_tokens,
            "output_tokens": token_usage.output_tokens,
            "cost_usd": token_usage.total_cost_usd,
        },
    }


@router.get("/cost/summary")
async def get_cost_summary(mission_id: str | None = None):
    async for db in get_db():
        query = "SELECT SUM(total_cost_usd) as total FROM token_usage"
        params = []
        if mission_id:
            query += " WHERE mission_id = ?"
            params.append(mission_id)
        async with db.execute(query, params) as cursor:
            row = await cursor.fetchone()
            total = row[0] if row and row[0] else 0.0
        
        if mission_id:
            by_agent_query = """
                SELECT agent_id, agent_role, SUM(total_cost_usd) as cost, COUNT(*) as calls
                FROM token_usage WHERE mission_id = ?
                GROUP BY agent_id
            """
            async with db.execute(by_agent_query, (mission_id,)) as cursor:
                agents = [dict(row) for row in cursor.fetchall()]
            return {"mission_id": mission_id, "total_cost_usd": total, "by_agent": agents}
        
        return {"total_cost_usd": total}


@router.get("/cost/daily")
async def get_daily_cost(days: int = 7):
    async for db in get_db():
        query = """
            SELECT DATE(timestamp) as date, SUM(total_cost_usd) as cost
            FROM token_usage
            WHERE timestamp >= DATE('now', '-' || ? || ' days')
            GROUP BY DATE(timestamp)
            ORDER BY date
        """
        async with db.execute(query, (days,)) as cursor:
            rows = await cursor.fetchall()
            return [{"date": row[0], "cost_usd": row[1]} for row in rows]


@router.get("/rate-limiter/status")
async def get_rate_limiter_status():
    return rate_limiter.get_status()


@router.get("/cost/tracker")
async def get_cost_tracker():
    return cost_tracker.get_status()


@router.get("/registry")
async def get_registry():
    registry_file = settings.project_root / ".godfather" / "registry.json"
    if registry_file.exists():
        with open(registry_file) as f:
            return json.load(f)
    return {"registry": {}, "project": "unknown", "version": "0.0.0"}


@router.post("/registry/scan")
async def scan_file(path: str):
    raise HTTPException(status_code=501, detail="Workspace file scanning is disabled in this test build.")


@router.get("/reports")
async def get_reports():
    async for db in get_db():
        async with db.execute("SELECT * FROM consistency_reports ORDER BY generated_at DESC LIMIT 10") as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


@router.post("/reports/generate")
async def generate_report(mission_id: str | None = None):
    """Generate a consistency report."""
    report = await consigliere.generate_consistency_report(mission_id)
    return report


@router.get("/integrity-notes")
async def get_integrity_notes(status: str | None = None):
    async for db in get_db():
        query = "SELECT * FROM integrity_notes"
        params = []
        if status:
            query += " WHERE status = ?"
            params.append(status)
        query += " ORDER BY created_at DESC"
        async with db.execute(query, params) as cursor:
            rows = await cursor.fetchall()
            return [dict(row) for row in rows]


@router.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket):
    if not local_browser_request(websocket.headers):
        await websocket.close(code=1008)
        return
    await websocket.accept()
    
    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            
            message = message_data.get("message", "")
            mission_id = message_data.get("mission_id")
            
            if not message:
                await websocket.send_json({"error": "Empty message"})
                continue
            
            mission_id = mission_id or f"mission-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6]}"
            
            async for db in get_db():
                await db.execute(
                    "INSERT OR IGNORE INTO missions (mission_id, description, status, created_at) VALUES (?, ?, ?, ?)",
                    (mission_id, message, "in_progress", datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
                )
                await db.commit()
            
            await websocket.send_json({
                "type": "status",
                "mission_id": mission_id,
                "status": "processing",
            })
            
            initial_state = {
                "user_input": message,
                "messages": [("user", message)],
                "files_modified": [],
                "operations_completed": [],
            }
            result = await godfather_app.ainvoke(initial_state, {"configurable": {"thread_id": mission_id}})
            
            for msg in result["messages"]:
                if hasattr(msg, "content"):
                    agent = getattr(msg, "type", "assistant")
                    content = _extract_text(msg.content)
                    ts = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
                else:
                    agent = msg.get("agent", "assistant")
                    content = _extract_text(msg.get("content", ""))
                    ts = msg.get("timestamp", datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
                await websocket.send_json({
                    "type": "message",
                    "agent": agent,
                    "content": content,
                    "timestamp": ts,
                })
            
            await websocket.send_json({
                "type": "complete",
                "mission_id": mission_id,
                "files_modified": result["files_modified"],
                "operations_completed": result["operations_completed"],
            })
    
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"error": str(e)})
        except:
            pass


@router.websocket("/ws/agents")
async def websocket_agents(websocket: WebSocket):
    if not local_browser_request(websocket.headers):
        await websocket.close(code=1008)
        return
    await websocket_manager.connect(websocket)
    
    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            await websocket.send_json({"status": "ok"})
    
    except WebSocketDisconnect:
        websocket_manager.disconnect(websocket)
    except Exception as e:
        try:
            await websocket_manager.send_error(str(e))
        except:
            pass


@router.get("/skills")
async def get_skills():
    """Get list of available skills."""
    return skills_library.list_skills()


@router.post("/skills/{skill_id}/invoke")
async def invoke_skill(skill_id: str, parameters: dict):
    """Invoke a specific skill with parameters."""
    result = skills_library.invoke_skill(skill_id, **parameters)
    return {"skill_id": skill_id, "result": result}


@router.post("/embeddings/embed")
async def embed_file(path: str):
    raise HTTPException(status_code=501, detail="Workspace file embeddings are disabled in this test build.")


@router.post("/embeddings/search")
async def search_embeddings(query: str, top_k: int = 5):
    raise HTTPException(status_code=501, detail="Embedding search is disabled in this test build.")


@router.get("/locks/status")
async def get_lock_status():
    """Get current file lock status."""
    return lock_manager.get_status()


@router.post("/locks/release/{agent_id}")
async def release_agent_locks(agent_id: str):
    """Release all locks held by an agent."""
    lock_manager.release_all_agent_locks(agent_id)
    return {"status": "released", "agent_id": agent_id}
