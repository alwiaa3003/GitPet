import Image from "next/image";
import { Suspense } from "react";
import { signOutAction } from "@/app/actions/auth";
import DemoBanner from "@/components/dashboard/DemoBanner";
import PageHeader, { PageSkeleton } from "@/components/dashboard/PageHeader";
import { RenameForm } from "@/components/pet/PetForms";
import { DisconnectForm, TimeZoneForm, WidgetSettingsForm } from "@/components/settings/SettingsForms";
import { formatRelative } from "@/components/ui/RelativeTime";
import { requireViewer } from "@/lib/viewer";
import styles from "./settings.module.css";

export const metadata = { title: "Settings" };

function timeZones(current) {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return [...new Set(["UTC", current, ...zones])];
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton title="settings" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const viewer = await requireViewer("/settings");
  const isDemo = viewer.mode === "demo";
  const { user, preferences, sync } = viewer;

  return (
    <>
      <PageHeader eyebrow="Settings" title="Settings" description="Your account, your pet and what you share." />
      <DemoBanner viewer={viewer} />

      <div className={styles.grid}>
        <section className="card" aria-labelledby="account-heading">
          <h2 id="account-heading">GitHub account</h2>
          <div className={styles.account}>
            {user.avatarUrl ? (
              <Image src={user.avatarUrl} alt="" width={64} height={64} className={styles.avatar} />
            ) : (
              <span className={styles.avatarPlaceholder} aria-hidden="true" />
            )}
            <div>
              <p className={styles.accountName}>{user.name ?? user.login}</p>
              <p>
                <a href={user.profileUrl} rel="noopener noreferrer" target="_blank">
                  {`@${user.login}`}
                </a>
              </p>
            </div>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Permissions</dt>
              <dd>Public profile &amp; contribution calendar (no repository access)</dd>
            </div>
            <div>
              <dt>Last sync</dt>
              <dd>{isDemo ? "Demo data" : sync.lastSyncedAt ? formatRelative(sync.lastSyncedAt, viewer.now) : "Not yet"}</dd>
            </div>
            <div>
              <dt>Connection</dt>
              <dd>{isDemo ? "Demo" : sync.tokenStatus === "valid" ? "Connected" : "Needs reconnecting"}</dd>
            </div>
          </dl>
          <form action={signOutAction}>
            <button type="submit" className="btn btn-secondary">
              Sign out
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="pet-heading">
          <h2 id="pet-heading">Pet name</h2>
          <RenameForm currentName={viewer.pet.name} disabled={isDemo} />
        </section>

        <section className="card" aria-labelledby="tz-heading">
          <h2 id="tz-heading">Time zone</h2>
          <TimeZoneForm current={preferences.timeZone} zones={timeZones(preferences.timeZone)} disabled={isDemo} />
        </section>

        <section className="card" id="widget" aria-labelledby="widget-heading">
          <h2 id="widget-heading">Privacy</h2>
          <WidgetSettingsForm preferences={preferences} disabled={isDemo} />
        </section>

        <section className={`card ${styles.danger}`} aria-labelledby="danger-heading">
          <h2 id="danger-heading">Disconnect account</h2>
          <p>
            Deletes your GitPet account, pet, history and stored token, and asks GitHub to revoke GitPet&apos;s access.
            Your GitHub data is untouched. You can also revoke access any time under GitHub → Settings → Applications.
          </p>
          <DisconnectForm login={user.login} disabled={isDemo} />
        </section>
      </div>
    </>
  );
}
