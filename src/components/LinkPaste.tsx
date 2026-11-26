import { useEffect, useRef, useState, type FormEvent } from "react";
import { addLink, type Registration } from "../registrations";

/**
 * "Paste the link" box for registrations whose link is released at opening time.
 * On success it calls onDone with the updated registration (for a Google Form, usually with the pre-filled link).
 */
export default function LinkPaste({ id, onDone, big, autoFocus }: { id: string; onDone: (r: Registration) => void; big?: boolean; autoFocus?: boolean }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const canReadClipboard = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  const send = async (value: string) => {
    const v = value.trim();
    if (!v) return;
    setError("");
    setBusy(true);
    try {
      onDone(await addLink(id, v));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(url);
  };

  // One click: read the copied link from the clipboard and go. The browser may ask for permission.
  const pasteAndGo = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return setError("Your clipboard is empty. Copy the link first.");
      setUrl(text);
      void send(text);
    } catch {
      setError("Couldn't read the clipboard. Paste the link into the box instead.");
      input.current?.focus();
    }
  };

  return (
    <form onSubmit={submit} className="w-full">
      <label htmlFor={`link-${id}`} className={big ? "mb-2 block text-base font-semibold" : "label"}>Paste the registration link</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input ref={input} id={`link-${id}`} type="url" required className={`input ${big ? "!py-3 text-base" : ""}`} placeholder="https://forms.gle/…"
          value={url} onChange={(e) => setUrl(e.target.value)}
          onPaste={(e) => { const t = e.clipboardData.getData("text"); if (t) { e.preventDefault(); setUrl(t); void send(t); } }} />
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? "Filling your form…" : "Go"}</button>
      </div>
      {canReadClipboard && !busy && (
        <button type="button" onClick={pasteAndGo} className="btn-secondary mt-2 w-full sm:w-auto">Paste from clipboard and go</button>
      )}
      <p className="hint">Pasting into the box starts straight away. For a Google Form, your answers are filled in and the form opens.</p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </form>
  );
}
