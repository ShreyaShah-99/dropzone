import { useState, type FormEvent } from "react";
import { Answer } from "../pages/Wizard";
import { missingRequired, submitAnswers, type Field, type Registration } from "../registrations";

/**
 * Shown the moment a form opens with required questions DROPZONE couldn't fill.
 * The user answers here; the pre-filled link is rebuilt and the form opens complete.
 */
export default function MissingAnswers({ r, onDone, onSkip }: { r: Registration; onDone: (r: Registration) => void; onSkip: () => void }) {
  const [fields, setFields] = useState<Field[]>(() => missingRequired(r).map((f) => ({ ...f })));
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const answers = fields.filter((f) => f.value.trim()).map((f) => ({ entryId: f.entryId!, value: f.value }));
    if (!answers.length) return setError("Answer at least one question, or open the form without them.");
    setBusy(true);
    try {
      onDone(await submitAnswers(r.id, answers, remember));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full rounded-xl border-2 border-warn/40 bg-warn-soft/40 p-5 text-left">
      <p className="font-semibold">The form is open. {fields.length === 1 ? "One question needs" : `${fields.length} questions need`} your answer</p>
      <p className="mt-1 text-sm text-mute">Answer {fields.length === 1 ? "it" : "them"} here and DROPZONE adds {fields.length === 1 ? "it" : "them"} to the form before opening it.</p>
      <div className="mt-4 space-y-4">
        {fields.map((f, i) => (
          <div key={f.entryId}>
            <label className="label" htmlFor={`q-${f.entryId}`}>{f.fieldName} <span className="text-danger">*</span></label>
            <Answer f={f} onChange={(v) => setFields((fs) => fs.map((x, j) => (j === i ? { ...x, value: v } : x)))} />
          </div>
        ))}
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-[#7C3AED]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Remember these answers in My details
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? "Adding…" : "Add answers and open form"}</button>
        <button type="button" className="btn-secondary" onClick={onSkip}>Open form without them</button>
      </div>
    </form>
  );
}
