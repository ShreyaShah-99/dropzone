import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ApiError } from "../api";
import { split, useNow } from "../clock";
import AppShell, { BackLink } from "../components/AppShell";
import {
    REMINDERS, TIMEZONES, createRegistration, getDetails, getRegistration, inspectUrl, saveDetails, suggestFromDetails, updateRegistration,
    zonedToUtcMs, type Details, type Field, type Inspect,
} from "../registrations";
import { ErrorBox } from "./Auth";

type Extra = { label: string; value: string };
const DEFAULT_LABELS = ["Full name", "Email", "Mobile number"];
const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const pad = (n: number) => String(n).padStart(2, "0");

function Steps({ step }: { step: number }) {
  const names = ["Link", "Your details", "Schedule"];
  return (
    <ol className="mb-8 flex items-center gap-2 text-sm" aria-label="Progress">
      {names.map((n, i) => (
        <li key={n} className="flex items-center gap-2" aria-current={step === i + 1 ? "step" : undefined}>
          <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${step > i + 1 ? "bg-accent text-white" : step === i + 1 ? "bg-accent-soft text-accent ring-1 ring-accent" : "bg-zinc-100 text-mute"}`}>
            {step > i + 1 ? "✓" : i + 1}
          </span>
          <span className={step === i + 1 ? "font-medium" : "hidden text-mute sm:inline"}>{n}</span>
          {i < 2 && <span className="mx-1 h-px w-6 bg-line sm:w-10" />}
        </li>
      ))}
    </ol>
  );
}

const Card = ({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) => (
  <section className="card p-6">
    <h2 className="text-lg font-semibold">{title}</h2>
    {sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
    <div className="mt-5 space-y-4">{children}</div>
  </section>
);

/** An input that suits the form question's type. */
export function Answer({ f, onChange }: { f: Field; onChange: (v: string) => void }) {
  const id = `q-${f.entryId ?? f.fieldName}`;
  if (f.fieldType === "choice" || f.fieldType === "dropdown") {
    return (
      <select id={id} className="input" value={f.value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Leave blank</option>
        {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (f.fieldType === "checkbox") {
    const picked = new Set(f.value.split("\n").filter(Boolean));
    return (
      <div className="space-y-2" id={id}>
        {f.options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#7C3AED]" checked={picked.has(o)}
              onChange={(e) => { e.target.checked ? picked.add(o) : picked.delete(o); onChange([...picked].join("\n")); }} />
            {o}
          </label>
        ))}
      </div>
    );
  }
  if (f.fieldType === "paragraph") return <textarea id={id} className="input min-h-[80px]" maxLength={2000} value={f.value} onChange={(e) => onChange(e.target.value)} />;
  const type = f.fieldType === "date" ? "date" : f.fieldType === "time" ? "time" : "text";
  return <input id={id} className="input" type={type} maxLength={2000} value={f.value} onChange={(e) => onChange(e.target.value)} />;
}

export default function Wizard() {
  const { id } = useParams();
  const editing = Boolean(id);
  const [params] = useSearchParams();
  const nav = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Step 1
  const [url, setUrl] = useState(params.get("url") ?? "");
  const [checkedUrl, setCheckedUrl] = useState("");
  const [info, setInfo] = useState<Inspect | null>(null);
  const [eventName, setEventName] = useState("");
  const [linkLater, setLinkLater] = useState(false);
  // Step 2
  const [details, setDetails] = useState<Details>({ fullName: "", email: "", phone: "", extras: {} });
  const [saveToProfile, setSaveToProfile] = useState(true);
  // When My details already exist, step 2 shows them as a summary instead of an empty-looking form.
  const [hasSaved, setHasSaved] = useState(false);
  const [editDetails, setEditDetails] = useState(false);
  const [questions, setQuestions] = useState<Field[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  // Step 3
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [timezone, setTimezone] = useState(localTz || "Asia/Kolkata");
  const [reminders, setReminders] = useState<number[]>([60, 10]);
  const top = useRef<HTMLDivElement>(null);

  const now = useNow(1000);

  useEffect(() => {
    getDetails()
      .then((p) => {
        if (!p) return;
        setDetails(p);
        setHasSaved(Boolean(p.fullName && p.email && p.phone));
        // New registration: start "Other answers" from the saved ones (edit mode keeps the registration's own).
        if (!editing) setExtras((cur) => (cur.length ? cur : Object.entries(p.extras).map(([label, value]) => ({ label, value }))));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Edit mode: load the saved registration.
  useEffect(() => {
    if (!id) return;
    getRegistration(id)
      .then((r) => {
        setUrl(r.url ?? "");
        setCheckedUrl(r.url ?? "");
        setLinkLater(!r.url);
        setEventName(r.eventName);
        setDate(r.opensLocal.slice(0, 10));
        setTime(r.opensLocal.slice(11, 19));
        setTimezone(r.timezone);
        setReminders(r.reminders ?? []);
        const fields = r.fields ?? [];
        const isForm = fields.some((f) => f.entryId);
        setInfo({
          kind: r.kind,
          platform: r.platform,
          support: isForm ? "prefill" : r.kind === "google_form" ? "prefill_later" : "manual",
          message: "",
          questions: [],
        });
        if (isForm) setQuestions(fields);
        else setExtras(fields.filter((f) => !DEFAULT_LABELS.includes(f.fieldName)).map((f) => ({ label: f.fieldName, value: f.value })));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const go = (n: number) => {
    setError("");
    setStep(n);
    top.current?.scrollIntoView({ behavior: "smooth" });
  };

  // ---- Step 1: check the link
  async function checkLink(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (linkLater) {
      setQuestions([]);
      return go(2);
    }
    if (checkedUrl === url.trim() && info) return go(2);
    setBusy(true);
    try {
      const r = await inspectUrl(url.trim());
      setInfo(r);
      setCheckedUrl(url.trim());
      if (r.title && !eventName) setEventName(r.title);
      if (r.support === "prefill") {
        setQuestions(r.questions.map((q) => ({
          fieldName: q.title, fieldType: q.type, entryId: q.entryId, required: q.required, options: q.options,
          value: q.suggested ?? (q.type === "text" ? suggestFromDetails(q.title, details) : ""),
        })));
      } else {
        setQuestions([]);
      }
    } catch (err) {
      setInfo(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // ---- Step 2
  const setDetail = (k: "fullName" | "email" | "phone", v: string) => {
    const old = details[k];
    setDetails((d) => ({ ...d, [k]: v }));
    // Keep matching form answers in sync if the user hasn't changed them by hand.
    setQuestions((qs) => qs.map((q) => (q.fieldType === "text" && q.value === old && suggestFromDetails(q.fieldName, { ...details, [k]: old }) === old ? { ...q, value: v } : q)));
  };

  async function toSchedule(e: FormEvent) {
    e.preventDefault();
    const missingRequired = questions.filter((q) => q.required && q.fieldType !== "unsupported" && !q.value.trim());
    if (missingRequired.length) {
      // Not an error: the user can answer these on the form. Just make sure they know.
      if (!confirm(`${missingRequired.length} required question${missingRequired.length > 1 ? "s are" : " is"} still empty. You'll need to answer ${missingRequired.length > 1 ? "them" : "it"} on the form before submitting. Continue?`)) return;
    }
    if (saveToProfile) {
      try {
        const extrasMap = Object.fromEntries(extras.filter((x) => x.label.trim() && x.value.trim()).map((x) => [x.label.trim(), x.value.trim()]));
        setDetails(await saveDetails({ ...details, extras: { ...details.extras, ...extrasMap } }));
      } catch (err) {
        return setError((err as Error).message);
      }
    }
    go(3);
  }

  // ---- Step 3
  const opensLocal = date && time ? `${date}T${time.length === 5 ? time + ":00" : time}` : "";
  const openingMs = opensLocal ? zonedToUtcMs(opensLocal, timezone) : null;
  const left = openingMs ? openingMs - now : null;

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!opensLocal) return setError("Pick the date and time registration opens");
    if (left !== null && left <= 0) return setError("That time has already passed. Pick a time in the future.");
    const fields: Field[] = questions.length
      ? questions
      : [
          { fieldName: "Full name", fieldType: "text", entryId: null, required: false, options: [], value: details.fullName },
          { fieldName: "Email", fieldType: "text", entryId: null, required: false, options: [], value: details.email },
          { fieldName: "Mobile number", fieldType: "text", entryId: null, required: false, options: [], value: details.phone },
          ...extras.filter((x) => x.label.trim()).map((x) => ({ fieldName: x.label.trim(), fieldType: "text" as const, entryId: null, required: false, options: [], value: x.value })),
        ];
    const input = { url: linkLater ? null : checkedUrl, linkLater, eventName, opensLocal, timezone, reminders, fields };
    setBusy(true);
    try {
      const r = id ? await updateRegistration(id, input) : await createRegistration(input);
      nav(`/app/r/${r.id}`, { state: { justSaved: true } });
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof ApiError && err.field === "url") go(1);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <AppShell><p className="text-mute">Loading…</p></AppShell>;

  const tzList = TIMEZONES.some(([z]) => z === timezone) ? TIMEZONES : [[timezone, timezone] as const, ...TIMEZONES];
  const supportTone = info?.support === "prefill" ? "border-ok/30 bg-ok-soft text-ok" : info?.support === "prefill_later" ? "border-accent/20 bg-accent-soft text-accent" : "border-line bg-zinc-50 text-ink";

  return (
    <AppShell>
      <div ref={top} />
      <BackLink to="/app">My registrations</BackLink>
      <h1 className="mb-6 text-2xl font-bold">{editing ? "Edit registration" : "New registration"}</h1>
      <Steps step={step} />

      {step === 1 && (
        <form onSubmit={checkLink} className="space-y-6">
          <Card title="Paste your link" sub="The page where people register: a Google Form, an event page or any website.">
            {!linkLater && (
              <div>
                <label className="label" htmlFor="url">Registration URL</label>
                <input id="url" className="input" type="url" required autoFocus placeholder="https://forms.gle/… or https://…"
                  value={url} onChange={(e) => { setUrl(e.target.value); if (e.target.value.trim() !== checkedUrl) setInfo(null); }} />
              </div>
            )}
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#7C3AED]" checked={linkLater}
                onChange={(e) => { setLinkLater(e.target.checked); setError(""); }} />
              <span>
                <span className="font-medium">I don't have the link yet. It comes out at opening time.</span>
                <span className="mt-0.5 block text-mute">For example, posted on WhatsApp or Instagram at 10:00 for early birds. You'll paste it on the launch page, and DROPZONE fills in your details straight away.</span>
              </span>
            </label>
            {linkLater && (
              <div>
                <label className="label" htmlFor="eventName">Event name</label>
                <input id="eventName" className="input" required autoFocus maxLength={120} placeholder="e.g. Hackathon early-bird registration" value={eventName} onChange={(e) => setEventName(e.target.value)} />
              </div>
            )}
            {!linkLater && info && checkedUrl === url.trim() && (
              <div className={`rounded-lg border px-4 py-3 text-sm ${supportTone}`}>
                <p className="font-semibold">{info.platform}</p>
                {info.message && <p className="mt-0.5 opacity-90">{info.message}</p>}
                {info.support === "prefill" && <p className="mt-1 text-xs opacity-80">Found {info.questions.length} question{info.questions.length === 1 ? "" : "s"}.</p>}
              </div>
            )}
            {!linkLater && info && checkedUrl === url.trim() && (
              <div>
                <label className="label" htmlFor="eventName">Event name</label>
                <input id="eventName" className="input" required maxLength={120} placeholder="e.g. AWS Community Day registration" value={eventName} onChange={(e) => setEventName(e.target.value)} />
              </div>
            )}
          </Card>
          <ErrorBox msg={error} />
          <div className="flex justify-end">
            <button className="btn-primary" disabled={busy}>{busy ? "Checking link…" : linkLater || (info && checkedUrl === url.trim()) ? "Next: your details" : "Check link"}</button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={toSchedule} className="space-y-6">
          {hasSaved && !editDetails ? (
            <Card title="Your details" sub="Filled in from My details.">
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg bg-accent-soft/50 px-4 py-3">
                <dl className="grid grid-cols-[110px_1fr] gap-y-1 text-sm">
                  <dt className="text-mute">Full name</dt><dd className="font-medium">{details.fullName}</dd>
                  <dt className="text-mute">Email</dt><dd className="break-all">{details.email}</dd>
                  <dt className="text-mute">Mobile</dt><dd>{details.phone}</dd>
                </dl>
                <button type="button" className="btn-secondary !py-1.5" onClick={() => setEditDetails(true)}>Change</button>
              </div>
            </Card>
          ) : (
          <Card title="Your details" sub={hasSaved ? "Changes here are used for this registration." : "Used to fill the form. Stored encrypted."}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="fullName">Full name</label>
                <input id="fullName" className="input" required maxLength={100} autoComplete="name" value={details.fullName} onChange={(e) => setDetail("fullName", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" className="input" type="email" required autoComplete="email" value={details.email} onChange={(e) => setDetail("email", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="phone">Mobile number</label>
                <input id="phone" className="input" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" value={details.phone} onChange={(e) => setDetail("phone", e.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#7C3AED]" checked={saveToProfile} onChange={(e) => setSaveToProfile(e.target.checked)} />
              {hasSaved ? "Also update My details" : "Save to My details for next time"}
            </label>
          </Card>
          )}

          {questions.length > 0 ? (
            <Card title="Form questions" sub="Check each answer. Empty answers stay empty; DROPZONE never guesses. You can still change anything on the form before submitting.">
              {questions.map((q, i) => (
                <div key={q.entryId ?? i}>
                  <label className="label" htmlFor={`q-${q.entryId ?? q.fieldName}`}>
                    {q.fieldName} {q.required && <span className="text-danger" aria-label="required">*</span>}
                  </label>
                  {q.fieldType === "unsupported" ? (
                    <p className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-mute">This type of question (e.g. a grid or file upload) can't be pre-filled. Answer it on the form.</p>
                  ) : (
                    <Answer f={q} onChange={(v) => setQuestions((qs) => qs.map((x, j) => (j === i ? { ...x, value: v } : x)))} />
                  )}
                </div>
              ))}
            </Card>
          ) : (
            <Card title="Other answers (optional)"
              sub={linkLater
                ? "Add answers the form will probably ask, like City, College or T-shirt size. When you paste the link, DROPZONE matches them to the form's questions."
                : info?.kind === "google_form"
                ? "Add answers the form may ask for, like City or College. At opening time DROPZONE matches them to the form's questions."
                : "Add anything else the page will ask for, like City or Ticket category. They'll be shown beside the page, ready to copy."}>
              {extras.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <input aria-label="Question" className="input" placeholder="Question, e.g. City" maxLength={80} value={x.label} onChange={(e) => setExtras((xs) => xs.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                  <input aria-label="Answer" className="input" placeholder="Answer" maxLength={500} value={x.value} onChange={(e) => setExtras((xs) => xs.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} />
                  <button type="button" className="btn-secondary !px-3" aria-label="Remove" onClick={() => setExtras((xs) => xs.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
              <button type="button" className="btn-secondary" onClick={() => setExtras((xs) => [...xs, { label: "", value: "" }])}>+ Add an answer</button>
            </Card>
          )}

          <ErrorBox msg={error} />
          <div className="flex justify-between">
            <button type="button" className="btn-secondary" onClick={() => go(1)}>Back</button>
            <button className="btn-primary">Next: schedule</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={save} className="space-y-6">
          <Card title="When does registration open?" sub="Use the time the organiser announced, in their time zone.">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="date">Date</label>
                <input id="date" className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="time">Time</label>
                <input id="time" className="input" type="time" step={1} required value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="tz">Time zone</label>
                <select id="tz" className="input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {tzList.map(([z, l]) => <option key={z} value={z}>{l}</option>)}
                </select>
              </div>
            </div>
            {left !== null && (
              <div className={`rounded-lg px-4 py-4 text-center ${left > 0 ? "bg-accent-soft" : "bg-danger-soft"}`} aria-live="polite">
                {left > 0 ? (
                  <>
                    <p className="text-xs font-medium text-accent">Registration opens in</p>
                    <Countdown ms={left} />
                  </>
                ) : (
                  <p className="text-sm text-danger">That time has already passed.</p>
                )}
              </div>
            )}
            <fieldset>
              <legend className="label">Email reminders</legend>
              <div className="flex flex-wrap gap-2">
                {REMINDERS.map((o) => {
                  const on = reminders.includes(o.min);
                  return (
                    <button type="button" key={o.min} aria-pressed={on} onClick={() => setReminders((r) => (on ? r.filter((x) => x !== o.min) : [...r, o.min]))}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-accent bg-accent-soft text-accent" : "border-line text-mute hover:text-ink"}`}>
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </Card>

          <Card title="Preview">
            <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
              <dt className="text-mute">Event</dt><dd className="font-medium">{eventName}</dd>
              <dt className="text-mute">Link</dt><dd className="truncate">{linkLater ? "You'll paste it at opening time" : checkedUrl}</dd>
              <dt className="text-mute">Name</dt><dd>{details.fullName}</dd>
              <dt className="text-mute">Email</dt><dd>{details.email}</dd>
              <dt className="text-mute">Mobile</dt><dd>{details.phone}</dd>
              {questions.length > 0 && <><dt className="text-mute">Answers</dt><dd>{questions.filter((q) => q.value).length} of {questions.length} filled</dd></>}
            </dl>
            <p className="text-xs text-mute">
              {linkLater
                ? "At opening time, keep the launch page open and paste the link the moment you get it. For a Google Form, DROPZONE fills in your answers and opens it; you press Submit."
                : info?.kind === "google_form"
                ? "At opening time DROPZONE opens the form with your answers filled in. You press Submit."
                : "At opening time DROPZONE opens the page with your details beside it. You fill it in and submit."}
            </p>
          </Card>

          <ErrorBox msg={error} />
          <div className="flex justify-between">
            <button type="button" className="btn-secondary" onClick={() => go(2)}>Back</button>
            <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Schedule registration"}</button>
          </div>
        </form>
      )}

      {!editing && step === 1 && <p className="mt-8 text-center text-sm text-mute">Already saved your details? <Link to="/app/details" className="btn-link">My details</Link></p>}
    </AppShell>
  );
}

export function Countdown({ ms, big }: { ms: number; big?: boolean }) {
  const { d, h, m, s } = split(ms);
  const parts: [number, string][] = [[d, "Days"], [h, "Hours"], [m, "Minutes"], [s, "Seconds"]];
  return (
    <div className="mt-2 flex justify-center gap-2 sm:gap-4" role="timer">
      {parts.map(([v, l], i) => (
        <div key={l} className="flex items-start gap-2 sm:gap-4">
          <div className="text-center">
            <p className={`font-mono font-bold tabular-nums ${big ? "text-4xl sm:text-6xl" : "text-3xl"}`}>{pad(v)}</p>
            <p className="text-[11px] text-mute">{l}</p>
          </div>
          {i < 3 && <span className={`font-mono font-bold text-zinc-300 ${big ? "text-4xl sm:text-6xl" : "text-3xl"}`}>:</span>}
        </div>
      ))}
    </div>
  );
}
