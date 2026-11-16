"use client";

import { useActionState } from "react";
import { refreshContributions } from "@/app/actions/sync";
import SubmitButton from "@/components/ui/SubmitButton";
import styles from "./Dashboard.module.css";

const ERROR_TEXT = {
  auth: "GitHub access expired — reconnect to resume syncing.",
  rate_limit: "GitHub rate limit reached; retrying automatically.",
  partial: "Older history is still syncing.",
  bad_response: "GitHub returned incomplete data; retrying soon.",
  github_unavailable: "GitHub was unreachable; retrying soon.",
  unknown: "The last sync failed; retrying soon.",
};

/** Last-sync info + manual refresh. Server data is passed in; only the button is interactive. */
export default function SyncStatus({ lastSyncedLabel, lastError, tokenStatus, demo }) {
  const [state, formAction] = useActionState(async () => refreshContributions(), null);

  if (demo) {
    return <p className={styles.sync}>Demo data · generated just now</p>;
  }
  if (tokenStatus !== "valid") {
    return (
      <div className={styles.sync}>
        <span className={styles.syncMessage}>{ERROR_TEXT.auth}</span>
        <a className="btn btn-primary btn-sm" href="/api/auth/github">
          Reconnect GitHub
        </a>
      </div>
    );
  }
  return (
    <form action={formAction} className={styles.sync}>
      <span>Last synced {lastSyncedLabel}</span>
      {lastError && !state && <span className={styles.syncMessage}>{ERROR_TEXT[lastError] ?? ERROR_TEXT.unknown}</span>}
      {state?.message && (
        <span className={styles.syncMessage} role="status">
          {state.message}
        </span>
      )}
      <SubmitButton className="btn btn-secondary btn-sm" pendingLabel="Checking GitHub…">
        Refresh
      </SubmitButton>
    </form>
  );
}
