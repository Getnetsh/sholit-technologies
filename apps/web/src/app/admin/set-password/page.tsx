import type { Metadata } from "next";
import Link from "next/link";
import { setPasswordFromLink } from "../session";

export const metadata: Metadata = { title: "Choose a new password | Sholit Technologies", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  match: "The two passwords didn’t match. Try again.",
  short: "Use at least 12 characters. A short sentence is easy to remember and hard to guess.",
  expired: "This reset link is invalid, already used, or older than 60 minutes. Request a new one from the sign-in page.",
  unavailable: "We couldn’t update your password just now. Try again in a moment.",
};

export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token = "", error } = await searchParams;
  const usable = /^pr_[A-Za-z0-9_-]{20,200}$/.test(token);
  return <main id="main" className="enterprise-login">
    <section className="enterprise-login-panel" style={{ gridColumn: "1 / -1" }}>
      <div className="enterprise-login-card">
        <h2>Choose a new password</h2>
        {!usable ? <>
          <p role="alert">{ERRORS.expired}</p>
          <Link href="/admin">Back to sign in</Link>
        </> : <>
          <p className="enterprise-login-description">Pick a password of at least 12 characters that you don’t use anywhere else.</p>
          {error && <p role="alert">{ERRORS[error] ?? ERRORS.unavailable}</p>}
          <form action={setPasswordFromLink} className="enterprise-login-form">
            <input type="hidden" name="token" value={token} />
            <label htmlFor="new-password">New password</label>
            <input id="new-password" name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required />
            <label htmlFor="confirm-password">Repeat the new password</label>
            <input id="confirm-password" name="confirm" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required />
            <button type="submit" className="enterprise-login-submit">Save new password</button>
          </form>
          <p className="enterprise-login-description">Saving signs you out on every other device.</p>
        </>}
      </div>
    </section>
  </main>;
}
