import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { clockOffset, serverNow, syncClock } from "../clock";
import { StatusBadge } from "../components/AppShell";
import LinkPaste from "../components/LinkPaste";
import { LogoMark } from "../components/Logo";
import MissingAnswers from "../components/MissingAnswers";
import { formatWhen, getRegistration, isSafeUrl, missingRequired, type Registration } from "../registrations";
import { Countdown } from "./Wizard";

// Chrome throttles timers in hidden tabs (down to once a minute after a while).
// Timers inside a Web Worker are not throttled that way, so the worker does the ticking.
const workerSrc = `let id; onmessage = (e) => { clearInterval(id); if (e.data) id = setInterval(() => postMessage(0), e.data); };`;

const ALERTS = [
  { at: 5 * 60e3, text: "opens in 5 minutes." },
  { at: 60e3, text: "opens in 1 minute." },
  { at: 10e3, text: "opens in 10 seconds." },
];

function notify(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    const n = new Notification(title, { body, icon: "/favicon.svg", tag: "dropzone" });
    n.onclick = () => window.focus();
  }
}

export default function Launch() {
  const { id = "" } = useParams();
  const [r, setR] = useState<Registration | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(serverNow);
  const [auto, setAuto] = useState(true);
  const [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "denied"));
  const [synced, setSynced] = useState(false);
  const [skipped, setSkipped] = useState(false); // user chose to answer the missing questions on the form itself
  const fired = useRef(new Set<number>());
  const opened = useRef(false);
  const autoRef = useRef(auto);
  autoRef.current = auto;

  useEffect(() => {
    getRegistration(id).then(setR).catch((e: Error) => setError(e.message));
    syncClock()?.then(() => setSynced(true));
  }, [id]);

  const openTarget = (reg: Registration) => {
    const target = reg.prefillUrl ?? reg.url;
    if (opened.current || !target || !isSafeUrl(target)) return;
    opened.current = true;
    window.location.assign(target);
  };

  // The user just pasted the link: open the result straight away if it's ready; otherwise polling takes over.
  const onLinkAdded = (reg: Registration) => {
    setR(reg);
    // Questions left to answer: ask for them here first (the MissingAnswers box), then open.
    if (missingRequired(reg).length) return;
    goNow(reg);
  };

  // Navigate in response to the user's own click or paste, so it works even when opened late.
  const goNow = (reg: Registration) => {
    const target = reg.prefillUrl ?? reg.url;
    if (reg.status === "ACTION_REQUIRED" && target && isSafeUrl(target)) {
      opened.current = true;
      window.location.assign(target);
    }
  };

  // Countdown and alerts.
  useEffect(() => {
    if (!r) return;
    document.title = `${r.eventName} · DROPZONE`;
    const opens = new Date(r.openingAt).getTime();
    // Opened late? Don't jump away; show a button instead.
    if (serverNow() >= opens + 60_000) opened.current = true;
    const worker = new Worker(URL.createObjectURL(new Blob([workerSrc], { type: "text/javascript" })));
    let liveNotified = false;
    worker.onmessage = () => {
      const t = serverNow();
      const left = opens - t;
      setNow(t);
      for (const a of ALERTS) {
        if (left <= a.at && left > a.at - 5000 && !fired.current.has(a.at)) {
          fired.current.add(a.at);
          notify(r.eventName, `${r.eventName} ${a.text}`);
        }
      }
      if (left <= 0 && !liveNotified) {
        liveNotified = true;
        notify(
          `${r.eventName} is opening`,
          r.kind === "pending" ? "Paste the registration link now." : r.kind === "google_form" ? "Preparing your filled-in form." : "Opening the registration page.",
        );
        // Websites open straight away. Google Forms wait for the server to confirm the form is open and fill it.
        if (r.kind === "website" && autoRef.current) openTarget(r);
      }
    };
    worker.postMessage(100);
    return () => worker.terminate();
  }, [r]);

  // After opening time, poll for the server's result (Google Forms: the filled-in link).
  const live = r ? now >= new Date(r.openingAt).getTime() : false;
  useEffect(() => {
    if (!live || !r || r.kind !== "google_form") return;
    let stop = false;
    const poll = async () => {
      if (stop) return;
      try {
        const fresh = await getRegistration(id);
        setR((old) => (old && old.status === fresh.status && old.prefillUrl === fresh.prefillUrl ? old : fresh));
        if (fresh.status === "ACTION_REQUIRED") {
          const missing = missingRequired(fresh).length;
          if (missing) {
            // Ask straight away on this page instead of opening a form with gaps.
            notify(`${fresh.eventName}: ${missing} question${missing > 1 ? "s need" : " needs"} your answer`, "Answer here and DROPZONE opens the form filled in.");
          } else {
            notify(`${fresh.eventName}: press Submit`, fresh.statusMessage ?? "Your form is ready.");
            if (autoRef.current) openTarget(fresh);
          }
          return;
        }
        if (fresh.status === "FAILED" || fresh.status === "CANCELLED" || fresh.status === "SUBMITTED") return;
      } catch {
        /* keep trying */
      }
      setTimeout(poll, 1500);
    };
    void poll();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, id, r?.kind]);

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        <div><p className="text-mute">{error}</p><Link to="/app" className="btn-secondary mt-4">My registrations</Link></div>
      </div>
    );
  }
  if (!r) return <div className="grid min-h-screen place-items-center text-mute">Loading…</div>;

  const left = new Date(r.openingAt).getTime() - now;
  const ready = r.status === "ACTION_REQUIRED";
  const waitingForForm = live && r.kind === "google_form" && !ready && !["FAILED", "CANCELLED", "SUBMITTED"].includes(r.status);
  const target = r.prefillUrl ?? r.url;
  const needsLink = !r.url && ["SCHEDULED", "WAITING", "ACTION_REQUIRED"].includes(r.status);
  const askAnswers = ready && !skipped && missingRequired(r).length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="flex h-14 items-center px-5">
        <Link to={`/app/r/${r.id}`} className="flex items-center gap-2 text-sm text-mute hover:text-ink"><LogoMark size={22} /> Back to details</Link>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-16 text-center">
        <StatusBadge status={r.status} />
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{r.eventName}</h1>
        <p className="mt-1 text-sm text-mute">{r.platform} · opens {formatWhen(r.openingAt, r.timezone)}</p>

        <div className="mt-10 w-full">
          {needsLink && live ? (
            <div className="rounded-xl border-2 border-accent bg-accent-soft/40 p-5 text-left">
              <p className="mb-3 text-sm font-medium text-accent">It's opening time. Copy the link from WhatsApp, Instagram or email, then paste it here.</p>
              <LinkPaste id={r.id} onDone={onLinkAdded} big autoFocus />
            </div>
          ) : !live ? (
            <>
              <p className="text-sm font-medium text-accent">Registration opens in</p>
              <Countdown ms={left} big />
              {needsLink && (
                <div className="mt-8 rounded-xl border border-line p-5 text-left">
                  <p className="mb-3 text-sm text-mute">At opening time a paste box appears here. Got the link early? Add it now and DROPZONE handles the rest at opening time.</p>
                  <LinkPaste id={r.id} onDone={onLinkAdded} />
                </div>
              )}
            </>
          ) : waitingForForm ? (
            <p className="text-lg font-semibold" aria-live="polite">{r.statusMessage ?? "Opening time reached. Checking the form…"}</p>
          ) : askAnswers ? (
            <MissingAnswers r={r} onDone={(fresh) => { setR(fresh); goNow(fresh); }} onSkip={() => { setSkipped(true); goNow(r); }} />
          ) : ready ? (
            <p className="text-lg font-semibold text-ok" aria-live="polite">{r.statusMessage ?? "Registration is open."}</p>
          ) : (
            <p className="text-lg font-semibold">{r.statusMessage ?? "Registration time has passed."}</p>
          )}
        </div>

        {(live || ready) && !askAnswers && target && isSafeUrl(target) && (
          <a href={target} className="btn-primary mt-8 !px-6 !py-3 text-base">{r.prefillUrl ? "Open filled-in form" : "Open registration page"}</a>
        )}

        {!live && (
          <div className="mt-10 w-full space-y-3">
            <label className={`mx-auto w-fit cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 text-sm ${needsLink ? "hidden" : "flex"}`}>
              <input type="checkbox" className="h-4 w-4 accent-[#7C3AED]" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              {r.kind === "google_form" ? "Open the filled-in form automatically" : "Open the registration page automatically"}
            </label>
            {perm === "default" && (
              <button className="btn-secondary" onClick={() => Notification.requestPermission().then(setPerm)}>Turn on browser notifications</button>
            )}
          </div>
        )}

        <div className="mt-10 w-full rounded-xl border border-line bg-page p-5 text-left text-sm">
          <p className="font-medium">Before it opens</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-mute">
            <li>Keep this tab open and your computer awake.</li>
            {r.kind === "pending" && <li>Keep the WhatsApp group or Instagram page open on your phone or in another tab, ready to copy the link.</li>}
            {r.kind !== "website"
              ? <li>If the form needs a Google account, sign in to Google in this browser now.</li>
              : <li>Keep the details page open in your other tab to copy your answers.</li>}
            <li>DROPZONE opens the form; you press Submit. CAPTCHAs or OTPs are up to you.</li>
          </ul>
        </div>
        <p className="mt-6 text-[11px] text-zinc-400">
          {synced ? `Synced with DROPZONE server time (your clock is ${Math.abs(Math.round(clockOffset() / 100) / 10)}s ${clockOffset() >= 0 ? "behind" : "ahead"}).` : "Syncing clock…"}
        </p>
      </main>
    </div>
  );
}
