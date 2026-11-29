import os
from pathlib import Path
import json
from typing import Dict, Any, List

class TechStackDetector:
    def __init__(self, project_root: Path):
        self.project_root = project_root

    def detect_language(self) -> str:
        if (self.project_root / "package.json").exists():
            return "TypeScript/JavaScript"
        if (self.project_root / "requirements.txt").exists() or (self.project_root / "pyproject.toml").exists():
            return "Python"
        if (self.project_root / "Cargo.toml").exists():
            return "Rust"
        if (self.project_root / "go.mod").exists():
            return "Go"
        return "Unknown"

    def detect_framework(self, lang: str) -> str:
        if lang == "TypeScript/JavaScript":
            with open(self.project_root / "package.json") as f:
                data = json.load(f)
                if "next" in data.get("dependencies", {}):
                    return "Next.js"
                if "react" in data.get("dependencies", {}):
                    return "React"
                if "@angular/core" in data.get("dependencies", {}):
                    return "Angular"
                if "vue" in data.get("dependencies", {}):
                    return "Vue.js"
        if lang == "Python":
            if (self.project_root / "manage.py").exists():
                return "Django"
            # Check for fastapi in requirements.txt
            if (self.project_root / "requirements.txt").exists():
                with open(self.project_root / "requirements.txt") as f:
                    if "fastapi" in f.read():
                        return "FastAPI"
        return "Unknown"

    def generate_project_profile(self) -> Dict[str, Any]:
        lang = self.detect_language()
        framework = self.detect_framework(lang)
        profile = {
            "detected_language": lang,
            "detected_framework": framework,
            "backend_framework": None,
            "test_framework": None,
            "styling": None,
            "package_manager": None,
            "naming_conventions": {},
            "total_files": 0,
            "total_identifiers": 0,
            "inconsistencies_found": 0,
            "dead_references": 0,
            "last_commit": None,
            "last_commit_message": None,
        }

        profile_path = self.project_root / ".godfather" / "project_profile.json"
        profile_path.parent.mkdir(parents=True, exist_ok=True)
        with open(profile_path, "w") as f:
            json.dump(profile, f, indent=2)
        
        return profile
