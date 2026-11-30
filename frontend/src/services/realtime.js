// Real-time telemetry connection manager for HVAC platform
// Connects to WebSocket /ws/live with automatic reconnection and fallback polling

class RealTimeService {
  constructor() {
    this.ws = null;
    this.listeners = new Set();
    this.connected = false;
    this.reconnectTimer = null;
    this.lastData = null;
    this.pollingTimer = null;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
    const wsUrl = apiBase.replace(/^http/i, "ws") + "/ws/live";

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.connected = true;
        this.stopPollingFallback();
      };

      this.ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          this.lastData = parsed;
          this.notify(parsed);
        } catch (e) {
          console.error("Error parsing live telemetry frame:", e);
        }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.connected = false;
        this.ws?.close();
      };
    } catch (e) {
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.startPollingFallback();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  startPollingFallback() {
    if (this.pollingTimer) return;
    this.pollingTimer = setInterval(async () => {
      try {
        const token = localStorage.getItem("token");
        const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
        const res = await fetch(`${apiBase}/hvac`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const units = await res.json();
          const frame = {
            readings: units,
            server_time: new Date().toISOString(),
          };
          this.lastData = frame;
          this.notify(frame);
        }
      } catch (e) {
        // ignore fallback errors
      }
    }, 2500);
  }

  stopPollingFallback() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    if (this.lastData) {
      listener(this.lastData);
    }
    if (!this.connected) {
      this.connect();
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(data) {
    for (const listener of this.listeners) {
      try {
        listener(data);
      } catch (e) {
        console.error("Error executing realtime listener:", e);
      }
    }
  }
}

export const realTimeService = new RealTimeService();

