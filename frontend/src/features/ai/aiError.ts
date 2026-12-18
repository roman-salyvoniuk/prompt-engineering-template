interface ErrorWithData {
  status?: number | string;
  data?: {
    detail?: string | Array<{ msg?: string }>;
  };
}

const DEFAULT_AI_ERROR = "Antigravity could not complete that request. Try again in a moment.";

export function extractAiErrorMessage(error: unknown, fallback = DEFAULT_AI_ERROR): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const err = error as ErrorWithData;
  const detail = err.data?.detail;

  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const firstMsg = detail[0]?.msg;
    if (typeof firstMsg === "string" && firstMsg.trim()) {
      return firstMsg;
    }
  }

  if (err.status === 401) {
    return "Sign in to run personalized Antigravity features.";
  }

  if (err.status === 503) {
    return "Antigravity AI is currently unavailable or not configured. Check GEMINI_API_KEY in backend/.env.";
  }

  if (err.status === 504) {
    return "Antigravity took too long to respond. Try again in a moment.";
  }

  if (err.status === "FETCH_ERROR") {
    return "Could not reach the GameLibrary API on port 8001.";
  }

  return fallback;
}
