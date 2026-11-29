export const dashboardPreview = process.env.NEXT_PUBLIC_GODFATHER_PREVIEW === "1";

export async function getMissionSpec() {
  const res = await fetch("/api/mission/spec");
  return res.json();
}

export async function updateMissionSpec(content: string) {
  const res = await fetch("/api/mission/spec", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
  return res.json();
}

export async function getAgents() {
  const res = await fetch("/api/agents");
  if (!res.ok) throw new Error("Failed to fetch agents");
  return res.json();
}

export async function getAgent(agentId: string) {
  const res = await fetch(`/api/agents/${agentId}`);
  if (!res.ok) throw new Error("Failed to fetch agent");
  return res.json();
}

export async function getMissions() {
  const res = await fetch("/api/missions");
  if (!res.ok) throw new Error("Failed to fetch missions");
  return res.json();
}

export async function getCostSummary() {
  const res = await fetch("/api/cost/summary");
  if (!res.ok) throw new Error("Failed to fetch cost summary");
  return res.json();
}

export async function getDailyCost(days = 7) {
  const res = await fetch(`/api/cost/daily?days=${days}`);
  if (!res.ok) throw new Error("Failed to fetch daily cost");
  return res.json();
}

export async function getRegistry() {
  const res = await fetch("/api/registry");
  if (!res.ok) throw new Error("Failed to fetch registry");
  return res.json();
}

export async function getReports() {
  const res = await fetch("/api/reports");
  if (!res.ok) throw new Error("Failed to fetch reports");
  return res.json();
}

export async function getIntegrityNotes(status?: string) {
  const url = status ? `/api/integrity-notes?status=${status}` : "/api/integrity-notes";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch integrity notes");
  return res.json();
}

export async function getRateLimiterStatus() {
  const res = await fetch("/api/rate-limiter/status");
  if (!res.ok) throw new Error("Failed to fetch rate limiter status");
  return res.json();
}

export async function getCostTracker() {
  const res = await fetch("/api/cost/tracker");
  if (!res.ok) throw new Error("Failed to fetch cost tracker");
  return res.json();
}

export async function createMission(description: string) {
  const res = await fetch("/api/missions", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ description }),
  });
  if (!res.ok) throw new Error("Failed to create mission");
  return res.json();
}

export async function generateReport(missionId?: string) {
  const url = missionId ? `/api/reports/generate?mission_id=${missionId}` : "/api/reports/generate";
  const res = await fetch(url, { method: "POST" });
  if (!res.ok) throw new Error("Failed to generate report");
  return res.json();
}

export async function getSkills() {
  const res = await fetch("/api/skills");
  if (!res.ok) throw new Error("Failed to fetch skills");
  return res.json();
}

export async function invokeSkill(skillId: string, parameters: Record<string, any>) {
  const res = await fetch(`/api/skills/${skillId}/invoke`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parameters),
  });
  if (!res.ok) throw new Error("Failed to invoke skill");
  return res.json();
}

export async function embedFile(path: string) {
  const res = await fetch("/api/embeddings/embed", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ path }),
  });
  if (!res.ok) throw new Error("Failed to embed file");
  return res.json();
}

export async function searchEmbeddings(query: string, topK: number = 5) {
  const res = await fetch(`/api/embeddings/search?query=${encodeURIComponent(query)}&top_k=${topK}`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to search embeddings");
  return res.json();
}

export async function getLockStatus() {
  const res = await fetch("/api/locks/status");
  if (!res.ok) throw new Error("Failed to fetch lock status");
  return res.json();
}

export async function releaseAgentLocks(agentId: string) {
  const res = await fetch(`/api/locks/release/${agentId}`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to release agent locks");
  return res.json();
}

export async function updateAgent(agentId: string, agentData: any) {
  const res = await fetch(`/api/agents/${agentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(agentData),
  });
  if (!res.ok) throw new Error('Failed to update agent');
  return res.json();
}
