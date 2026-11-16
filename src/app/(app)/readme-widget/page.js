import Link from "next/link";
import { Suspense } from "react";
import CodeBlock from "@/components/graphql/CodeBlock";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import CopyButton from "@/components/ui/CopyButton";
import { getAppUrl } from "@/lib/config/env";
import { requireViewer } from "@/lib/viewer";
import styles from "./widget.module.css";

export const metadata = { title: "README Widget" };

export default function ReadmeWidgetPage() {
  return (
    <Suspense fallback={<PageSkeleton title="README widget" />}>
      <ReadmeWidget />
    </Suspense>
  );
}

async function ReadmeWidget() {
  const viewer = await requireViewer("/readme-widget");
  const isDemo = viewer.mode === "demo";
  const login = viewer.user.login;
  const base = getAppUrl();
  const widgetUrl = `${base}/api/pet/${encodeURIComponent(login)}`;
  const previewSrc = isDemo ? "/api/pet/_demo" : `/api/pet/${encodeURIComponent(login)}?preview=1`;
  const markdown = `[![${viewer.pet.name} the GitPet](${widgetUrl})](${base})`;
  const html = `<a href="${base}"><img src="${widgetUrl}" alt="${viewer.pet.name} the GitPet" width="480" /></a>`;
  const themed = `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${widgetUrl}?theme=dark" />
  <img src="${widgetUrl}" alt="${viewer.pet.name} the GitPet" width="480" />
</picture>`;
  const isPublic = viewer.preferences.widgetPublic;

  return (
    <>
      <PageHeader
        eyebrow="README Widget"
        title="Show Mochi on your GitHub profile"
        description="A live SVG card of your pet that you can embed in your profile README. It updates whenever GitPet syncs your contributions."
      />

      {!isDemo && !isPublic && (
        <div className="notice" role="note" style={{ marginBottom: "var(--space-6)" }}>
          <p>
            <strong>Your widget is private.</strong> Visitors will see a “This GitPet is hiding” card until you turn on{" "}
            <Link href="/settings#widget">public widget</Link> in Settings. The preview below is only visible to you.
          </p>
        </div>
      )}
      {isDemo && (
        <div className="notice" role="note" style={{ marginBottom: "var(--space-6)" }}>
          <p>
            <strong>Demo preview.</strong> Connect GitHub to get a widget URL for your own profile.
          </p>
        </div>
      )}

      <section className={`card ${styles.preview}`} aria-labelledby="preview-heading">
        <h2 id="preview-heading">Preview</h2>
        {/* A plain <img> on purpose: this is exactly how GitHub renders the widget. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewSrc} alt={`${viewer.pet.name} README widget preview`} width={480} height={170} className={styles.image} />
        <p className="field-hint">
          Shows: pet, stage, level{viewer.preferences.widgetShowStreak ? ", current streak" : ""}
          {viewer.preferences.widgetShowTotal ? ", total contributions" : ""} and a short message.{" "}
          <Link href="/settings#widget">Change what&apos;s shared</Link>.
        </p>
      </section>

      <section className={`card ${styles.snippets}`} aria-labelledby="embed-heading">
        <h2 id="embed-heading">Embed code</h2>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <h3>Markdown</h3>
            <CopyButton text={markdown} label="Copy Markdown" />
          </div>
          <CodeBlock code={markdown} language="text" />
        </div>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <h3>HTML</h3>
            <CopyButton text={html} label="Copy HTML" />
          </div>
          <CodeBlock code={html} language="text" />
        </div>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <h3>Light + dark mode</h3>
            <CopyButton text={themed} label="Copy" />
          </div>
          <CodeBlock code={themed} language="text" />
        </div>
      </section>

      <section className={`card ${styles.steps}`} aria-labelledby="howto-heading">
        <h2 id="howto-heading">Add it to your profile README</h2>
        <ol>
          <li>
            Create (or open) the repository named exactly <code>{login}</code> — GitHub shows its README on your
            profile.
          </li>
          <li>
            Enable <strong>Public widget</strong> in <Link href="/settings#widget">Settings</Link>.
          </li>
          <li>Paste the Markdown snippet into README.md and commit.</li>
          <li>Visit your profile — Mochi will be waiting!</li>
        </ol>
        <h3>Good to know</h3>
        <ul>
          <li>
            GitHub proxies README images through its image cache (camo). Updates usually appear within a few hours;
            GitPet sends <code>Cache-Control: max-age=1800</code>.
          </li>
          <li>
            The widget is a plain SVG with no scripts. Mochi&apos;s gentle bob is a CSS animation that GitHub displays in
            most browsers; where animation isn&apos;t supported you&apos;ll see a still image.
          </li>
          <li>Viewers don&apos;t need to sign in, and no tokens or private data are ever included in the image.</li>
        </ul>
      </section>
    </>
  );
}
