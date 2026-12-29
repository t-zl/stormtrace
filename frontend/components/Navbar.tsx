import Link from "next/link";

// Shared navbar shown on every page.
// Links use next/link so the static export gives normal <a> tags with
// trailing slashes (/triage/), which Azure Storage static website hosting serves correctly.
export default function Navbar() {
  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo">
        StormTrace
      </Link>
      <nav className="navbar-links" aria-label="Main">
        <Link href="/">Report</Link>
        <Link href="/triage/">Triage</Link>
      </nav>
    </header>
  );
}
