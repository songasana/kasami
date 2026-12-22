"use client";

import { useState, type FormEvent } from "react";

export function Inquiry({ slug, moveIn, moveOut }: {
  slug: string; moveIn: string; moveOut: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, slug, moveIn, moveOut }),
      });
      const { message } = await response.json();
      if (response.ok) setStatus(message);
      else setError(message);
    } catch {
      setError("Connection lost. Check your inbox before trying again.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="inquiry">
    <summary>Contact host</summary>
    {status ? <p role="status">
      {status} <a href="http://127.0.0.1:54324" target="_blank" rel="noopener noreferrer">
        Open local test inbox
      </a>
    </p> : <form onSubmit={submit}>
      <p>{moveIn ? moveIn + " to " + moveOut : "Flexible dates"}</p>
      <label>Your name<input name="name" autoComplete="name" maxLength={100} required /></label>
      <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      <label>Message (optional)<textarea name="message" maxLength={1500} rows={3} /></label>
      <small>After you verify, the host receives your email and inquiry. No booking or payment is made.</small>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Sending…" : "Email me a verification link"}</button>
    </form>}
  </details>;
}
