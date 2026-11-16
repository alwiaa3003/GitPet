"use client";

import { useActionState, useState } from "react";
import { disconnectAccount, updateTimeZone, updateWidgetSettings } from "@/app/actions/settings";
import SubmitButton from "@/components/ui/SubmitButton";
import styles from "@/components/pet/PetForms.module.css";

function Status({ state }) {
  if (!state?.message) return null;
  return (
    <p className={state.ok ? styles.ok : styles.error} role={state.ok ? "status" : "alert"}>
      {state.message}
    </p>
  );
}

export function TimeZoneForm({ current, zones, disabled }) {
  const [state, action] = useActionState(updateTimeZone, null);
  const [value, setValue] = useState(current);
  return (
    <form action={action} className={styles.form}>
      <div className="field">
        <label htmlFor="tz">Time zone</label>
        <select id="tz" name="timeZone" className="input" value={value} onChange={(e) => setValue(e.target.value)} disabled={disabled}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <span className="field-hint">
          Decides when your day starts and ends for streaks. If you haven&apos;t contributed yet today, yesterday&apos;s
          streak stays alive until midnight in this zone.
        </span>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={disabled}
          onClick={() => {
            const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (zones.includes(detected)) setValue(detected);
          }}
        >
          Use my browser&apos;s time zone
        </button>
        <SubmitButton disabled={disabled}>Save time zone</SubmitButton>
      </div>
      <Status state={state} />
    </form>
  );
}

export function WidgetSettingsForm({ preferences, disabled }) {
  const [state, action] = useActionState(updateWidgetSettings, null);
  return (
    <form action={action} className={styles.form}>
      <fieldset className={styles.fieldset} disabled={disabled}>
        <legend className="field-label">README widget &amp; privacy</legend>
        <label className={styles.checkbox}>
          <input type="checkbox" name="widgetPublic" defaultChecked={preferences.widgetPublic} />
          <span>
            <strong>Public widget</strong>
            <span className="field-hint">Anyone with the link (e.g. README visitors) can see your pet card.</span>
          </span>
        </label>
        <label className={styles.checkbox}>
          <input type="checkbox" name="widgetShowStreak" defaultChecked={preferences.widgetShowStreak} />
          <span>
            <strong>Show current streak</strong>
            <span className="field-hint">Displays “12-day streak” on the card.</span>
          </span>
        </label>
        <label className={styles.checkbox}>
          <input type="checkbox" name="widgetShowTotal" defaultChecked={preferences.widgetShowTotal} />
          <span>
            <strong>Show total contributions</strong>
            <span className="field-hint">Totals may include private contributions, so this is off by default.</span>
          </span>
        </label>
      </fieldset>
      <SubmitButton disabled={disabled}>Save privacy settings</SubmitButton>
      <Status state={state} />
    </form>
  );
}

export function DisconnectForm({ login, disabled }) {
  const [state, action] = useActionState(disconnectAccount, null);
  return (
    <form action={action} className={styles.form}>
      <div className="field">
        <label htmlFor="confirm">
          Type <code>{login}</code> to confirm
        </label>
        <input id="confirm" name="confirm" className="input" autoComplete="off" disabled={disabled} required />
      </div>
      <SubmitButton className="btn btn-danger" pendingLabel="Disconnecting…" disabled={disabled}>
        Disconnect &amp; delete my data
      </SubmitButton>
      <Status state={state} />
    </form>
  );
}
