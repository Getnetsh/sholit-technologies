"use client";

import { useEffect, useState } from "react";
import { updatePassword } from "../session";

export function ResetPasswordForm({ error, initialReady }: { error?: string; initialReady: boolean }) {
  const [status, setStatus] = useState("Checking the password reset link…");
  const [ready, setReady] = useState(initialReady);

  useEffect(() => {
    if (initialReady) return;
    let active = true;
    const accessToken = new URLSearchParams(window.location.hash.slice(1)).get("access_token");
    if (!accessToken) {
      const timer = window.setTimeout(() => {
        setStatus("This reset link is invalid or expired. Request a new one from the sign-in page.");
      }, 0);
      return () => window.clearTimeout(timer);
    }
    fetch("/admin/reset-password/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken }),
      credentials: "same-origin",
    }).then((response) => {
      if (!active) return;
      if (response.ok) {
        window.history.replaceState(null, "", window.location.pathname);
        setReady(true);
      } else {
        setStatus("This reset link is invalid or expired. Request a new one from the sign-in page.");
      }
    }).catch(() => {
      if (active) setStatus("The password service is unavailable. Please try again later.");
    });
    return () => { active = false; };
  }, [initialReady]);

  return <>
    {error === "invalid" && <p role="alert">Use matching passwords with at least 12 characters.</p>}
    {error === "expired" && <p role="alert">This reset link is invalid or expired. Request a new one.</p>}
    {error === "unavailable" && <p role="alert">The password service is unavailable. Please try again later.</p>}
    {ready ? <form className="inquiry-form" action={updatePassword}>
      <label>New password<input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required /></label>
      <label>Confirm new password<input name="confirmation" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required /></label>
      <button className="button" type="submit">Update password</button>
    </form> : !error && <p role="status">{status}</p>}
  </>;
}
