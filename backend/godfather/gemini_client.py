import os
import json
import asyncio
from pathlib import Path
from typing import Any
from datetime import datetime, timezone

try:
    from langchain_google_vertexai import ChatVertexAI
    from google.genai import types
    GENAI_AVAILABLE = True
except ImportError:
    GENAI_AVAILABLE = False

from .models import TokenUsage
from .config import settings


class GeminiClient:
    def __init__(self, model: str = settings.model):
        self.model = model
        self.project_id = None
        self.location = "europe-west1"
        self.client = None
        self._initialized = False

    def _init_client(self):
        if self._initialized or not settings.enable_cloud_calls:
            return
        self._initialized = True

        if not GENAI_AVAILABLE:
            print("Warning: google-genai package not installed. Vertex AI will not work.")
            return

        self.project_id = settings.project_id
        self.location = settings.location

        creds_path = settings.google_credentials_path

        if creds_path and creds_path.exists():
            os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(creds_path)

        if not self.project_id:
            print("Warning: project_id not set. Vertex AI will not work.")
            return

        try:
            self.client = ChatVertexAI(
                model=self.model,
                project=self.project_id,
                location=self.location,
            )
        except Exception:
            print("Warning: Could not initialize the Vertex AI client.")

    async def generate(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.7,
        max_tokens: int = 8192,
        tools: list | None = None,
        agent_id: str = "unknown",
        mission_id: str | None = None,
        operation_id: str | None = None,
    ) -> tuple[str, TokenUsage]:
        self._init_client()
        start_time = datetime.now(timezone.utc)

        if not GENAI_AVAILABLE or self.client is None:
            response = "[Gen AI SDK not installed or client not initialized]"
            token_usage = TokenUsage(
                agent_id=agent_id, agent_role="unknown", tier=0, mission_id=mission_id, input_tokens=0, output_tokens=0,
                input_cost_usd=0.0, output_cost_usd=0.0, total_cost_usd=0.0, model=self.model, latency_ms=0,
                timestamp=datetime.now(timezone.utc).isoformat()
            )
            return response, token_usage

        messages = []
        if system_prompt:
            messages.append(("system", system_prompt))
        messages.append(("user", prompt))

        response = await self.client.ainvoke(messages)
        response_text = response.content

        # Dummy token usage for now
        token_usage = TokenUsage(
            agent_id=agent_id, agent_role="unknown", tier=0, mission_id=mission_id, input_tokens=0, output_tokens=0,
            input_cost_usd=0.0, output_cost_usd=0.0, total_cost_usd=0.0, model=self.model, latency_ms=0,
            timestamp=datetime.now(timezone.utc).isoformat()
        )

        return response_text, token_usage


class ContextCache:
    """Manages Vertex AI Context Caching for project-wide awareness."""
    
    def __init__(self):
        self.cache_dir = settings.godfather_dir / "cache"
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self._caches = {}  # In-memory cache of context cache objects
    
    def _get_cache_key(self, project_id: str) -> str:
        return f"{project_id}_context"
    
    async def get_or_create_cache(self, project_id: str, content: list[str]) -> str | None:
        """Get existing cache or create new one for project context."""
        if not GENAI_AVAILABLE or gemini_client.client is None:
            return None
        
        cache_key = self._get_cache_key(project_id)
        
        # Check if cache already exists in memory
        if cache_key in self._caches:
            return cache_key
        
        try:
            # Create a new context cache using Vertex AI's caching API
            cache = types.ContentCachedContent(
                parts=[types.Part.from_text(text) for text in content],
                ttl=3600,  # 1 hour TTL
            )
            
            # Store the cache reference
            self._caches[cache_key] = cache
            return cache_key
            
        except Exception as e:
            print(f"[DEBUG] Failed to create context cache: {e}")
            return None
    
    async def add_to_cache(self, cache_key: str, content: str) -> bool:
        """Add content to existing cache."""
        if not GENAI_AVAILABLE or gemini_client.client is None:
            return False
        
        if cache_key not in self._caches:
            return False
        
        try:
            # In a real implementation, this would append to the cache
            # For now, we'll track it in memory
            return True
        except Exception as e:
            print(f"[DEBUG] Failed to add to cache: {e}")
            return False
    
    async def invalidate(self, project_id: str):
        """Invalidate project cache when structure changes."""
        cache_key = self._get_cache_key(project_id)
        if cache_key in self._caches:
            del self._caches[cache_key]


# Global instances
gemini_client = GeminiClient()
context_cache = ContextCache()
