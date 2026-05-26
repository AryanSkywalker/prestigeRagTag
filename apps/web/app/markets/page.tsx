export default function MarketsPage() {
  return (
    <main className="container py-16">
      <h1 className="font-sans text-4xl font-bold">Markets</h1>
      <p className="mt-2 text-sm text-muted">
        Open yes/no questions on upcoming Indian events. Live odds, mandatory
        resolution source on every market.
      </p>
      <div className="mt-10 rounded-md border border-border bg-surface p-6 text-sm text-muted">
        Market list will render here once the API is wired to Supabase.
      </div>
    </main>
  );
}
