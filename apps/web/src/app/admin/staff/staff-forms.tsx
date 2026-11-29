"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createStaffAccount, resetStaffPassword, type TemporaryPasswordState } from "./actions";

function TemporaryPasswordResult({ state, verb }: { state: TemporaryPasswordState; verb: string }) {
  const [copied, setCopied] = useState(false);
  if (!state) return null;
  if (!state.ok) return <p className="staff-notice staff-notice-error" role="alert">{state.error}</p>;
  return <div className="staff-notice staff-temp-password" role="status">
    <p>{verb} <strong>{state.email}</strong>. They must choose their own password the first time they sign in.</p>
    {state.password && <>
      <p className="staff-temp-password-row">
        <span>Temporary password:</span>
        <code>{state.password}</code>
        <button type="button" className="staff-button staff-button-quiet" onClick={() => {
          navigator.clipboard?.writeText(state.password ?? "").then(() => setCopied(true), () => setCopied(false));
        }}>{copied ? "Copied" : "Copy"}</button>
      </p>
      <p className="staff-muted">Share it privately. It’s shown only this once.</p>
    </>}
  </div>;
}

export function CreateStaffForm({ children }: { children: ReactNode }) {
  const [state, action, pending] = useActionState(createStaffAccount, null);
  return <>
    <TemporaryPasswordResult state={state} verb="Created an account for" />
    <form className="staff-invite" action={action} key={state?.ok ? state.email : "form"}>
      <div className="staff-invite-grid">
        <label>Full name<input name="name" type="text" maxLength={120} autoComplete="off" placeholder="Optional" /></label>
        <label>Work email<input name="email" type="email" maxLength={254} autoComplete="off" placeholder="name@sholit.com" required /></label>
        <label>Temporary password<input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" placeholder="Leave empty to generate one" /></label>
      </div>
      <fieldset>
        <legend>Role</legend>
        {children}
      </fieldset>
      <button className="staff-button" type="submit" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
    </form>
  </>;
}

export function ResetPasswordForm({ id, email, label = "Reset" }: { id: string; email: string; label?: string }) {
  const [state, action, pending] = useActionState(resetStaffPassword, null);
  return <>
    <form action={action} className="staff-reset-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="email" value={email} />
      <label><span className="visually-hidden">Temporary password for {email}</span>
        <input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" placeholder="Leave empty to generate" />
      </label>
      <button className="staff-button" type="submit" disabled={pending}>{pending ? "Saving…" : label}</button>
    </form>
    <TemporaryPasswordResult state={state} verb="Set a new temporary password for" />
  </>;
}
