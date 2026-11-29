import aiosqlite
from pathlib import Path

from .config import settings


DB_SCHEMA = """
CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tier INTEGER NOT NULL,
    role TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    temperature REAL NOT NULL,
    max_tokens INTEGER NOT NULL,
    model TEXT NOT NULL,
    capabilities TEXT NOT NULL,
    subordinates TEXT DEFAULT '[]',
    superior TEXT,
    tools TEXT DEFAULT '[]',
    status TEXT DEFAULT 'idle',
    current_operation_id TEXT,
    context_utilization REAL DEFAULT 0.0,
    last_heartbeat TEXT
);

CREATE TABLE IF NOT EXISTS missions (
    mission_id TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL,
    completed_at TEXT,
    godfather_summary TEXT
);

CREATE TABLE IF NOT EXISTS operations (
    operation_id TEXT PRIMARY KEY,
    mission_id TEXT NOT NULL,
    edict_id TEXT NOT NULL,
    assigned_to TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    files_written TEXT,
    tests_run INTEGER DEFAULT 0,
    tests_passed INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    FOREIGN KEY (mission_id) REFERENCES missions(mission_id),
    FOREIGN KEY (assigned_to) REFERENCES agents(id)
);

CREATE TABLE IF NOT EXISTS messages (
    message_id TEXT PRIMARY KEY,
    from_agent TEXT NOT NULL,
    to_agent TEXT NOT NULL,
    type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL,
    delivered_at TEXT,
    ttl_seconds INTEGER
);

CREATE TABLE IF NOT EXISTS token_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id TEXT NOT NULL,
    agent_role TEXT NOT NULL,
    tier INTEGER NOT NULL,
    mission_id TEXT,
    operation_id TEXT,
    skill_id TEXT,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cached_input_tokens INTEGER DEFAULT 0,
    input_cost_usd REAL NOT NULL,
    output_cost_usd REAL NOT NULL,
    cache_read_cost_usd REAL DEFAULT 0,
    total_cost_usd REAL NOT NULL,
    model TEXT DEFAULT "gemini-2.5-pro",
    latency_ms INTEGER,
    context_utilization REAL,
    was_reset BOOLEAN DEFAULT FALSE,
    timestamp TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consistency_reports (
    report_id TEXT PRIMARY KEY,
    mission_id TEXT,
    generated_at TEXT NOT NULL,
    total_identifiers INTEGER,
    new_registrations INTEGER,
    auto_fixes INTEGER,
    conflicts INTEGER,
    adherence_score REAL,
    summary_json TEXT
);

CREATE TABLE IF NOT EXISTS integrity_notes (
    note_id TEXT PRIMARY KEY,
    severity TEXT NOT NULL,
    summary TEXT NOT NULL,
    details_json TEXT,
    status TEXT DEFAULT 'open',
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    resolution TEXT
);

CREATE TABLE IF NOT EXISTS context_resets (
    reset_id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL,
    operation_id TEXT,
    reason TEXT NOT NULL,
    context_utilization_at_reset REAL,
    reset_count INTEGER,
    timestamp TEXT NOT NULL,
    state_snapshot_json TEXT
);
"""


async def init_db(db_path: Path):
    db_path.parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(db_path) as db:
        await db.executescript(DB_SCHEMA)
        await db.commit()


async def get_db():
    db_path = settings.project_root / ".godfather" / "godfather.db"
    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        yield db
