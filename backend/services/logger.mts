type Level = "info" | "warn" | "error";
type LogFields = {
  requestId?: string;
  method?: string;
  status?: number;
  port?: number;
  purpose?: "verification" | "reset";
  reason?: string;
  action?: string;
};

export function logger(level: Level, event: string, fields: LogFields = {}): void {
  const { requestId, method, status, port, purpose, reason, action } = fields;
  console.log(JSON.stringify({ level, event, requestId, method, status, port, purpose, reason, action }));
}
