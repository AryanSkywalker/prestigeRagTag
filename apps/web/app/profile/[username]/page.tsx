interface Props {
  params: { username: string };
}

export default function ProfilePage({ params }: Props) {
  return (
    <main className="container py-16">
      <p className="text-xs uppercase tracking-[0.3em] text-accent">
        {"// profile"}
      </p>
      <h1 className="mt-2 font-sans text-3xl font-bold">@{params.username}</h1>
      <p className="mt-2 text-sm text-muted">
        Public, immutable track record. Accuracy %, Brier score, category
        breakdown, prestige reports authored.
      </p>
    </main>
  );
}
