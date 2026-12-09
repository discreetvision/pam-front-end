function validationDetails(errors) {
  if (Array.isArray(errors)) {
    return errors.flatMap(issue => typeof issue?.message === "string" ? [
      issue.field ? issue.field + ": " + issue.message : issue.message,
    ] : []);
  }
  return Object.entries(errors?.fieldErrors || errors || {}).flatMap(([field, messages]) =>
    Array.isArray(messages) ? messages.filter(message => typeof message === "string").map(message => field + ": " + message) : []);
}

export async function requestJson(url, options, { details = false, fallback = "The request couldn’t be completed. Try again." } = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (cause) {
    if (cause?.name === "AbortError") throw cause;
    throw new Error("PAM couldn’t be reached. Check your connection and try again.", { cause });
  }

  if (response.status === 204) return {};
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const retryAfter = response.headers.get("Retry-After");
    const retryAfterSeconds = /^\d+$/.test(retryAfter || "") ? Number(retryAfter) : null;
    const generic = {
      401: "Your session ended. Sign in again.",
      403: "Your account doesn’t have permission for this action.",
      502: "PAM is temporarily unavailable. Try again shortly.",
      503: "PAM is temporarily unavailable. Try again shortly.",
      504: "PAM took too long to respond. Try again.",
    };
    const message = response.status === 429
      ? [payload?.message || "Too many requests.", retryAfterSeconds === null ? "Wait a moment and try again." : `Try again in ${retryAfterSeconds} seconds.`].join(" ")
      : (typeof payload?.message === "string" && payload.message.trim()) || generic[response.status] || fallback;
    throw Object.assign(new Error([message, ...(details ? validationDetails(payload?.errors) : [])].join(" ")), {
      status: response.status, code: payload?.code, retryAfterSeconds,
    });
  }
  if (!payload || typeof payload !== "object") {
    throw Object.assign(new Error("PAM returned an unexpected response. Try again."), { status: response.status });
  }
  return payload;
}
