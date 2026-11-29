"use client";
import { useState } from "react";
import Link from "next/link";
import { dashboardRequest } from "@/lib/client-api";
export function UnsubscribeOffers({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function unsubscribe() {
    setBusy(true); setError("");
    try { await dashboardRequest(`/api/offers/${encodeURIComponent(token)}/unsubscribe`, { method: "POST" }); setDone(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your preference could not be saved."); }
    finally { setBusy(false); }
  }
  return <main className="purchase-page"><Link className="purchase-brand" href="/">Gathos</Link><div className="purchase-content">
    <p className="eyebrow">Email preferences</p><h1>{done ? "You’re unsubscribed" : "Unsubscribe from sales offers"}</h1>
    <p>{done ? "We’ll skip this email address in future Gathos sales campaigns. Account and billing emails continue as needed." : "Confirm below to stop receiving Gathos sales offer emails."}</p>
    {!done && <button type="button" className="button button-primary" disabled={busy} onClick={() => void unsubscribe()}>{busy ? "Saving…" : "Unsubscribe from sales offers"}</button>}
    {error && <p role="alert">{error}</p>}
  </div></main>;
}
