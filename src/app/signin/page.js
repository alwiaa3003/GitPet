import { Suspense } from "react";
import SiteHeader from "@/components/layout/SiteHeader";
import Mochi from "@/components/pet/Mochi";
import { safeNextPath } from "@/lib/auth/cookies";
import { configurationStatus } from "@/lib/config/env";
import styles from "./signin.module.css";

export const metadata = { title: "Sign in" };

const ERRORS = {
  not_configured: "GitHub sign-in isn't configured on this server yet.",
  rate_limited: "Too many sign-in attempts. Please wait a minute and try again.",
  denied: "GitHub authorization was cancelled.",
  state_mismatch: "That sign-in link expired or was tampered with. Please try again.",
  invalid_code: "GitHub couldn't verify the sign-in. Please try again.",
  github_unreachable: "GitHub couldn't be reached. Please try again shortly.",
  signin_failed: "We couldn't finish signing you in. Please try again.",
  unknown: "Something went wrong. Please try again.",
};

export default function SignInPage({ searchParams }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className={styles.main}>
        <Suspense fallback={<div className={styles.card} />}>
          <SignInCard searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function SignInCard({ searchParams }) {
  const params = await searchParams;
  const errorKey = typeof params?.error === "string" ? params.error : null;
  const error = errorKey ? (ERRORS[errorKey] ?? ERRORS.unknown) : null;
  const next = safeNextPath(typeof params?.next === "string" ? params.next : undefined);
  const status = configurationStatus();
  const ready = status.githubOAuth && status.database && status.encryptionKey;

  return (
    <div className={styles.card}>
      <Mochi stageId="egg" animation="idle" size={120} label="Mochi's egg" />
      <h1>Connect GitHub to meet Mochi</h1>
      <p>
        GitPet reads your public contribution calendar. It requests <strong>no extra permissions</strong> — no access to
        your repositories or code.
      </p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {ready ? (
        <a className="btn btn-primary" href={`/api/auth/github?next=${encodeURIComponent(next)}`}>
          Continue with GitHub
        </a>
      ) : (
        <div className={`notice ${styles.setup}`} role="note">
          <div>
            <p>
              <strong>Sign-in needs configuration.</strong> Whoever runs this GitPet server must set these
              environment variables (see <code>README.md</code> and <code>.env.example</code>):
            </p>
            <ul>
              <li>{status.githubOAuth ? "✓" : "✗"} GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET</li>
              <li>{status.database ? "✓" : "✗"} DATABASE_URL</li>
              <li>{status.encryptionKey ? "✓" : "✗"} TOKEN_ENCRYPTION_KEY</li>
            </ul>
          </div>
        </div>
      )}
      <a className="btn btn-ghost" href="/demo">
        Explore the demo instead
      </a>
    </div>
  );
}
