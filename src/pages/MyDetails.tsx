import { useEffect, useState, type FormEvent } from "react";
import AppShell from "../components/AppShell";
import { clearDetails, getDetails, saveDetails, type Details } from "../registrations";
import { ErrorBox } from "./Auth";

const empty: Details = { fullName: "", email: "", phone: "", extras: {} };

export default function MyDetails() {
  const [d, setD] = useState<Details>(empty);
  const [extras, setExtras] = useState<{ label: string; value: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDetails()
      .then((p) => {
        if (p) {
          setD(p);
          setExtras(Object.entries(p.extras).map(([label, value]) => ({ label, value })));
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoaded(true));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const map = Object.fromEntries(extras.filter((x) => x.label.trim() && x.value.trim()).map((x) => [x.label.trim(), x.value.trim()]));
      const p = await saveDetails({ ...d, extras: map });
      setD(p);
      setExtras(Object.entries(p.extras).map(([label, value]) => ({ label, value })));
      setMsg("Saved.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!confirm("Clear all your saved details? Registrations you already scheduled keep their own answers.")) return;
    try {
      await clearDetails();
      setD(empty);
      setExtras([]);
      setMsg("Cleared.");
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!loaded) return <AppShell><p className="text-mute">Loading…</p></AppShell>;

  return (
    <AppShell>
      <h1 className="text-2xl font-bold">My details</h1>
      <p className="mt-1 text-sm text-mute">Saved once, used to fill every registration. Stored encrypted. DROPZONE never asks for OTPs, UPI PINs or passwords.</p>

      <form onSubmit={save} className="card mt-6 space-y-4 p-6">
        <div>
          <label className="label" htmlFor="fullName">Full name</label>
          <input id="fullName" className="input" required maxLength={100} autoComplete="name" value={d.fullName} onChange={(e) => setD({ ...d, fullName: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" required autoComplete="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="phone">Mobile number</label>
            <input id="phone" className="input" type="tel" required autoComplete="tel" placeholder="+91 98765 43210" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} />
          </div>
        </div>

        <div className="border-t border-line pt-4">
          <p className="label">Other answers</p>
          <p className="hint !mt-0 mb-3">Things forms often ask, like City, College or Organization. DROPZONE uses them when a question matches.</p>
          <div className="space-y-2">
            {extras.map((x, i) => (
              <div key={i} className="flex gap-2">
                <input aria-label="Question" className="input" placeholder="e.g. City" maxLength={80} value={x.label} onChange={(e) => setExtras((xs) => xs.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                <input aria-label="Answer" className="input" placeholder="Answer" maxLength={500} value={x.value} onChange={(e) => setExtras((xs) => xs.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} />
                <button type="button" className="btn-secondary !px-3" aria-label="Remove" onClick={() => setExtras((xs) => xs.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-secondary mt-3" onClick={() => setExtras((xs) => [...xs, { label: "", value: "" }])}>+ Add an answer</button>
        </div>

        <ErrorBox msg={error} />
        {msg && <p role="status" className="text-sm text-ok">{msg}</p>}
        <div className="flex flex-wrap gap-2 pt-2">
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save details"}</button>
          <button type="button" className="ml-auto text-sm text-mute hover:text-danger" onClick={clear}>Clear details</button>
        </div>
      </form>
    </AppShell>
  );
}
