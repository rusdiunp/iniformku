import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

const features = [
  { title: "Prompt to form", body: "Describe what you need — “registration for a 2-day workshop with meal preference” — and get a ready-to-edit form." },
  { title: "Manual builder", body: "Ten field types, required rules, reordering and live preview. Tweak anything the AI made, or start blank." },
  { title: "Responses & CSV", body: "Per-question summaries, a full response table and one-click CSV export." },
  { title: "Short links", body: "Shorten any URL with a random code or your own alias, and track clicks." },
  { title: "Custom domains", body: "Verify your domain with a DNS TXT record and serve short links and forms on it." },
  { title: "Self-hostable", body: "MIT licensed. Next.js + Prisma. SQLite out of the box, Postgres in production." },
];

export default async function Home() {
  const user = await getCurrentUser();
  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="text-xl font-bold text-brand-600">Iniformku</span>
        <nav className="flex gap-2">
          {user ? (
            <Link href="/dashboard" className="btn-primary">Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto max-w-3xl px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Type what you need. Get a form.</h1>
        <p className="mt-5 text-lg text-slate-600">
          Iniformku is an open-source form builder that turns a prompt into a working form — with a full manual
          editor, short links with custom aliases, and your own domain.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={user ? "/dashboard/forms/new" : "/register"} className="btn-primary px-6 py-3 text-base">
            Create a form
          </Link>
          <a href="https://github.com/rusdiunp/iniformku" className="btn-secondary px-6 py-3 text-base">View on GitHub</a>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="card p-5">
            <h2 className="font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{f.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
