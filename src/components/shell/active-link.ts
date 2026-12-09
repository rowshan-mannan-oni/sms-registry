/**
 * Whether a nav link is the current section. An area's home ("/staff") matches only
 * itself; a section ("/staff/students") also matches its sub-pages ("/staff/students/123").
 */
export function isActiveLink(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  const isAreaHome = href.split("/").length === 2;
  return !isAreaHome && pathname.startsWith(href + "/");
}
