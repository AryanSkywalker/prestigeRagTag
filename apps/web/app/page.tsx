import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="container py-20">
      <p className="mb-4 text-xs uppercase tracking-[0.3em] text-accent">
        {"// the prestige"}
      </p>
      <h1 className="font-sans text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
        Trade <span className="text-accent">predictions</span>,
        <br />
        not <span className="text-muted">money</span>.
      </h1>
      <p className="mt-6 max-w-xl text-sm text-muted">
        A zero-money prediction market for Indian events. Stake virtual points,
        build a public track record, and sell your reasoning on the markets you
        called right.
      </p>

      <div className="mt-10 flex gap-3">
        <Button asChild>
          <Link href="/markets">Browse markets</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/prestige">Read Prestige reports</Link>
        </Button>
      </div>
    </main>
  );
}
