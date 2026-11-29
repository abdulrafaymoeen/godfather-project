"""Prewritten skills library for Capo agents to invoke."""
import json
from pathlib import Path
from typing import Any
from datetime import datetime, timezone

from .config import settings


class Skill:
    """A prewritten skill template for Capo agents to invoke."""
    
    def __init__(self, skill_id: str, name: str, description: str, template: str):
        self.skill_id = skill_id
        self.name = name
        self.description = description
        self.template = template
        self.parameters = []  # List of required parameters
    
    def render(self, **kwargs) -> str:
        """Render the skill template with provided parameters."""
        try:
            return self.template.format(**kwargs)
        except KeyError as e:
            return f"Error: Missing parameter {e} for skill {self.skill_id}"


class SkillsLibrary:
    """Manages the prewritten skills library."""
    
    def __init__(self):
        self.skills_dir = settings.godfather_dir / "skills"
        self.skills_dir.mkdir(parents=True, exist_ok=True)
        self.skills = {}
        self._load_skills()
    
    def _load_skills(self):
        """Load skills from the skills directory."""
        # Define built-in skills according to blueprint
        built_in_skills = [
            {
                "skill_id": "crud_endpoint_generator",
                "name": "CRUD Endpoint Generator",
                "description": "Generates a standard CRUD API endpoint with consistent naming",
                "template": """Generate a CRUD endpoint for {resource}:

- Create (POST /api/{resource})
- Read (GET /api/{resource}/{{id}})
- Update (PUT /api/{resource}/{{id}})
- Delete (DELETE /api/{resource}/{{id}})

Follow the project's naming conventions:
- Use camelCase for function names
- Use PascalCase for model classes
- Use kebab-case for endpoint paths

Ensure the endpoint includes:
- Pydantic models for request/response validation
- Error handling with appropriate HTTP status codes
- Database operations using the project's database pattern
""",
            },
            {
                "skill_id": "react_component_scaffold",
                "name": "React Component Scaffold",
                "description": "Creates a component following project conventions",
                "template": """Create a React component for {component_name}:

- Use TypeScript with proper type definitions
- Follow the project's component structure
- Include props interface
- Use Tailwind CSS for styling
- Export as default

Component should:
- Be self-contained with its own imports
- Follow the project's naming conventions (PascalCase)
- Include basic error handling
- Have proper TypeScript types
""",
            },
            {
                "skill_id": "test_suite_template",
                "name": "Test Suite Template",
                "description": "Generates test file with standard setup/teardown",
                "template": """Create a test suite for {module_name}:

- Use pytest framework
- Include setup and teardown fixtures
- Test all public methods
- Include edge case tests
- Follow naming convention: test_{module_name}.py

Ensure tests:
- Are independent and can run in any order
- Use proper assertions
- Include docstrings explaining test purpose
- Follow the project's testing patterns
""",
            },
            {
                "skill_id": "api_documentation",
                "name": "API Documentation Generator",
                "description": "Generates OpenAPI-compatible docs from endpoint code",
                "template": """Generate OpenAPI documentation for {endpoint}:

Include:
- Path and method
- Request parameters
- Request body schema
- Response schema
- Error responses
- Authentication requirements

Format as OpenAPI 3.0 compatible JSON/YAML
""",
            },
        ]
        
        for skill_data in built_in_skills:
            skill = Skill(
                skill_id=skill_data["skill_id"],
                name=skill_data["name"],
                description=skill_data["description"],
                template=skill_data["template"],
            )
            self.skills[skill.skill_id] = skill
        
        # Load custom skills from files
        for skill_file in self.skills_dir.glob("*.json"):
            try:
                with open(skill_file) as f:
                    skill_data = json.load(f)
                    skill = Skill(
                        skill_id=skill_data["skill_id"],
                        name=skill_data["name"],
                        description=skill_data["description"],
                        template=skill_data["template"],
                    )
                    self.skills[skill.skill_id] = skill
            except Exception as e:
                print(f"Warning: Could not load skill from {skill_file}: {e}")
    
    def get_skill(self, skill_id: str) -> Skill | None:
        """Get a skill by ID."""
        return self.skills.get(skill_id)
    
    def list_skills(self) -> list[dict]:
        """List all available skills."""
        return [
            {
                "skill_id": skill.skill_id,
                "name": skill.name,
                "description": skill.description,
            }
            for skill in self.skills.values()
        ]
    
    def register_skill(self, skill: Skill):
        """Register a new custom skill."""
        self.skills[skill.skill_id] = skill
        
        # Save to file
        skill_file = self.skills_dir / f"{skill.skill_id}.json"
        with open(skill_file, "w") as f:
            json.dump({
                "skill_id": skill.skill_id,
                "name": skill.name,
                "description": skill.description,
                "template": skill.template,
            }, f, indent=2)
    
    def invoke_skill(self, skill_id: str, **kwargs) -> str:
        """Invoke a skill with provided parameters."""
        skill = self.get_skill(skill_id)
        if not skill:
            return f"Error: Skill {skill_id} not found"
        
        return skill.render(**kwargs)


# Global instance
skills_library = SkillsLibrary()
