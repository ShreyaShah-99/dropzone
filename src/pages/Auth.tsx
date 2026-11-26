import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api, useAuth, type User } from "../api";
import Logo from "../components/Logo";

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-7">
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-mute">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = props;
  return (
    <div>
      <label className="label" htmlFor={rest.name}>{label}</label>
      <input id={rest.name} className="input" {...rest} />
    </div>
  );
}

export const ErrorBox = ({ msg }: { msg: string }) =>
  msg ? <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{msg}</p> : null;

function useSubmit(fn: (f: FormData) => Promise<void>) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await fn(new FormData(e.currentTarget));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, onSubmit };
}

function GoogleButton() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    api<{ enabled: boolean }>("/auth/google/status").then((r) => setEnabled(r.enabled)).catch(() => {});
  }, []);
  if (!enabled) return null;
  return <a href="/api/auth/google" className="btn-secondary mt-4 w-full">Continue with Google</a>;
}

/** Where to go after signing in: back to the page that asked for it (e.g. the wizard with a pasted link). */
const useFrom = () => (useLocation().state as { from?: string } | null)?.from ?? "/app";

export function Login() {
  const { setUser } = useAuth();
  const nav = useNavigate();
  const from = useFrom();
  const { error, busy, onSubmit } = useSubmit(async (f) => {
    const r = await api<{ user: User }>("/auth/login", { email: f.get("email"), password: f.get("password") });
    setUser(r.user);
    nav(from, { replace: true });
  });
  return (
    <Shell title="Welcome back" sub="Log in to see your registrations.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <ErrorBox msg={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <GoogleButton />
      <div className="mt-5 flex justify-between text-sm">
        <Link to="/forgot-password" className="text-mute hover:text-ink">Forgot password?</Link>
        <Link to="/register" state={{ from }} className="btn-link">Create account</Link>
      </div>
    </Shell>
  );
}

export function Register() {
  const { setUser } = useAuth();
  const nav = useNavigate();
  const from = useFrom();
  const { error, busy, onSubmit } = useSubmit(async (f) => {
    const r = await api<{ user: User }>("/auth/register", { name: f.get("name"), email: f.get("email"), password: f.get("password") });
    setUser(r.user);
    nav(from, { replace: true });
  });
  return (
    <Shell title="Create your account" sub="Free. Takes 20 seconds.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Name" name="name" autoComplete="name" required maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required placeholder="8+ characters, with a number" />
        <ErrorBox msg={error} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <GoogleButton />
      <p className="mt-5 text-center text-sm text-mute">
        Already have an account? <Link to="/login" state={{ from }} className="btn-link">Log in</Link>
      </p>
    </Shell>
  );
}

export function Forgot() {
  const [done, setDone] = useState(false);
  const { error, busy, onSubmit } = useSubmit(async (f) => {
    await api("/auth/forgot-password", { email: f.get("email") });
    setDone(true);
  });
  return (
    <Shell title="Reset your password" sub="We'll email you a link to set a new one.">
      {done ? (
        <p className="text-sm text-mute">If an account exists for that email, a reset link is on its way. It expires in 1 hour.</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email" name="email" type="email" required />
          <ErrorBox msg={error} />
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
        </form>
      )}
      <Link to="/login" className="mt-5 block text-center text-sm text-mute hover:text-ink">Back to log in</Link>
    </Shell>
  );
}

export function Reset() {
  const token = useSearchParams()[0].get("token") ?? "";
  const nav = useNavigate();
  const { error, busy, onSubmit } = useSubmit(async (f) => {
    await api("/auth/reset-password", { token, password: f.get("password") });
    nav("/login", { replace: true });
  });
  return (
    <Shell title="Choose a new password" sub="You'll be signed out on all devices.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <ErrorBox msg={token ? error : "This reset link is missing its token."} />
        <button className="btn-primary w-full" disabled={busy || !token}>{busy ? "Saving…" : "Update password"}</button>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const token = useSearchParams()[0].get("token") ?? "";
  const { user, setUser } = useAuth();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [msg, setMsg] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // StrictMode runs effects twice; the token is single-use.
    started.current = true;
    if (!token) {
      setState("error");
      setMsg("This verification link is missing its token.");
      return;
    }
    api("/auth/verify-email", { token })
      .then(() => {
        setState("ok");
        if (user) setUser({ ...user, emailVerified: true });
      })
      .catch((e: Error) => {
        setState("error");
        setMsg(e.message);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <Shell
      title={state === "ok" ? "Email verified" : state === "error" ? "Verification failed" : "Verifying…"}
      sub={state === "ok" ? "You're all set." : state === "error" ? msg : "One moment."}
    >
      <Link to={user ? "/app" : "/login"} className="btn-primary w-full">Continue</Link>
    </Shell>
  );
}
