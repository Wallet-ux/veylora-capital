import Link from "next/link";
export default function Missing() {
  return (
    <main className="wrap blockSpace stack">
      <h1>Page unavailable</h1>
      <Link href="/">Return home →</Link>
    </main>
  );
}
