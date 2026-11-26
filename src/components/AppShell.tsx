import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../api";
import { STATUS, type Status } from "../registrations";
import Logo from "./Logo";

export default function AppShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const { user, logout } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) => `rounded-md px-2.5 py-1.5 ${isActive ? "bg-accent-soft text-accent" : "text-mute hover:text-ink"}`;
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className={`${wide ? "max-w-5xl" : "max-w-3xl"} mx-auto flex h-14 w-full items-center justify-between gap-3 px-5`}>
          <Logo to={user ? "/app" : "/"} />
          {user && (
            <nav className="flex items-center gap-1 text-sm">
              <NavLink to="/app" end className={nav}>My registrations</NavLink>
              <NavLink to="/app/details" className={nav}>My details</NavLink>
              <button onClick={logout} className="ml-1 rounded-md px-2.5 py-1.5 text-mute hover:text-ink">Log out</button>
            </nav>
          )}
        </div>
      </header>
      <main className={`${wide ? "max-w-5xl" : "max-w-3xl"} mx-auto w-full px-5 py-8`}>{children}</main>
    </div>
  );
}

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[status].cls}`}>{STATUS[status].label}</span>
);

export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="mb-4 inline-block text-sm text-mute hover:text-ink">← {children}</Link>
);
