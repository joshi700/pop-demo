import type { PopWebhook } from "./pop";

// In-memory webhook log. Fine for a demo; on serverless it lasts only as long
// as the warm instance, so the UI also keeps the events it has seen itself.
const g = globalThis as unknown as { __popEvents?: PopWebhook[] };
const events = (g.__popEvents ??= []);

export function addEvent(e: PopWebhook) {
  events.unshift(e);
  events.splice(50);
}

export function listEvents() {
  return events;
}

export function clearEvents() {
  events.splice(0);
}
