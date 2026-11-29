from typing import TypedDict, Annotated, List
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from .gemini_client import gemini_client

# 1. Define State
class AgentState(TypedDict):
    user_input: str
    phase: str
    messages: Annotated[list, add_messages]
    files_modified: List[str]
    operations_completed: List[str]

# 3. Define Nodes
def classifier(state: AgentState) -> dict:
    """Classifies the user input and determines the phase."""
    user_input = state["user_input"]
    simple_keywords = ["what", "who", "when", "where", "why", "how", "list", "show", "display", "check", "read"]
    if any(keyword in user_input.lower().split() for keyword in simple_keywords):
        return {"phase": "direct"}
    return {"phase": "planning"}

async def godfather_direct(state: AgentState) -> dict:
    """Handle direct chat without workspace or command tools."""
    gemini_client._init_client()

    if gemini_client.client is None:
        return {"messages": [("assistant", "Remote model calls are unavailable in this configuration.")]}

    response = await gemini_client.client.ainvoke(state["messages"])
    return {"messages": [response]}

async def godfather_planner(state: AgentState) -> dict:
    """Handles complex tasks that require planning and delegation."""
    # For now, this will be a placeholder. 
    # A full implementation would involve creating edicts and using the message router.
    return {"messages": [("assistant", "Mission planning and delegation are unfinished in this test build.")]}

# 4. Define Routing
def route_after_classification(state: AgentState) -> str:
    """Routes to the correct node based on the phase."""
    return state["phase"]

# 5. Build Graph
workflow = StateGraph(AgentState)

workflow.add_node("classifier", classifier)
workflow.add_node("direct", godfather_direct)
workflow.add_node("planning", godfather_planner)

workflow.add_edge(START, "classifier")
workflow.add_conditional_edges(
    "classifier",
    route_after_classification,
    {
        "direct": "direct",
        "planning": "planning",
    }
)

workflow.add_edge("direct", END)
workflow.add_edge("planning", END)

# 6. Compile
godfather_app = workflow.compile()
