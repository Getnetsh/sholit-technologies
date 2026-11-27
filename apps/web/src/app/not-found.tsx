import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="shell section subpage">
      <h1>Page not found</h1>
      <p>This address may have changed.</p>
      <Link className="button page-details" href="/">Go to the homepage</Link>
    </main>
  );
}
