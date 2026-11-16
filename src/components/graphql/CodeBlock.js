import { tokenize } from "@/lib/graphql/highlight";
import styles from "./CodeBlock.module.css";

/** Read-only, syntax-highlighted code. Rendered on the server. */
export default function CodeBlock({ code, language = "graphql", title, highlight = [] }) {
  const tokens = tokenize(code, language);
  const marked = new Set(highlight);
  return (
    <figure className={styles.figure}>
      {title && <figcaption className={styles.title}>{title}</figcaption>}
      <pre className={styles.pre} tabIndex={0}>
        <code>
          {tokens.map((t, i) =>
            t.type === "space" || t.type === "plain" ? (
              t.value
            ) : (
              <span key={i} className={`${styles[t.type] ?? ""} ${marked.has(t.value) ? styles.marked : ""}`}>
                {t.value}
              </span>
            ),
          )}
        </code>
      </pre>
    </figure>
  );
}
