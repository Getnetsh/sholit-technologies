"use client";

import { useState } from "react";
import Link from "next/link";
import BrandMark from "../brand-mark";
import { requestPasswordReset, signIn } from "./session";
import AdminTheme from "./admin-theme";

export default function AdminLogin({
  error,
  recovery,
  password,
}: {
  error?: string;
  recovery?: string;
  password?: string;
  configured?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <main id="main" className="enterprise-login">
      <AdminTheme className="enterprise-login-theme" />
      <section className="enterprise-login-brand">
        <Link
          href="/"
          className="enterprise-login-logo"
          aria-label="Sholit Technologies PLC home"
        >
          <BrandMark className="enterprise-login-logo-mark" />
          <span className="enterprise-login-wordmark">
            <strong>Sholit</strong>
            <small>Technologies PLC</small>
          </span>
        </Link>

        <div className="enterprise-login-brand-content">
          <p>SHOLIT ADMINISTRATION</p>
          <h1>Engineering the Digital Future.</h1>
          <p>
            One secure workspace to manage your business,
            customers, projects and digital operations.
          </p>
        </div>

        <div className="enterprise-login-security">
          Secure administration workspace
        </div>
      </section>

      <section className="enterprise-login-panel">
        <div className="enterprise-login-card">
          <div className="enterprise-login-symbol"
            aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24"
              fill="none" stroke="currentColor"
              strokeWidth="1.7">
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              <path d="M12 14v3" />
            </svg>
          </div>

          <h2>Welcome back</h2>

          <p className="enterprise-login-description">
            Sign in to your administration workspace.
          </p>

          {recovery === "sent" && (
            <p role="status">
              If that address belongs to a staff account,
              a password reset email will arrive shortly.
            </p>
          )}

          {password === "updated" && (
            <p role="status">
              Password updated. Sign in with your new password.
            </p>
          )}

          {(
            <form action={signIn} className="enterprise-login-form">
              <label htmlFor="admin-email">
                Email address
              </label>

              <input
                id="admin-email"
                name="email"
                type="email"
                placeholder="Enter your email"
                autoComplete="username"
                required
                maxLength={254}
              />

              <label htmlFor="admin-password">
                Password
              </label>

              <div className="enterprise-password-field">
                <input
                  id="admin-password"
                  name="password"
                  type={visible ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  maxLength={1024}
                />

                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible((value) => !value)}
                >
                  {visible ? "Hide" : "Show"}
                </button>
              </div>

              {error && (
                <p role="alert" className="enterprise-login-error">
                  {error === "unavailable"
                    ? "The sign-in service is temporarily unavailable."
                    : error === "locked"
                      ? "Too many sign-in attempts. Wait a few minutes before trying again, or contact a super admin if the problem persists."
                      : 'Sign-in failed. Check your work email and current password. For security, we can’t identify which credential was incorrect. Use the "Forgot your password?" option below if needed.'}
                </p>
              )}

              <button
                type="submit"
                className="enterprise-login-submit"
              >
                Sign in
              </button>
            </form>
          )}

          <details className="enterprise-login-recovery">
            <summary>Forgot your password?</summary>
            <p>
              Enter your work email and we’ll send you a link to choose a new
              password. If you don’t receive it, ask an administrator to set a
              temporary password for you.
            </p>
          {(
            <>
              <form
                action={requestPasswordReset}
                className="enterprise-login-form"
              >
                <label htmlFor="recovery-email">
                  Email address
                </label>

                <input
                  id="recovery-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />

                <button
                  type="submit"
                  className="enterprise-login-submit"
                >
                  Send reset link
                </button>
              </form>
            </>
          )}
          </details>

          <div className="enterprise-login-footer">
            Authorized personnel only
            <Link href="/">Return to website</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
