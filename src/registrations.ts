import { api } from "./api";

export type Status = "DRAFT" | "SCHEDULED" | "WAITING" | "OPEN" | "PROCESSING" | "ACTION_REQUIRED" | "SUBMITTED" | "FAILED" | "CANCELLED";

export type FieldType = "text" | "paragraph" | "choice" | "dropdown" | "checkbox" | "date" | "time" | "unsupported";

export type Field = {
  fieldName: string;
  fieldType: FieldType;
  entryId: string | null;
  required: boolean;
  options: string[];
  value: string;
};

export type Registration = {
  id: string;
  url: string | null; // null until pasted, for links released at opening time
  platform: string;
  kind: "google_form" | "website" | "pending";
  eventName: string;
  openingAt: string;
  opensLocal: string;
  timezone: string;
  status: Status;
  statusMessage: string | null;
  prefillUrl: string | null;
  createdAt: string;
  reminders?: number[];
  fields?: Field[];
  logs?: { status: string; message: string; at: string }[];
};

export type Inspect = {
  kind: "google_form" | "website" | "pending";
  platform: string;
  support: "prefill" | "prefill_later" | "manual";
  formState?: "open" | "closed" | "login_required" | "unreadable";
  title?: string;
  message: string;
  questions: (Omit<Field, "value" | "fieldName" | "fieldType"> & { title: string; type: FieldType; suggested: string | null })[];
};

export type RegistrationInput = {
  url: string | null;
  linkLater: boolean;
  eventName: string;
  opensLocal: string;
  timezone: string;
  reminders: number[];
  fields: Field[];
};

export type Details = { fullName: string; email: string; phone: string; extras: Record<string, string> };

export const inspectUrl = (url: string) => api<Inspect>("/registrations/inspect", { url });
export const listRegistrations = () => api<{ registrations: Registration[] }>("/registrations").then((r) => r.registrations);
export const getRegistration = (id: string) => api<{ registration: Registration }>(`/registrations/${id}`).then((r) => r.registration);
export const createRegistration = (d: RegistrationInput) => api<{ registration: Registration }>("/registrations", d).then((r) => r.registration);
export const updateRegistration = (id: string, d: RegistrationInput) => api<{ registration: Registration }>(`/registrations/${id}`, d, "PUT").then((r) => r.registration);
export const cancelRegistration = (id: string) => api(`/registrations/${id}/cancel`, {});
export const markSubmitted = (id: string) => api(`/registrations/${id}/submitted`, {});
export const submitAnswers = (id: string, answers: { entryId: string; value: string }[], remember: boolean) =>
  api<{ registration: Registration }>(`/registrations/${id}/answers`, { answers, remember }).then((r) => r.registration);
/** Required questions the form asks that DROPZONE couldn't answer from saved details. */
export const missingRequired = (r: Registration) =>
  (r.fields ?? []).filter((f) => f.required && !f.value.trim() && f.entryId && f.fieldType !== "unsupported");
export const addLink = (id: string, url: string) => api<{ registration: Registration }>(`/registrations/${id}/link`, { url }).then((r) => r.registration);
export const deleteRegistration = (id: string) => api(`/registrations/${id}`, undefined, "DELETE");

export const getDetails = () => api<{ profile: Details | null }>("/me/profile").then((r) => r.profile);
export const saveDetails = (d: Details) => api<{ profile: Details }>("/me/profile", d, "PUT").then((r) => r.profile);
export const clearDetails = () => api("/me/profile", undefined, "DELETE");

export const STATUS: Record<Status, { label: string; cls: string }> = {
  DRAFT: { label: "Draft", cls: "bg-zinc-100 text-zinc-600" },
  SCHEDULED: { label: "Scheduled", cls: "bg-accent-soft text-accent" },
  WAITING: { label: "Waiting for opening", cls: "bg-accent-soft text-accent" },
  OPEN: { label: "Registration open", cls: "bg-ok-soft text-ok" },
  PROCESSING: { label: "Processing", cls: "bg-accent-soft text-accent" },
  ACTION_REQUIRED: { label: "Your action needed", cls: "bg-warn-soft text-warn" },
  SUBMITTED: { label: "Submitted", cls: "bg-ok-soft text-ok" },
  FAILED: { label: "Failed", cls: "bg-danger-soft text-danger" },
  CANCELLED: { label: "Cancelled", cls: "bg-zinc-100 text-zinc-500" },
};

export const EDITABLE: Status[] = ["DRAFT", "SCHEDULED", "WAITING", "FAILED", "CANCELLED"];

export const REMINDERS = [
  { min: 1440, label: "1 day before" },
  { min: 60, label: "1 hour before" },
  { min: 10, label: "10 min before" },
  { min: 1, label: "1 min before" },
];

export const TIMEZONES = [
  ["Asia/Kolkata", "India (IST)"],
  ["Asia/Dubai", "Dubai"],
  ["Asia/Singapore", "Singapore"],
  ["Europe/London", "London"],
  ["Europe/Berlin", "Central Europe"],
  ["America/New_York", "New York"],
  ["America/Los_Angeles", "Los Angeles"],
  ["Australia/Sydney", "Sydney"],
  ["UTC", "UTC"],
] as const;

export const isSafeUrl = (u: string) => {
  try {
    return /^https?:$/.test(new URL(u).protocol);
  } catch {
    return false;
  }
};

export const formatWhen = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone, timeZoneName: "short" });

/** Same conversion as the server: wall time "YYYY-MM-DDTHH:mm:ss" in `tz` → UTC ms. Used for the countdown preview. */
export function zonedToUtcMs(local: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi, s = "0"] = m.slice(1);
  const wall = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  const offset = (ms: number) => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms));
    const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(ms / 1000) * 1000;
  };
  try {
    let t = wall - offset(wall);
    t = wall - offset(t);
    return t;
  } catch {
    return null;
  }
}

/** Simple client-side match for the three default details, used when the server had no saved details to suggest. */
export function suggestFromDetails(question: string, d: { fullName: string; email: string; phone: string }) {
  const l = question.toLowerCase();
  if (/e-?mail/.test(l)) return d.email;
  if (/phone|mobile|whatsapp|contact (no|number)/.test(l)) return d.phone;
  if (/\bname\b/.test(l) && !/(college|company|org|team|father|mother|parent|event|school|institute|university|first|last|middle|nick)/.test(l)) return d.fullName;
  return "";
}
