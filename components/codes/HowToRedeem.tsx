const STEPS: { title: string; body: string }[] = [
  { title: 'Open the game', body: 'Launch Pet Simulator 99 from the Roblox app or website.' },
  { title: 'Find the code box', body: 'Open the in-game menu or settings and look for the option to enter codes.' },
  { title: 'Enter the code', body: 'Paste the code exactly as shown, then confirm to claim the reward.' },
];

export function HowToRedeem() {
  return (
    <section aria-labelledby="redeem-heading" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="redeem-heading" className="font-display text-lg font-semibold">How to redeem codes</h2>
      <ol className="mt-4 grid gap-4 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 font-display text-sm font-semibold text-primary">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="mt-0.5 text-sm text-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">Most codes can be redeemed once per account.</p>
    </section>
  );
}
