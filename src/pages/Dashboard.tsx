import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatCountdown, useNow } from "../clock";
import AppShell, { StatusBadge } from "../components/AppShell";
import { EDITABLE, cancelRegistration, formatWhen, listRegistrations, type Registration } from "../registrations";
import { ErrorBox } from "./Auth";

const DONE = new Set(["SUBMITTED", "FAILED", "CANCELLED"]);

function Row({ r, now, onCancel }: { r: Registration; now: number; onCancel: () => void }) {
  const left = new Date(r.openingAt).getTime() - now;
  const upcoming = left > 0 && (r.status === "SCHEDULED" || r.status === "WAITING");
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={r.status} />
            <span className="text-xs text-mute">{r.platform}</span>
          </div>
          <h2 className="mt-2 truncate font-semibold">
            <Link to={`/app/r/${r.id}`} className="hover:text-accent">{r.eventName}</Link>
          </h2>
          <p className="mt-0.5 truncate text-sm text-mute">{r.url ?? "Link comes out at opening time"}</p>
          <p className="mt-1 text-sm">Opens {formatWhen(r.openingAt, r.timezone)}</p>
          {r.status === "ACTION_REQUIRED" && r.statusMessage && <p className="mt-2 text-sm text-warn">{r.statusMessage}</p>}
        </div>
        {upcoming && (
          <div className="text-right">
            <p className="font-mono text-xl font-bold tabular-nums">{formatCountdown(left)}</p>
            <p className="text-xs text-mute">until it opens</p>
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {upcoming && <Link to={`/go/${r.id}`} target="_blank" rel="noopener" className="btn-primary !py-2">Open launch page</Link>}
        {r.status === "ACTION_REQUIRED" && (
          <Link to={r.url ? `/app/r/${r.id}` : `/go/${r.id}`} className="btn-primary !py-2">{r.url ? "Finish registering" : "Paste the link now"}</Link>
        )}
        <Link to={`/app/r/${r.id}`} className="btn-secondary !py-2">View details</Link>
        {EDITABLE.includes(r.status) && <Link to={`/app/r/${r.id}/edit`} className="btn-secondary !py-2">Edit</Link>}
        {!DONE.has(r.status) && <button onClick={onCancel} className="ml-auto text-sm text-mute hover:text-danger">Cancel</button>}
      </div>
    </li>
  );
}

export default function Dashboard() {
  const now = useNow(1000);
  const [items, setItems] = useState<Registration[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    listRegistrations().then(setItems).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 15_000); // pick up status changes made by the scheduler
    return () => clearInterval(id);
  }, [load]);

  const onCancel = async (r: Registration) => {
    if (!confirm(`Cancel "${r.eventName}"? Reminders will stop and the form won't be opened.`)) return;
    try {
      await cancelRegistration(r.id);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const active = items?.filter((r) => !DONE.has(r.status)) ?? [];
  const done = items?.filter((r) => DONE.has(r.status)).reverse() ?? [];

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My registrations</h1>
        <Link to="/new" className="btn-primary">+ New registration</Link>
      </div>
      <ErrorBox msg={error} />

      {items === null ? (
        <p className="text-mute">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <h2 className="text-lg font-semibold">No registrations yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-mute">Paste a registration link, add your details and pick the opening time. It takes under two minutes.</p>
          <Link to="/new" className="btn-primary mt-6">Create your first registration</Link>
        </div>
      ) : (
        <>
          {active.length === 0 && <p className="text-sm text-mute">Nothing upcoming.</p>}
          <ul className="space-y-3">{active.map((r) => <Row key={r.id} r={r} now={now} onCancel={() => onCancel(r)} />)}</ul>
          {done.length > 0 && (
            <>
              <h2 className="mb-3 mt-10 text-sm font-semibold text-mute">Past</h2>
              <ul className="space-y-3">{done.map((r) => <Row key={r.id} r={r} now={now} onCancel={() => onCancel(r)} />)}</ul>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
