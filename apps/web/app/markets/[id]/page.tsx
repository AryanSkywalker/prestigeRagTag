interface Props {
  params: { id: string };
}

export default function MarketDetailPage({ params }: Props) {
  return (
    <main className="container py-16">
      <p className="text-xs uppercase tracking-[0.3em] text-accent">
        {"// market"}
      </p>
      <h1 className="mt-2 font-sans text-3xl font-bold">{params.id}</h1>
      <p className="mt-2 text-sm text-muted">
        Stake form, live odds, and resolution source live here.
      </p>
    </main>
  );
}
