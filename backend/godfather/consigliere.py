import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import settings
from .database import get_db


class NamingConvention:
    FUNCTIONS = "camelCase"
    CLASSES = "PascalCase"
    CONSTANTS = "UPPER_SNAKE_CASE"
    VARIABLES = "camelCase"
    FILES = "kebab-case"
    COMPONENTS = "PascalCase"


class IdentifierType:
    VARIABLE = "variable"
    FUNCTION = "function"
    CLASS = "class"
    CONSTANT = "constant"
    TYPE = "type"
    INTERFACE = "interface"
    MODULE = "module"


class MasterNamingRegistry:
    """The Master Naming Registry (MNR) - single source of truth for all identifiers."""
    
    def __init__(self):
        self.registry_file = settings.godfather_dir / "registry.json"
        self.data = self._load()
    
    def _load(self) -> dict:
        if self.registry_file.exists():
            with open(self.registry_file) as f:
                return json.load(f)
        return {
            "project": "unknown",
            "version": "0.0.0",
            "last_updated": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "registry": {
                "variables": {},
                "functions": {},
                "classes": {},
                "constants": {},
                "types": {},
                "interfaces": {},
                "modules": {},
                "namespaces": {},
            },
            "deprecations": [],
            "integrity_notes": [],
        }
    
    def _save(self):
        self.data["last_updated"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        self.registry_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.registry_file, "w") as f:
            json.dump(self.data, f, indent=2)
    
    def register_identifier(
        self,
        identifier: str,
        id_type: str,
        location: str,
        signature: str | None = None,
    ):
        category_map = {
            "variable": "variables",
            "function": "functions",
            "class": "classes",
            "constant": "constants",
            "type": "types",
            "interface": "interfaces",
            "module": "modules",
            "namespace": "namespaces",
            "component": "classes",
        }
        category = category_map.get(id_type, "variables")
        if category not in self.data["registry"]:
            category = "variables"
        
        if identifier not in self.data["registry"][category]:
            self.data["registry"][category][identifier] = {
                "type": id_type,
                "first_defined": location,
                "used_in": [location],
                "status": "active",
            }
            if signature:
                self.data["registry"][category][identifier]["signature"] = signature
        else:
            if location not in self.data["registry"][category][identifier]["used_in"]:
                self.data["registry"][category][identifier]["used_in"].append(location)
        
        self._save()
    
    def check_identifier(self, identifier: str) -> dict | None:
        for category, identifiers in self.data["registry"].items():
            if identifier in identifiers:
                return identifiers[identifier]
        return None
    
    def find_similar(self, identifier: str) -> list[str]:
        """Find similar identifiers that might be aliases."""
        similar = []
        identifier_lower = identifier.lower()
        for category, identifiers in self.data["registry"].items():
            for name in identifiers:
                if name.lower() in identifier_lower or identifier_lower in name.lower():
                    similar.append(name)
        return similar
    
    def deprecate(self, identifier: str, replacement: str | None = None):
        for category, identifiers in self.data["registry"].items():
            if identifier in identifiers:
                self.data["registry"][category][identifier]["status"] = "deprecated"
                self.data["deprecations"].append({
                    "identifier": identifier,
                    "replacement": replacement,
                    "deprecated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                })
        self._save()
    
    def add_integrity_note(self, severity: str, summary: str, details: dict):
        note = {
            "note_id": f"note-{uuid.uuid4().hex[:8]}",
            "severity": severity,
            "summary": summary,
            "details": details,
            "status": "open",
            "created_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        }
        self.data["integrity_notes"].append(note)
        self._save()
        return note
    
    def get_all_identifiers(self) -> dict:
        return self.data["registry"]
    
    def get_stats(self) -> dict:
        total = sum(len(ids) for ids in self.data["registry"].values())
        return {
            "total_identifiers": total,
            "by_category": {k: len(v) for k, v in self.data["registry"].items()},
            "deprecations": len(self.data["deprecations"]),
            "open_notes": len([n for n in self.data["integrity_notes"] if n["status"] == "open"]),
        }


class Consigliere:
    """Code integrity monitor - monitors all code output in real-time."""
    
    def __init__(self):
        self.registry = MasterNamingRegistry()
        self.auto_fixes_applied = 0
    
    def extract_identifiers(self, file_path: str, content: str) -> list[dict]:
        """Extract all identifiers from code content."""
        identifiers = []
        ext = Path(file_path).suffix.lower()
        
        if ext in [".py"]:
            identifiers.extend(self._extract_python(content, file_path))
        elif ext in [".ts", ".tsx", ".js", ".jsx"]:
            identifiers.extend(self._extract_javascript(content, file_path))
        
        return identifiers
    
    def _extract_python(self, content: str, file_path: str) -> list[dict]:
        identifiers = []
        
        # Classes (PascalCase)
        for match in re.finditer(r"class\s+([A-Z][a-zA-Z0-9_]*)", content):
            identifiers.append({
                "name": match.group(1),
                "type": "class",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Functions (camelCase or snake_case)
        for match in re.finditer(r"def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(", content):
            identifiers.append({
                "name": match.group(1),
                "type": "function",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Constants (UPPER_SNAKE_CASE)
        for match in re.finditer(r"^([A-Z][A-Z0-9_]*)\s*=", content, re.MULTILINE):
            identifiers.append({
                "name": match.group(1),
                "type": "constant",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Variables (camelCase or snake_case)
        for match in re.finditer(r"\b([a-z][a-zA-Z0-9_]*)\s*=", content):
            name = match.group(1)
            if name not in ["self", "cls", "True", "False", "None"]:
                identifiers.append({
                    "name": name,
                    "type": "variable",
                    "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
                })
        
        return identifiers
    
    def _extract_javascript(self, content: str, file_path: str) -> list[dict]:
        identifiers = []
        
        # Classes (PascalCase)
        for match in re.finditer(r"class\s+([A-Z][a-zA-Z0-9_]*)", content):
            identifiers.append({
                "name": match.group(1),
                "type": "class",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Functions
        for match in re.finditer(r"function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(", content):
            identifiers.append({
                "name": match.group(1),
                "type": "function",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Arrow functions
        for match in re.finditer(r"const\s+([a-z][a-zA-Z0-9_]*)\s*=\s*\(", content):
            identifiers.append({
                "name": match.group(1),
                "type": "function",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Components (React - PascalCase)
        for match in re.finditer(r"function\s+([A-Z][a-zA-Z0-9_]*)\s*\(", content):
            identifiers.append({
                "name": match.group(1),
                "type": "component",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Constants
        for match in re.finditer(r"const\s+([A-Z][A-Z0-9_]*)\s*=", content):
            identifiers.append({
                "name": match.group(1),
                "type": "constant",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        # Variables
        for match in re.finditer(r"(?:let|var|const)\s+([a-z][a-zA-Z0-9_]*)\s*=", content):
            identifiers.append({
                "name": match.group(1),
                "type": "variable",
                "location": f"{file_path}:{content[:match.start()].count(chr(10)) + 1}",
            })
        
        return identifiers
    
    def check_conventions(self, identifier: str, id_type: str) -> tuple[bool, str]:
        """Check if identifier follows naming conventions."""
        if id_type == "function":
            return (identifier[0].islower(), f"Functions should be camelCase")
        elif id_type == "class" or id_type == "component":
            return (identifier[0].isupper(), f"Classes should be PascalCase")
        elif id_type == "constant":
            return (identifier.isupper() and "_" in identifier, f"Constants should be UPPER_SNAKE_CASE")
        elif id_type == "variable":
            return (identifier[0].islower(), f"Variables should be camelCase")
        return (True, "")
    
    async def scan_file(self, file_path: str, content: str) -> dict:
        """Scan a file and check for naming violations."""
        identifiers = self.extract_identifiers(file_path, content)
        
        new_registrations = 0
        violations = []
        auto_fixes = []
        
        for id_info in identifiers:
            name = id_info["name"]
            id_type = id_info["type"]
            location = id_info["location"]
            
            # Check if already registered
            existing = self.registry.check_identifier(name)
            if not existing:
                self.registry.register_identifier(name, id_type, location)
                new_registrations += 1
            else:
                # Check naming convention
                follows_convention, message = self.check_conventions(name, id_type)
                if not follows_convention:
                    violations.append({
                        "identifier": name,
                        "type": id_type,
                        "location": location,
                        "issue": message,
                    })
                    
                    # Attempt auto-fix for simple violations
                    fix = self._attempt_auto_fix(name, id_type, content, location)
                    if fix:
                        auto_fixes.append(fix)
                        self.auto_fixes_applied += 1
        
        return {
            "file_path": file_path,
            "identifiers_found": len(identifiers),
            "new_registrations": new_registrations,
            "violations": violations,
            "auto_fixes": auto_fixes,
        }
    
    def _attempt_auto_fix(self, identifier: str, id_type: str, content: str, location: str) -> dict | None:
        """Attempt to auto-fix a naming violation."""
        # Auto-fix rules
        if id_type == "function" and identifier.isupper():
            # Convert UPPER_SNAKE_CASE to camelCase
            fixed = "".join(word.capitalize() for word in identifier.split("_"))
            fixed = fixed[0].lower() + fixed[1:] if fixed else identifier
            return {
                "identifier": identifier,
                "suggested_fix": fixed,
                "reason": "Functions should be camelCase",
                "location": location,
                "auto_applied": False,  # Require user approval
            }
        elif id_type == "variable" and identifier.isupper():
            # Convert UPPER_SNAKE_CASE to camelCase
            fixed = "".join(word.capitalize() for word in identifier.split("_"))
            fixed = fixed[0].lower() + fixed[1:] if fixed else identifier
            return {
                "identifier": identifier,
                "suggested_fix": fixed,
                "reason": "Variables should be camelCase",
                "location": location,
                "auto_applied": False,
            }
        elif id_type == "class" and identifier[0].islower():
            # Convert camelCase to PascalCase
            fixed = identifier.capitalize()
            return {
                "identifier": identifier,
                "suggested_fix": fixed,
                "reason": "Classes should be PascalCase",
                "location": location,
                "auto_applied": False,
            }
        
        return None
    
    async def generate_consistency_report(self, mission_id: str | None = None) -> dict:
        """Generate a Consistency Report."""
        stats = self.registry.get_stats()
        
        # Calculate adherence score
        total = stats["total_identifiers"]
        if total > 0:
            adherence = ((total - stats["open_notes"]) / total) * 100
        else:
            adherence = 100.0
        
        report = {
            "report_id": f"report-{uuid.uuid4().hex[:8]}",
            "mission_id": mission_id,
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "total_identifiers": total,
            "new_registrations": 0,
            "auto_fixes": self.auto_fixes_applied,
            "conflicts": stats["open_notes"],
            "adherence_score": adherence,
            "summary": f"Found {total} identifiers, {stats['open_notes']} open issues",
        }
        
        # Store in database
        async for db in get_db():
            await db.execute(
                """INSERT INTO consistency_reports 
                   (report_id, mission_id, generated_at, total_identifiers, new_registrations, 
                    auto_fixes, conflicts, adherence_score, summary_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    report["report_id"],
                    report["mission_id"],
                    report["generated_at"],
                    report["total_identifiers"],
                    report["new_registrations"],
                    report["auto_fixes"],
                    report["conflicts"],
                    report["adherence_score"],
                    json.dumps(report),
                )
            )
            await db.commit()
        
        return report


# Global instance
consigliere = Consigliere()
