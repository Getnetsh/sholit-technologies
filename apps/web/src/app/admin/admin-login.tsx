"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "./session";

export default function AdminLogin({
  error,
  configured,
}: {
  error?: string;
  configured: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <main id="main" className="enterprise-login">
      <section className="enterprise-login-brand">
        <Link href="/" className="enterprise-login-logo">
          <span>S</span>
          <strong>Sholit Technologies</strong>
        </Link>

        <div className="enterprise-login-brand-content">
          <p>SHOLIT ADMINISTRATION</p>
          <h1>Engineering the digital future.</h1>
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

          {!configured ? (
            <p role="alert" className="enterprise-login-error">
              Administration sign-in is unavailable.
            </p>
          ) : (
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
                    : "Sign-in failed. Check your email and password."}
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

          <div className="enterprise-login-footer">
            Authorized personnel only
            <Link href="/">Return to website</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
