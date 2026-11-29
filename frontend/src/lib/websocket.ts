interface GodfatherEvent {
  type: string;
  payload: any;
  timestamp: string;
}

class GodfatherWebSocket {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  connect() {
    if (process.env.NEXT_PUBLIC_GODFATHER_PREVIEW === "1") return;
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.disconnect(); // Clear existing socket and listeners

    const protocol = typeof window !== "undefined" && window.location.protocol === "https:" ? "wss:" : "ws:";
    // In dev mode, connect directly to backend WebSocket (port 8000)
    // In production, connect to the same host as the page
    const host = typeof window !== "undefined" && window.location.hostname === "localhost" 
      ? "localhost:8000" 
      : (typeof window !== "undefined" ? window.location.host : "localhost:8000");
    this.ws = new WebSocket(`${protocol}//${host}/ws/chat`);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.dispatch({ type: "ws:connected", payload: null, timestamp: new Date().toISOString() });
    };

    this.ws.onmessage = (event) => {
      try {
        const raw = JSON.parse(event.data);
        // Normalize backend flat messages into GodfatherEvent shape
        const data: GodfatherEvent = raw.payload
          ? raw
          : {
              type: raw.type || (raw.error ? "error" : "unknown"),
              payload: raw,
              timestamp: raw.timestamp || new Date().toISOString(),
            };
        this.dispatch(data);
      } catch (e) {
        console.error("Failed to parse WebSocket message:", e);
      }
    };

    this.ws.onclose = () => {
      this.dispatch({ type: "ws:disconnected", payload: null, timestamp: new Date().toISOString() });
      this.scheduleReconnect();
    };

    this.ws.onerror = (error) => {
      console.error("WebSocket error:", error);
      this.dispatch({ type: "ws:error", payload: { error }, timestamp: new Date().toISOString() });
    };
  }

  private dispatch(event: GodfatherEvent) {
    // Import stores dynamically to avoid circular dependencies
    const { useWsStore } = require("../stores/wsStore");
    const { useLogStore } = require("../stores/logStore");
    const { useAgentStore } = require("../stores/agentStore");
    const { useMissionStore } = require("../stores/missionStore");
    const { useCostStore } = require("../stores/costStore");

    switch (event.type) {
      case "ws:connected":
        useWsStore.getState().setConnected(true);
        break;
      case "ws:disconnected":
        useWsStore.getState().setConnected(false);
        break;
      case "status":
        useWsStore.getState().setLoading(true);
        break;
      case "message":
        useLogStore.getState().addEntry({
          agent: event.payload.agent,
          message: event.payload.content,
          type: "agent",
          timestamp: event.payload.timestamp || new Date().toISOString(),
        });
        break;
      case "complete":
        useWsStore.getState().setLoading(false);
        break;
      case "error":
        useWsStore.getState().setLoading(false);
        useLogStore.getState().addEntry({
          agent: "system",
          message: event.payload.error || String(event.payload),
          type: "error",
          timestamp: new Date().toISOString(),
        });
        break;
      case "agent:message":
        useLogStore.getState().addEntry(event.payload);
        break;
      case "agent:heartbeat":
        useAgentStore.getState().updateHeartbeat(event.payload);
        break;
      case "agent:status_change":
        useAgentStore.getState().updateStatus(event.payload);
        break;
      case "consigliere:auto_fix":
        useLogStore.getState().addEntry(event.payload);
        break;
      case "consigliere:integrity_note":
        useLogStore.getState().addEntry(event.payload);
        break;
      case "consigliere:report":
        useMissionStore.getState().updateReport(event.payload);
        break;
      case "cost:update":
        useCostStore.getState().updateCost(event.payload);
        break;
      case "context:reset":
        useAgentStore.getState().recordReset(event.payload);
        useLogStore.getState().addEntry(event.payload);
        break;
      case "mission:progress":
        useMissionStore.getState().updateProgress(event.payload);
        break;
      case "file:changed":
        useLogStore.getState().addEntry(event.payload);
        break;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;
    
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  send(data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  disconnect() {
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    if (this.ws) {
      // Explicitly remove event listeners to prevent memory leaks
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
  }
}

export const wsManager = new GodfatherWebSocket();
