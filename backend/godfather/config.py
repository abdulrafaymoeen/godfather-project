import json
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )
    
    google_credentials_path: Path | None = None
    project_root: Path = Path(__file__).parent.parent.parent  # Go up from backend/godfather/config.py to project root
    godfather_dir: Path = project_root / ".godfather"
    database_path: Path = project_root / ".godfather" / "godfather.db"
    
    # Agent settings
    max_concurrent_agents: int = 5
    
    # Vertex AI
    enable_cloud_calls: bool = False
    project_id: str = ""
    location: str = "us-central1"
    model: str = "gemini-2.5-pro"
    
    # Rate limits
    rate_limit_requests: int = 60
    rate_limit_window: int = 60
    
    # Cost budget
    daily_budget_usd: float = 50.0
    mission_budget_usd: float = 10.0

    @classmethod
    def load_from_config(cls, config_path: Path | None = None) -> "Settings":
        if config_path is None:
            # First try relative to current directory
            config_path = Path(".godfather/config.default.json")
            if not config_path.exists():
                # Try relative to project root
                config_path = Path(__file__).parent.parent.parent / ".godfather" / "config.default.json"
        
        
        if config_path.exists():
            with open(config_path) as f:
                config = json.load(f)
            
            
            settings = cls()
            settings.project_id = config.get("vertex_ai", {}).get("project_id", "")
            settings.location = config.get("vertex_ai", {}).get("location", "europe-west1")
            settings.model = config.get("vertex_ai", {}).get("model", "gemini-2.5-pro")
            
            creds_path = config.get("google_credentials_path")
            if creds_path:
                # Make credentials path relative to project root
                if not Path(creds_path).is_absolute():
                    creds_path = Path(__file__).parent.parent.parent / creds_path
                settings.google_credentials_path = creds_path
            
            cost_budget = config.get("cost_budget", {})
            settings.daily_budget_usd = cost_budget.get("daily_limit_usd", 50.0)
            settings.mission_budget_usd = cost_budget.get("mission_limit_usd", 10.0)
            
            return settings
        
        return cls()


settings = Settings.load_from_config()

LOCAL_ORIGINS = {"http://127.0.0.1:3000", "http://localhost:3000"}


def local_browser_request(headers) -> bool:
    origin = headers.get("origin")
    return (origin is None or origin in LOCAL_ORIGINS) and headers.get("sec-fetch-site") != "cross-site"
