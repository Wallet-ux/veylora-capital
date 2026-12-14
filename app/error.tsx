"use client";
import { Button } from "@/components/ui/button";
export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <main className="wrap blockSpace stack">
      <h1>We couldn’t load this view</h1>
      <p>
        Check your connection. Confirm transaction history before submitting
        again.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
