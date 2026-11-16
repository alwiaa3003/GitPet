// Typed errors for the GitHub layer. Messages are safe to show users: they
// never contain tokens, headers or raw response bodies.

export class GitHubError extends Error {
  constructor(message, { code = "GITHUB_ERROR", status = null, cause } = {}) {
    super(message, { cause });
    this.name = "GitHubError";
    this.code = code;
    this.status = status;
  }
}

/** The token is missing, revoked or expired — the user must reconnect. */
export class GitHubAuthError extends GitHubError {
  constructor(message = "GitHub authorization expired. Please reconnect your account.", opts = {}) {
    super(message, { code: "GITHUB_AUTH", ...opts });
    this.name = "GitHubAuthError";
  }
}

export class GitHubRateLimitError extends GitHubError {
  constructor(resetAt = null, opts = {}) {
    super("GitHub's API rate limit was reached. GitPet will try again later.", { code: "GITHUB_RATE_LIMIT", ...opts });
    this.name = "GitHubRateLimitError";
    this.resetAt = resetAt;
  }
}

/** The response did not have the shape we asked for. */
export class GitHubResponseError extends GitHubError {
  constructor(message = "GitHub returned an unexpected response.", opts = {}) {
    super(message, { code: "GITHUB_BAD_RESPONSE", ...opts });
    this.name = "GitHubResponseError";
  }
}

/** Short, user-safe description for persisted sync errors. */
export function describeSyncError(error) {
  if (error instanceof GitHubAuthError) return "auth";
  if (error instanceof GitHubRateLimitError) return "rate_limit";
  if (error instanceof GitHubResponseError) return "bad_response";
  if (error instanceof GitHubError) return "github_unavailable";
  return "unknown";
}
