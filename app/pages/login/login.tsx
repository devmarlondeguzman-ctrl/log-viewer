"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { requestJson } from "../shared/api";
import type { User } from "../shared/types";

export default function LoginPage({
  initialError,
  onAuthenticated,
}: {
  initialError: string;
  onAuthenticated: (user: User) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await requestJson<{ user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onAuthenticated(result.user);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to sign in.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand">
          <Image
            className="auth-logo"
            src="/app-logo.png"
            alt="Application Log Viewer logo"
            width={76}
            height={76}
            priority
          />
          <span>Parañaque <i aria-hidden="true">|</i> Log Viewer</span>
        </div>
        <div className="auth-content">
          <h1>Sign in</h1>
          {error && (
            <div className="notice notice-error" role="alert">
              {error}
            </div>
          )}
          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button
              type="submit"
              className="button button-primary auth-submit"
              disabled={submitting}
            >
              <span>{submitting ? "Signing in…" : "Login"}</span>
              {!submitting && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="auth-submit-icon"
                >
                  <path
                    d="M4 12 12 4M5 4h7v7"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
