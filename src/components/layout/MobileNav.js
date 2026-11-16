"use client";

import { useState } from "react";
import NavLinks from "./NavLinks";
import styles from "./AppShell.module.css";

export default function MobileNav({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.mobileNav}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav id="mobile-menu" aria-label="Main" className={styles.mobileMenu} hidden={!open}>
        <NavLinks onNavigate={() => setOpen(false)} />
        <div className={styles.mobileMenuFooter}>{children}</div>
      </nav>
    </div>
  );
}
