import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useNow } from "../clock";
import AppShell, { BackLink, StatusBadge } from "../components/AppShell";
import LinkPaste from "../components/LinkPaste";
import MissingAnswers from "../components/MissingAnswers";
import {
    EDITABLE, cancelRegistration, deleteRegistration, formatWhen, getRegistration, isSafeUrl, markSubmitted, missingRequired, type Registration,
} from "../registrations";
import { ErrorBox } from "./Auth";
import { Countdown } from "./Wizard";

export function CopyList({ fields }: { fields: { fieldName: string; value: string }[] }) {
  const [copied, setCopied] = useState("");
  const copy = async (k: string, v: string) => {
    await navigator.clipboard.writeText(v).catch(() => {});
    setCopied(k);
    setTimeout(() => setCopied(""), 1500);
  };
  return (
    <ul className="divide-y divide-line">
      {fields.filter((f) => f.value).map((f) => (
        <li key={f.fieldName} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="text-xs text-mute">{f.fieldName}</p>
            <p className="whitespace-pre-line break-words text-sm">{f.value}</p>
          </div>
          <button type="button" className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs" onClick={() => copy(f.fieldName, f.value)}>
            {copied === f.fieldName ? "Copied" : "Copy"}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function RegistrationDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const justSaved = (useLocation().state as { justSaved?: boolean } | null)?.justSaved;
  const now = useNow(1000);
  const [r, setR] = useState<Registration | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => getRegistration(id).then(setR).catch((e: Error) => setError(e.message)), [id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 5_000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (fn: () => Promise<unknown>, after?: () => void) => {
    setError("");
    try {
      await fn();
      after ? after() : load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!r) return <AppShell>{error ? <ErrorBox msg={error} /> : <p className="text-mute">Loading…</p>}</AppShell>;

  const left = new Date(r.openingAt).getTime() - now;
  const upcoming = left > 0 && (r.status === "SCHEDULED" || r.status === "WAITING");
  const formLink = r.prefillUrl ?? r.url ?? "";
  const needsLink = !r.url && ["SCHEDULED", "WAITING", "ACTION_REQUIRED"].includes(r.status);
  const onLinkAdded = (fresh: Registration) => {
    setR((old) => (old ? { ...old, ...fresh } : fresh));
    const target = fresh.prefillUrl ?? fresh.url;
    if (fresh.status === "ACTION_REQUIRED" && target && isSafeUrl(target)) window.open(target, "_blank", "noopener");
  };
  const answers = (r.fields ?? []).map((f) => ({ fieldName: f.fieldName, value: f.value }));

  return (
    <AppShell>
      <BackLink to="/app">My registrations</BackLink>
      {justSaved && (
        <p role="status" className="mb-4 rounded-lg border border-ok/20 bg-ok-soft px-4 py-3 text-sm text-ok">
          Scheduled. Open the launch page before the opening time so the form opens at the exact second.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={r.status} />
        <span className="text-sm text-mute">{r.platform}</span>
      </div>
      <h1 className="mt-2 text-2xl font-bold">{r.eventName}</h1>
      <p className="mt-1 text-sm text-mute">Opens {formatWhen(r.openingAt, r.timezone)}</p>

      <div className="mt-6 space-y-6">
        {upcoming && (
          <section className="card p-6 text-center">
            <p className="text-sm font-medium text-accent">Registration opens in</p>
            <Countdown ms={left} />
            <Link to={`/go/${r.id}`} target="_blank" rel="noopener" className="btn-primary mt-5">Open launch page</Link>
            <p className="mt-2 text-xs text-mute">Keep it open. At opening time it takes you straight to the {r.kind === "google_form" ? "filled-in form" : "registration page"}.</p>
          </section>
        )}

        {needsLink && (
          <section className={`card p-6 ${left <= 0 ? "border-2 border-accent" : ""}`}>
            <h2 className="font-semibold">{left <= 0 ? "Paste the link now" : "Link comes out at opening time"}</h2>
            <p className="mb-4 mt-1 text-sm text-mute">
              {left <= 0
                ? "Copy it from WhatsApp, Instagram or email and paste it below. DROPZONE fills in your details and opens the form."
                : "Paste it here or on the launch page when you get it. If you get it early, add it now."}
            </p>
            <LinkPaste id={r.id} onDone={onLinkAdded} autoFocus={left <= 0} />
          </section>
        )}

        {!needsLink && r.status === "ACTION_REQUIRED" && missingRequired(r).length > 0 && (
          <MissingAnswers
            r={r}
            onDone={(fresh) => {
              setR(fresh);
              if (fresh.prefillUrl && isSafeUrl(fresh.prefillUrl)) window.open(fresh.prefillUrl, "_blank", "noopener");
            }}
            onSkip={() => isSafeUrl(formLink) && window.open(formLink, "_blank", "noopener")}
          />
        )}

        {!needsLink && (r.status === "ACTION_REQUIRED" || r.status === "OPEN") && (
          <section className="card border-warn/30 p-6">
            <h2 className="font-semibold">Registration is open. Finish it now</h2>
            {r.statusMessage && <p className="mt-1 text-sm text-mute">{r.statusMessage}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {isSafeUrl(formLink) && <a href={formLink} target="_blank" rel="noopener noreferrer" className="btn-primary">{r.prefillUrl ? "Open filled-in form" : "Open registration page"}</a>}
              <button className="btn-secondary" onClick={() => act(() => markSubmitted(r.id))}>I've submitted it</button>
            </div>
          </section>
        )}

        {(r.status === "FAILED" || r.status === "SUBMITTED" || r.status === "CANCELLED") && r.statusMessage && (
          <p className={`rounded-lg px-4 py-3 text-sm ${r.status === "FAILED" ? "bg-danger-soft text-danger" : "bg-zinc-100 text-ink"}`}>{r.statusMessage}</p>
        )}

        <section className="card p-6">
          <h2 className="font-semibold">Your answers</h2>
          <p className="mt-1 break-all text-sm text-mute">{r.url ?? "Link: you'll paste it at opening time"}</p>
          {answers.some((a) => a.value) ? <div className="mt-3"><CopyList fields={answers} /></div> : <p className="mt-3 text-sm text-mute">No answers saved.</p>}
          {(r.fields ?? []).some((f) => f.required && !f.value) && (
            <p className="mt-3 text-sm text-warn">Some required questions have no answer. Fill them in on the form.</p>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-semibold">Activity</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {(r.logs ?? []).map((l, i) => (
              <li key={i} className="flex gap-3">
                <time className="shrink-0 font-mono text-xs leading-5 text-mute">{new Date(l.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
                <span>{l.message}</span>
              </li>
            ))}
          </ol>
        </section>

        <ErrorBox msg={error} />
        <div className="flex flex-wrap gap-2">
          {EDITABLE.includes(r.status) && <Link to={`/app/r/${r.id}/edit`} className="btn-secondary">{r.status === "CANCELLED" || r.status === "FAILED" ? "Reschedule" : "Edit"}</Link>}
          {!["SUBMITTED", "FAILED", "CANCELLED"].includes(r.status) && (
            <button className="btn-secondary" onClick={() => confirm("Cancel this registration?") && act(() => cancelRegistration(r.id))}>Cancel registration</button>
          )}
          <button className="ml-auto text-sm text-mute hover:text-danger"
            onClick={() => confirm("Delete this registration and its saved answers?") && act(() => deleteRegistration(r.id), () => nav("/app"))}>Delete</button>
        </div>
      </div>
    </AppShell>
  );
}
