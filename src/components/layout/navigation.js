// Single source of truth for app navigation.
export const APP_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "paw" },
  { href: "/pet", label: "My Pet", icon: "heart" },
  { href: "/activity", label: "Activity", icon: "calendar" },
  { href: "/achievements", label: "Achievements", icon: "trophy" },
  { href: "/graphql-lab", label: "GraphQL Lab", icon: "gem" },
  { href: "/readme-widget", label: "README Widget", icon: "star" },
  { href: "/settings", label: "Settings", icon: "sprout" },
];

/** Paths that require a signed-in (or demo) viewer. Used by the proxy. */
export const PROTECTED_PATHS = ["/dashboard", "/pet", "/activity", "/achievements", "/readme-widget", "/settings"];

export function isProtectedPath(pathname) {
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
