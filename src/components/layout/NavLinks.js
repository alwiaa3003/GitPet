"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import PixelIcon from "@/components/ui/PixelIcon";
import { APP_NAV } from "./navigation";
import styles from "./AppShell.module.css";

export default function NavLinks({ onNavigate }) {
  const pathname = usePathname();
  return (
    <ul className={styles.navList}>
      {APP_NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
            >
              <PixelIcon name={item.icon} size={18} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
