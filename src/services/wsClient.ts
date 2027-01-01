/**
 * Centralized WebSocket client for NourishLoop real-time updates.
 * Includes automatic reconnection and ping/pong heartbeat.
 */

const WS_BASE =
  (import.meta.env.VITE_WS_BASE_URL as string | undefined) ||
  ((import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1')
    .replace(/^http/, 'ws');

export type WsEventHandler = (event: Record<string, unknown>) => void;

export class NourishWsClient {
  private ws: WebSocket | null = null;
  private heartbeat: number | null = null;
  private reconnectTimer: number | null = null;
  private closedManually = false;

  constructor(private token: string, private onEvent: WsEventHandler, private onStatus?: (connected: boolean) => void) {}

  connect() {
    this.closedManually = false;
    try {
      this.ws = new WebSocket(`${WS_BASE}/ws?token=${encodeURIComponent(this.token)}`);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.onStatus?.(true);
      this.heartbeat = window.setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send('ping');
        }
      }, 25000);
    };

    this.ws.onmessage = (evt) => {
      if (evt.data === 'pong') return;
      try {
        const parsed = JSON.parse(String(evt.data)) as Record<string, unknown>;
        this.onEvent(parsed);
      } catch {
        // Ignore non-JSON frames
      }
    };

    this.ws.onclose = () => {
      this.onStatus?.(false);
      this.clearHeartbeat();
      if (!this.closedManually) this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private clearHeartbeat() {
    if (this.heartbeat !== null) {
      window.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedManually) this.connect();
    }, 4000);
  }

  disconnect() {
    this.closedManually = true;
    this.clearHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
