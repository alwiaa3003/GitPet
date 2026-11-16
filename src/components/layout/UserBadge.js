import Image from "next/image";
import Link from "next/link";
import { exitDemoAction, signOutAction } from "@/app/actions/auth";
import { getViewer } from "@/lib/viewer";
import styles from "./AppShell.module.css";

export default async function UserBadge() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <Link href="/signin" className="btn btn-primary btn-sm">
        Connect GitHub
      </Link>
    );
  }
  if (viewer.mode === "demo") {
    return (
      <div className={styles.user}>
        <span className="badge badge-peach">Demo mode</span>
        <form action={exitDemoAction}>
          <button type="submit" className="btn btn-ghost btn-sm">
            Exit demo
          </button>
        </form>
      </div>
    );
  }
  return (
    <div className={styles.user}>
      {viewer.user.avatarUrl && (
        <Image src={viewer.user.avatarUrl} alt="" width={32} height={32} className={styles.avatar} />
      )}
      <span className={styles.login}>{`@${viewer.user.login}`}</span>
      <form action={signOutAction}>
        <button type="submit" className="btn btn-ghost btn-sm">
          Sign out
        </button>
      </form>
    </div>
  );
}
