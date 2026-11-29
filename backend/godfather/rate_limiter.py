import asyncio
import time
from typing import Any
from datetime import datetime, timedelta, timezone

from .config import settings


class TokenBucket:
    """Token bucket rate limiter."""
    
    def __init__(self, capacity: int, refill_rate: float):
        self.capacity = capacity
        self.tokens = capacity
        self.refill_rate = refill_rate  # tokens per second
        self.last_refill = time.time()
    
    def _refill(self):
        """Refill tokens based on time elapsed."""
        now = time.time()
        elapsed = now - self.last_refill
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_rate)
        self.last_refill = now
    
    async def acquire(self, tokens: int = 1) -> bool:
        """Try to acquire tokens."""
        self._refill()
        
        if self.tokens >= tokens:
            self.tokens -= tokens
            return True
        
        return False
    
    async def wait_for(self, tokens: int = 1):
        """Wait until tokens are available."""
        while not await self.acquire(tokens):
            await asyncio.sleep(0.1)
    
    def available(self) -> int:
        """Get available tokens."""
        self._refill()
        return int(self.tokens)


class RateLimiter:
    """Rate limiter for API calls and agent execution."""
    
    def __init__(self):
        # Global rate limit: 60 requests per minute
        self.global_bucket = TokenBucket(capacity=60, refill_rate=1.0)
        
        # Per-agent rate limits
        self.agent_buckets: dict[str, TokenBucket] = {}
        
        # Concurrent agent limit
        self.max_concurrent = settings.max_concurrent_agents
        self.active_agents: set[str] = set()
        self._agent_lock = asyncio.Lock()
    
    def get_agent_bucket(self, agent_id: str) -> TokenBucket:
        """Get or create a bucket for an agent."""
        if agent_id not in self.agent_buckets:
            # 10 requests per minute per agent
            self.agent_buckets[agent_id] = TokenBucket(capacity=10, refill_rate=10/60)
        return self.agent_buckets[agent_id]
    
    async def check_rate_limit(self, agent_id: str | None = None) -> tuple[bool, str]:
        """Check if request is within rate limits."""
        # Check global limit
        if not await self.global_bucket.acquire(1):
            return False, "Global rate limit exceeded. Please wait."
        
        # Check agent limit if specified
        if agent_id:
            agent_bucket = self.get_agent_bucket(agent_id)
            if not await agent_bucket.acquire(1):
                return False, f"Agent {agent_id} rate limit exceeded. Please wait."
        
        return True, ""
    
    async def acquire_agent_slot(self, agent_id: str) -> bool:
        """Acquire a slot for agent execution."""
        async with self._agent_lock:
            if len(self.active_agents) >= self.max_concurrent:
                return False
            self.active_agents.add(agent_id)
            return True
    
    async def release_agent_slot(self, agent_id: str):
        """Release agent execution slot."""
        async with self._agent_lock:
            self.active_agents.discard(agent_id)
    
    async def wait_for_slot(self, agent_id: str, timeout: float = 60.0) -> bool:
        """Wait for an available slot."""
        start = time.time()
        while time.time() - start < timeout:
            if await self.acquire_agent_slot(agent_id):
                return True
            await asyncio.sleep(0.5)
        return False
    
    def get_status(self) -> dict:
        """Get current rate limiter status."""
        return {
            "global_available": self.global_bucket.available(),
            "global_capacity": self.global_bucket.capacity,
            "max_concurrent": self.max_concurrent,
            "active_agents": len(self.active_agents),
            "agent_buckets": {
                agent: bucket.available()
                for agent, bucket in self.agent_buckets.items()
            },
        }


class CostTracker:
    """Tracks API costs and usage."""
    
    def __init__(self):
        self.daily_budget = 100.0  # $100 per day
        self.total_spent = 0.0
        self.daily_spent = 0.0
        self.last_reset = datetime.now(timezone.utc).date()
    
    def _reset_daily(self):
        """Reset daily counter if needed."""
        today = datetime.now(timezone.utc).date()
        if today > self.last_reset:
            self.daily_spent = 0.0
            self.last_reset = today
    
    def add_cost(self, amount: float, agent_id: str | None = None):
        """Add a cost to the tracker."""
        self._reset_daily()
        self.total_spent += amount
        self.daily_spent += amount
    
    def check_budget(self) -> tuple[bool, str]:
        """Check if within budget."""
        self._reset_daily()
        
        if self.daily_spent >= self.daily_budget:
            return False, f"Daily budget exceeded: ${self.daily_spent:.2f}/${self.daily_budget:.2f}"
        
        remaining = self.daily_budget - self.daily_spent
        if remaining < 10:
            return True, f"Warning: Only ${remaining:.2f} remaining in daily budget"
        
        return True, ""
    
    def get_status(self) -> dict:
        """Get cost tracker status."""
        self._reset_daily()
        return {
            "total_spent": self.total_spent,
            "daily_spent": self.daily_spent,
            "daily_budget": self.daily_budget,
            "daily_remaining": self.daily_budget - self.daily_spent,
        }


# Global instances
rate_limiter = RateLimiter()
cost_tracker = CostTracker()
