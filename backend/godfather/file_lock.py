"""File-level locking mechanism for concurrent Soldier writes."""
import os
from pathlib import Path
from typing import Any
from contextlib import contextmanager
import tempfile


class FileLock:
    """File-level lock using platform-specific mechanisms."""
    
    def __init__(self, file_path: Path | str):
        self.file_path = Path(file_path)
        self.lock_file = None
        self._locked = False
    
    def acquire(self, timeout: float = 30.0) -> bool:
        """Acquire the lock with optional timeout."""
        lock_path = self.file_path.parent / f".{self.file_path.name}.lock"
        
        try:
            # Create lock file with exclusive access
            self.lock_file = open(lock_path, "w")
            
            # Try to acquire lock with timeout
            import time
            start = time.time()
            
            while time.time() - start < timeout:
                try:
                    # On Windows, use exclusive file access
                    if os.name == 'nt':
                        # Try to open with exclusive access
                        try:
                            test_file = open(lock_path, "r")
                            test_file.close()
                        except IOError:
                            # File is locked by another process
                            time.sleep(0.1)
                            continue
                    else:
                        # On Unix, use fcntl
                        import fcntl
                        fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                    
                    self._locked = True
                    # Write our PID to the lock file
                    self.lock_file.write(str(os.getpid()))
                    self.lock_file.flush()
                    return True
                except (IOError, BlockingIOError):
                    time.sleep(0.1)
            
            return False
        except Exception as e:
            print(f"Warning: Could not acquire lock for {self.file_path}: {e}")
            return False
    
    def release(self):
        """Release the lock."""
        if self._locked and self.lock_file:
            try:
                self.lock_file.close()
                self.lock_file = None
                self._locked = False
                
                # Remove lock file
                lock_path = self.file_path.parent / f".{self.file_path.name}.lock"
                if lock_path.exists():
                    lock_path.unlink()
            except Exception as e:
                print(f"Warning: Could not release lock for {self.file_path}: {e}")
    
    def __enter__(self):
        return self.acquire()
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.release()
        return False


@contextmanager
def file_lock(file_path: Path | str, timeout: float = 30.0):
    """Context manager for file locking."""
    lock = FileLock(file_path)
    acquired = lock.acquire(timeout)
    
    if not acquired:
        raise TimeoutError(f"Could not acquire lock for {file_path} within {timeout}s")
    
    try:
        yield lock
    finally:
        lock.release()


class LockManager:
    """Manages multiple file locks for concurrent operations."""
    
    def __init__(self):
        self.active_locks = {}
    
    def acquire_lock(self, file_path: Path | str, agent_id: str, timeout: float = 30.0) -> bool:
        """Acquire a lock for a specific file on behalf of an agent."""
        file_path = str(file_path)
        
        if file_path in self.active_locks:
            # Check if same agent already has the lock
            if self.active_locks[file_path]["agent_id"] == agent_id:
                return True
            # Different agent has the lock
            return False
        
        lock = FileLock(file_path)
        acquired = lock.acquire(timeout)
        
        if acquired:
            self.active_locks[file_path] = {
                "lock": lock,
                "agent_id": agent_id,
                "acquired_at": None,
            }
            return True
        
        return False
    
    def release_lock(self, file_path: Path | str, agent_id: str):
        """Release a lock held by an agent."""
        file_path = str(file_path)
        
        if file_path in self.active_locks:
            lock_info = self.active_locks[file_path]
            if lock_info["agent_id"] == agent_id:
                lock_info["lock"].release()
                del self.active_locks[file_path]
    
    def release_all_agent_locks(self, agent_id: str):
        """Release all locks held by a specific agent."""
        to_release = [
            file_path for file_path, lock_info in self.active_locks.items()
            if lock_info["agent_id"] == agent_id
        ]
        
        for file_path in to_release:
            self.release_lock(file_path, agent_id)
    
    def get_status(self) -> dict:
        """Get current lock status."""
        return {
            "active_locks": len(self.active_locks),
            "locked_files": [
                {
                    "file": file_path,
                    "agent": lock_info["agent_id"],
                }
                for file_path, lock_info in self.active_locks.items()
            ],
        }


# Global instance
lock_manager = LockManager()
