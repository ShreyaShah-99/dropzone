import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../api";
import Logo from "../components/Logo";

const steps = [
  ["Paste your link", "A Google Form, an event page, or any registration website."],
  ["Add your details", "Name, email, phone and any answers the form asks for. Saved for next time."],
  ["Schedule your registration", "Pick when it opens. DROPZONE reminds you and opens the form, filled in, at that exact second."],
];

export default function Landing() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [url, setUrl] = useState("");

  const start = (e: FormEvent) => {
    e.preventDefault();
    nav(`/new?url=${encodeURIComponent(url.trim())}`);
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <Link to="/app" className="btn-secondary !py-2">My registrations</Link>
          ) : (
            <>
              <Link to="/login" className="px-3 py-2 text-mute hover:text-ink">Log in</Link>
              <Link to="/register" className="btn-primary !py-2">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-5 pb-16 pt-14 text-center sm:pt-24">
          <p className="mb-4 text-sm font-medium text-accent">Fill Once. Schedule Once. Never Miss a Drop.</p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Never Miss Your Next Opportunity.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-mute">
            Add your registration link, save your details, and let DROPZONE prepare everything before registration opens.
          </p>

          <form onSubmit={start} className="mx-auto mt-10 flex max-w-xl flex-col gap-3 sm:flex-row">
            <label htmlFor="hero-url" className="sr-only">Paste your registration URL</label>
            <input id="hero-url" type="url" required className="input !py-3 sm:flex-1" placeholder="Paste your registration URL"
              value={url} onChange={(e) => setUrl(e.target.value)} />
            <button className="btn-primary !py-3 !px-5">Create Scheduled Registration</button>
          </form>
          <p className="mt-3 text-xs text-mute">Works with Google Forms and any registration website.</p>
        </section>

        <section className="border-t border-line bg-page">
          <ol className="mx-auto grid max-w-5xl gap-4 px-5 py-14 sm:grid-cols-3">
            {steps.map(([t, d], i) => (
              <li key={t} className="card p-6">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">{i + 1}</span>
                <h2 className="mt-4 font-semibold">{t}</h2>
                <p className="mt-1.5 text-sm text-mute">{d}</p>
              </li>
            ))}
          </ol>

          <div className="mx-auto grid max-w-5xl gap-4 px-5 pb-16 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-white p-6">
              <h3 className="font-semibold">Google Forms</h3>
              <p className="mt-1.5 text-sm text-mute">
                DROPZONE reads the questions and fills in your answers. At opening time it opens the form ready to go. You check it and press Submit.
              </p>
            </div>
            <div className="rounded-xl border border-line bg-white p-6">
              <h3 className="font-semibold">Any other website</h3>
              <p className="mt-1.5 text-sm text-mute">
                You get reminders, and the page opens at the exact second with your details beside it to copy in. DROPZONE never bypasses CAPTCHAs, queues or sign-ins.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-sm text-mute">© {new Date().getFullYear()} DROPZONE</footer>
    </div>
  );
}
