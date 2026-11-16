import Link from "next/link";
import styles from "./Dashboard.module.css";

export default function DemoBanner({ viewer }) {
  if (viewer.mode === "demo") {
    return (
      <div className={`notice ${styles.banner}`} role="note">
        <p>
          <strong>You&apos;re exploring the demo.</strong> The numbers below are realistic sample data generated for
          today. <Link href="/signin">Connect GitHub</Link> to meet your own Mochi.
        </p>
      </div>
    );
  }
  if (viewer.sync.neverSynced) {
    return (
      <div className={`notice notice-sage ${styles.banner}`} role="status">
        <p>
          <strong>Mochi is reading your contribution history…</strong> The first sync can take a few seconds. Use
          Refresh below if nothing appears.
        </p>
      </div>
    );
  }
  return null;
}
