"""WebSocket event broadcast system for real-time updates."""
import json
from typing import Any, Set
from fastapi import WebSocket
from datetime import datetime, timezone


class WebSocketManager:
    """Manages WebSocket connections and broadcasts events."""
    
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
    
    async def connect(self, websocket: WebSocket):
        """Accept a new WebSocket connection."""
        await websocket.accept()
        self.active_connections.add(websocket)
    
    def disconnect(self, websocket: WebSocket):
        """Remove a WebSocket connection."""
        self.active_connections.discard(websocket)
    
    async def broadcast(self, event_type: str, payload: dict):
        """Broadcast an event to all connected clients."""
        message = {
            "type": event_type,
            "payload": payload,
            "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
        
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.append(connection)
        
        # Remove disconnected clients
        for conn in disconnected:
            self.disconnect(conn)
    
    async def send_agent_message(self, agent_id: str, content: str, mission_id: str | None = None, tokens: int = 0, cost: float = 0.0):
        """Broadcast an agent message."""
        await self.broadcast("agent:message", {
            "agent": agent_id,
            "content": content,
            "mission_id": mission_id,
            "tokens": tokens,
            "cost": cost,
        })
    
    async def send_mission_progress(self, mission_id: str, phase: str, status: str, details: dict | None = None):
        """Broadcast mission progress update."""
        await self.broadcast("mission:progress", {
            "mission_id": mission_id,
            "phase": phase,
            "status": status,
            "details": details or {},
        })
    
    async def send_cost_update(self, agent_id: str, cost_usd: float, tokens: int, mission_id: str | None = None):
        """Broadcast cost update."""
        await self.broadcast("cost:update", {
            "agent": agent_id,
            "cost_usd": cost_usd,
            "tokens": tokens,
            "mission_id": mission_id,
        })
    
    async def send_file_changed(self, file_path: str, agent_id: str | None = None):
        """Broadcast file change event."""
        await self.broadcast("file:changed", {
            "file_path": file_path,
            "agent": agent_id,
        })
    
    async def send_consigliere_auto_fix(self, file_path: str, fixes: list[dict]):
        """Broadcast Consigliere auto-fix event."""
        await self.broadcast("consigliere:auto_fix", {
            "file_path": file_path,
            "fixes": fixes,
        })
    
    async def send_consigliere_report(self, report_id: str, summary: str, adherence_score: float):
        """Broadcast Consigliere report event."""
        await self.broadcast("consigliere:report", {
            "report_id": report_id,
            "summary": summary,
            "adherence_score": adherence_score,
        })
    
    async def send_agent_status(self, agent_id: str, status: str, current_task: str | None = None):
        """Broadcast agent status update."""
        await self.broadcast("agent:status", {
            "agent_id": agent_id,
            "status": status,
            "current_task": current_task,
        })
    
    async def send_error(self, error: str, context: dict | None = None):
        """Broadcast error event."""
        await self.broadcast("error", {
            "error": error,
            "context": context or {},
        })
    
    def get_connection_count(self) -> int:
        """Get the number of active connections."""
        return len(self.active_connections)


# Global instance
websocket_manager = WebSocketManager()
