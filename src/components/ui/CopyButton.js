"use client";

import { useState } from "react";

export default function CopyButton({ text, label = "Copy", className = "btn btn-secondary btn-sm" }) {
  const [status, setStatus] = useState("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {status === "copied" ? "Copied!" : status === "failed" ? "Press Ctrl+C" : label}
    </button>
  );
}
