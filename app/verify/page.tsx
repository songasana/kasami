"use client";

import { useState } from "react";

export default function Verify() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function confirm() {
    setBusy(true);
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: window.location.hash.slice(1) }),
      });
      setMessage((await response.json()).message);
    } catch {
      setMessage("Connection lost. Reload to check your verification.");
    } finally {
      setBusy(false);
    }
  }

  return <main>
    <header><a href="/" className="wordmark">Kasami</a></header>
    <article className="verify">
      <h2>Confirm your inquiry</h2>
      {message ? <p role="status">{message}</p> : <>
        <p>Confirm only if you requested the inquiry shown in your email. The host will receive your contact details and message.</p>
        <button disabled={busy} onClick={confirm}>{busy ? "Confirming…" : "Verify and contact host"}</button>
      </>}
      <a href="/">Back to homes</a>
    </article>
  </main>;
}
