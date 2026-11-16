"use client";

import { useState } from "react";
import styles from "./FieldExplorer.module.css";

/**
 * Click a field to learn what it does and where GitPet uses it. Purely
 * educational — nothing here sends queries anywhere.
 */
export default function FieldExplorer({ fields }) {
  const [active, setActive] = useState(fields[0]?.name);
  const current = fields.find((f) => f.name === active) ?? fields[0];
  return (
    <div className={styles.explorer}>
      <ul className={styles.list} role="tablist" aria-label="Query fields" aria-orientation="vertical">
        {fields.map((f) => (
          <li key={f.name} role="presentation">
            <button
              type="button"
              role="tab"
              id={`field-tab-${f.name}`}
              aria-selected={f.name === current.name}
              aria-controls="field-panel"
              className={`${styles.item} ${f.name === current.name ? styles.active : ""}`}
              style={{ paddingLeft: `calc(var(--space-3) + ${f.depth * 14}px)` }}
              onClick={() => setActive(f.name)}
            >
              <code>{f.label ?? f.name}</code>
            </button>
          </li>
        ))}
      </ul>
      <div id="field-panel" role="tabpanel" aria-labelledby={`field-tab-${current.name}`} className={styles.panel}>
        <p className={styles.type}>
          <code>{current.label ?? current.name}</code>
          <span className="badge badge-neutral">{current.type}</span>
        </p>
        <p>{current.description}</p>
        {current.usedFor && (
          <p className={styles.used}>
            <strong>In GitPet:</strong> {current.usedFor}
          </p>
        )}
      </div>
    </div>
  );
}
