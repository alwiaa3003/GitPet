import { Suspense } from "react";
import Logo from "./Logo";
import MobileNav from "./MobileNav";
import NavLinks from "./NavLinks";
import UserBadge from "./UserBadge";
import styles from "./AppShell.module.css";

export default function AppShell({ children }) {
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <aside className={styles.sidebar}>
        <Logo href="/" />
        <nav aria-label="Main" className={styles.nav}>
          <NavLinks />
        </nav>
        <div className={styles.sidebarFooter}>
          <Suspense fallback={<span className={styles.userPlaceholder} />}>
            <UserBadge />
          </Suspense>
        </div>
      </aside>
      <header className={styles.topbar}>
        <Logo href="/" />
        <MobileNav>
          <Suspense fallback={null}>
            <UserBadge />
          </Suspense>
        </MobileNav>
      </header>
      <main id="main" className={styles.main}>
        {children}
      </main>
    </div>
  );
}
