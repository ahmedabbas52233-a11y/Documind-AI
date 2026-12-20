import apiClient from "./client";

export const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

/** Creates a document from the built-in sample report. */
export async function createSampleDocument() {
  const { data } = await apiClient.post("/upload/sample");
  return data;
}

/** Turns an axios error into one readable sentence. */
export function errorMessage(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(", ");
  if (!err?.response) return "The server could not be reached. Check your connection and try again.";
  return fallback;
}

/**
 * Runs the analysis over Server-Sent Events and resolves with the result.
 * Protocol: event:start, then event:result (JSON), then event:done.
 */
export async function streamAnalysis(documentId, signal) {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`${API_BASE}/analyze/stream/${documentId}`, {
    method: "POST",
    signal,
    headers: { Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.detail || `The server returned an error (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let event = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.startsWith("event: ")) event = line.slice(7).trim();
      else if (line.startsWith("data: ") && event === "result") {
        const result = JSON.parse(line.slice(6));
        if (result?.analysis !== undefined) return result;
      }
    }
  }
  throw new Error("The connection closed before the analysis finished.");
}
