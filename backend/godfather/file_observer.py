import asyncio
import os
from pathlib import Path
from typing import Callable, Any
from datetime import datetime, timezone

from .config import settings
from .consigliere import consigliere

SKIP_DIRS = {
    ".git", "__pycache__", "node_modules", ".venv", ".next",
    "dist", "build", ".turbo", "coverage",
    ".pytest_cache", ".mypy_cache", ".tox", "htmlcov",
}


class FileObserver:
    """Watches for file changes and notifies subscribers."""
    
    def __init__(self, watch_paths: list[Path] | None = None):
        self.watch_paths = watch_paths or [settings.project_root]
        self.subscribers: list[Callable] = []
        self.running = False
        self._task: asyncio.Task | None = None
        self._last_modified: dict[str, float] = {}
        self._scan_interval = 5.0  # seconds between scans
    
    def subscribe(self, callback: Callable):
        """Subscribe to file change events."""
        self.subscribers.append(callback)
    
    def unsubscribe(self, callback: Callable):
        """Unsubscribe from file change events."""
        if callback in self.subscribers:
            self.subscribers.remove(callback)
    
    async def start(self):
        """Start watching for file changes."""
        self.running = True
        self._task = asyncio.create_task(self._watch_loop())
    
    async def stop(self):
        """Stop watching for file changes."""
        self.running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
    
    async def _watch_loop(self):
        """Main watch loop."""
        while self.running:
            try:
                await self._check_changes()
                await asyncio.sleep(self._scan_interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"Error in file observer: {e}")
    
    async def _check_changes(self):
        """Check for file changes."""
        for watch_path in self.watch_paths:
            if not watch_path.exists():
                continue
            
            await self._scan_directory(watch_path)
    
    async def _scan_directory(self, directory: Path):
        """Scan directory for changes using os.walk to prune heavy dirs."""
        try:
            for root, dirs, files in os.walk(str(directory)):
                # Prune heavy directories before descending
                dirs[:] = [
                    d for d in dirs
                    if d not in SKIP_DIRS and not d.startswith(".")
                ]
                
                for filename in files:
                    if filename.startswith("."):
                        continue
                    
                    filepath = Path(root) / filename
                    path_str = str(filepath)
                    
                    try:
                        mtime = filepath.stat().st_mtime
                        
                        if path_str not in self._last_modified:
                            self._last_modified[path_str] = mtime
                        elif mtime > self._last_modified[path_str]:
                            self._last_modified[path_str] = mtime
                            await self._notify_change(filepath, "modified")
                    except (OSError, PermissionError):
                        pass
        except (OSError, PermissionError) as e:
            print(f"Error scanning {directory}: {e}")
    
    async def _notify_change(self, path: Path, event_type: str):
        """Notify subscribers of a file change."""
        event = {
            "type": event_type,
            "path": str(path),
            "relative_path": str(path.relative_to(settings.project_root)),
            "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
        
        # Notify all subscribers
        for callback in self.subscribers:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(event)
                else:
                    callback(event)
            except Exception as e:
                print(f"Error in file observer callback: {e}")
        
        # If it's a code file, run Consigliere scan
        if path.suffix in [".py", ".ts", ".tsx", ".js", ".jsx"]:
            try:
                content = path.read_text(encoding="utf-8")
                await consigliere.scan_file(str(path), content)
            except Exception as e:
                print(f"Error scanning file {path}: {e}")
    
    async def scan_all(self) -> list[dict]:
        """Scan all files and return their status."""
        files = []
        
        for watch_path in self.watch_paths:
            if not watch_path.exists():
                continue
            
            for root, dirs, filenames in os.walk(str(watch_path)):
                dirs[:] = [
                    d for d in dirs
                    if d not in SKIP_DIRS and not d.startswith(".")
                ]
                
                for filename in filenames:
                    if filename.startswith("."):
                        continue
                    
                    filepath = Path(root) / filename
                    try:
                        files.append({
                            "path": str(filepath.relative_to(settings.project_root)),
                            "modified": filepath.stat().st_mtime,
                        })
                    except (OSError, PermissionError):
                        pass
        
        return files


# Global instance
file_observer = FileObserver()
