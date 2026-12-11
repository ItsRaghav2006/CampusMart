import { createRequire } from "node:module";
const localRequire = createRequire(import.meta.url);
type Level = "info" | "warn" | "error";
type LogFields = {
  route?: string;
  durationMs?: number;
  requestId?: string;
  method?: string;
  status?: number;
  port?: number;
  purpose?: "verification" | "reset";
  reason?: string;
  action?: string;
};

export function logger(level: Level, event: string, fields: LogFields = {}): void {
  const { requestId, method, route, durationMs, status, port, purpose, reason, action } = fields;
  if (event.endsWith("_failed") || event === "notification_stream_interrupted") {
    localRequire("./telemetry").events.inc({event});
  }
  console.log(JSON.stringify({ timestamp:new Date().toISOString(), service:'api', level, event, requestId, method, route, durationMs, status, port, purpose, reason, action }));
}
