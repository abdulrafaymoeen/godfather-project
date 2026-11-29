from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager
import aiosqlite
import json
import uuid
from pathlib import Path
from datetime import datetime, timezone

from .database import DB_SCHEMA, init_db, get_db
from .agents.registry import initialize_registry
from .api import routes
from .workflow import godfather_app as workflow
from .config import LOCAL_ORIGINS, local_browser_request, settings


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


@asynccontextmanager
async def lifespan(app: FastAPI):
    godfather_dir = settings.project_root / ".godfather"
    godfather_dir.mkdir(parents=True, exist_ok=True)
    
    db_path = godfather_dir / "godfather.db"
    async with aiosqlite.connect(db_path) as db:
        await db.executescript(DB_SCHEMA)
        await db.commit()
    
    await initialize_registry()
    
    print("Console Godfather Project test build initialized")
    yield


app = FastAPI(title="Console Godfather Project", version="0.1.0", lifespan=lifespan)

app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(LOCAL_ORIGINS),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def protect_local_requests(request: Request, call_next):
    if not local_browser_request(request.headers):
        return JSONResponse({"detail": "Open the local dashboard to use this API."}, status_code=403)
    return await call_next(request)


app.include_router(routes.router, prefix="/api")


@app.get("/")
async def root():
    return {"status": "legacy-test-build", "name": "Console Godfather Project"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.websocket("/ws/chat")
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
            action = message_data.get("action", "chat")
            mission_id = message_data.get("mission_id")
            if not message and action != "begin":
                await websocket.send_json({"error": "Empty message"})
                continue
            mission_id = mission_id or f"mission-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6]}"
            async for db in get_db():
                await db.execute(
                    "INSERT OR IGNORE INTO missions (mission_id, description, status, created_at) VALUES (?, ?, ?, ?)",
                    (mission_id, message, "in_progress", datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
                )
                await db.commit()
            
            phase = "execution" if action == "begin" else "planning"
            await websocket.send_json({"type": "status", "mission_id": mission_id, "status": "processing", "phase": phase})
            
            # Start workflow with specific phase
            initial_state = {
                "user_input": message,
                "messages": [("user", message)],
                "files_modified": [],
                "operations_completed": [],
            }
            result = await workflow.ainvoke(initial_state, {"configurable": {"thread_id": mission_id}})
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


@app.websocket("/ws/agents")
async def websocket_agents(websocket: WebSocket):
    if not local_browser_request(websocket.headers):
        await websocket.close(code=1008)
        return
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            await websocket.send_json({"status": "ok"})
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"error": str(e)})
        except:
            pass
