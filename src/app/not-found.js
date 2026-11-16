import Link from "next/link";
import Mochi from "@/components/pet/Mochi";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <main
      id="main"
      style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: "var(--space-8) var(--gutter)", textAlign: "center" }}
    >
      <div style={{ display: "grid", justifyItems: "center", gap: "var(--space-4)" }}>
        <Mochi stageId="teen" animation="sleeping" size={160} label="Mochi asleep" />
        <h1>Mochi couldn&apos;t find that page</h1>
        <p>It may have wandered off to chase a cursor.</p>
        <Link href="/" className="btn btn-primary">
          Back home
        </Link>
      </div>
    </main>
  );
}
