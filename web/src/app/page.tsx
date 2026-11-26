// Placeholder until T26 builds Home; proves the theme tokens render.
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-12 md:px-8">
      <h1 className="text-[32px] leading-9 font-bold md:text-[56px] md:leading-[60px]">ReelRate</h1>
      <p className="text-muted-foreground">The web app is being built. Tokens: dark by default.</p>
      <span className="inline-flex w-fit rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">
        Post Review
      </span>
    </main>
  );
}
