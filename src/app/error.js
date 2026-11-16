"use client";

import Mochi from "@/components/pet/Mochi";

// Error boundary for all routes. Never shows error details (they may contain
// internals); the digest lets operators correlate with server logs.
export default function GlobalRouteError({ error, reset }) {
  return (
    <main
      id="main"
      style={{ display: "grid", placeItems: "center", minHeight: "70vh", padding: "var(--space-8) var(--gutter)", textAlign: "center" }}
    >
      <div style={{ display: "grid", justifyItems: "center", gap: "var(--space-4)" }}>
        <Mochi stageId="baby" animation="sleeping" size={140} label="Mochi napping" />
        <h1>Something went a little wobbly</h1>
        <p>Mochi knocked something off the desk. Please try again.</p>
        {error?.digest && <p className="field-hint">Reference: {error.digest}</p>}
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          Try again
        </button>
      </div>
    </main>
  );
}
