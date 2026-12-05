"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

const DEMO_USERS = [
  { label: "Sign in as Admin", username: "admin", password: "admin123" },
  { label: "Sign in as Nordwell", username: "nordwell", password: "nordwell123" },
  { label: "Sign in as Lumera", username: "lumera", password: "lumera123" },
  { label: "Sign in as Peak", username: "peak", password: "peak123" },
] as const;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function signIn(user: string, pass: string) {
    setPending(true);
    setError(null);
    setUsername(user);
    setPassword(pass);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        setPending(false);
        return;
      }
      const next = searchParams.get("next");
      const target =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : data.redirectTo;
      router.replace(target);
      router.refresh();
    } catch {
      setError("Could not reach the server");
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await signIn(username, password);
  }

  return (
    <div className="login-page">
      <div className="card login-card">
        <p className="muted" style={{ marginTop: 0 }}>
          Campaign Desk
        </p>
        <h1>Sign in</h1>
        <p className="muted">
          Demo app — pick a role below, or use the form.
        </p>

        <div className="demo-login-grid">
          {DEMO_USERS.map((demo) => (
            <button
              key={demo.username}
              type="button"
              className="btn btn-ghost demo-login-btn"
              disabled={pending}
              onClick={() => signIn(demo.username, demo.password)}
            >
              {pending ? "Signing in…" : demo.label}
            </button>
          ))}
        </div>

        <div className="login-divider">
          <span>or</span>
        </div>

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="login-page">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
