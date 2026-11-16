// Environment configuration checks. Values are read at call time so builds
// succeed without secrets and features light up once variables are set.

export function getAppUrl() {
  const raw = process.env.APP_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function isEncryptionConfigured() {
  return Boolean(process.env.TOKEN_ENCRYPTION_KEY);
}

export function isGitHubOAuthConfigured() {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

/** Sign-in needs OAuth credentials, a database and the encryption key. */
export function isAuthConfigured() {
  return isGitHubOAuthConfigured() && isDatabaseConfigured() && isEncryptionConfigured();
}

export function configurationStatus() {
  return {
    githubOAuth: isGitHubOAuthConfigured(),
    database: isDatabaseConfigured(),
    encryptionKey: isEncryptionConfigured(),
    cronSecret: Boolean(process.env.CRON_SECRET),
  };
}

export function isSecureCookieEnvironment() {
  return getAppUrl().startsWith("https://");
}
