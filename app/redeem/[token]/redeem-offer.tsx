"use client";

import { dashboardPath } from "@/lib/paths";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DashboardApiError, dashboardRequest, jsonRequest } from "@/lib/client-api";

type Plan = { plan_id: string; name: string; price_minor: number; currency: string; billing_interval: string; tax_inclusive: boolean };
type Offer = { selected_plan_id?: string | null; customer_name: string; percentage: number; expires_at: string; plans: Plan[] };
function money(plan: Plan, percentage = 0) {
  const format = new Intl.NumberFormat("en-US", { style: "currency", currency: plan.currency });
  const minor = Math.round(plan.price_minor * (100 - percentage) / 100);
  return format.format(minor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}
export function RedeemOffer({ token, signedIn, cancelled }: { token: string; signedIn: boolean; cancelled: boolean }) {
  const router = useRouter();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [planId, setPlanId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [switchAccount, setSwitchAccount] = useState(false);
  const destination = "/redeem/" + token;
  const loginUrl = "/login?returnTo=" + encodeURIComponent(destination);
  useEffect(() => {
    const controller = new AbortController();
    void dashboardRequest<Offer>("/api/offers/" + encodeURIComponent(token), { cache: "no-store", signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) { setOffer(result); setPlanId(result.selected_plan_id || result.plans[0]?.plan_id || ""); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "This offer could not be loaded."); });
    return () => controller.abort();
  }, [token]);
  async function continuePayment() {
    setBusy(true); setError("");
    try {
      const result = await dashboardRequest<{ url: string; checkout_id: string; completed: boolean }>(
        "/api/offers/" + encodeURIComponent(token) + "/checkout", jsonRequest({ plan_id: planId }, { method: "POST" }));
      if (result.completed) { window.location.replace(dashboardPath("/")); return; }
      const url = new URL(result.url);
      if (url.protocol !== "https:" || !["checkout.dodopayments.com", "test.checkout.dodopayments.com"].includes(url.hostname) || url.username || url.password) throw new Error("The payment link could not be verified.");
      window.location.assign(url.toString());
    } catch (cause) {
      if (cause instanceof DashboardApiError && cause.status === 401) { router.push(loginUrl); router.refresh(); return; }
      if (cause instanceof DashboardApiError && cause.status === 403) setSwitchAccount(true);
      setError(cause instanceof Error ? cause.message : "Checkout could not be opened."); setBusy(false);
    }
  }
  async function changeAccount() {
    setBusy(true);
    try { await dashboardRequest("/api/auth/logout", { method: "POST" }); router.push(loginUrl); router.refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not sign out."); setBusy(false); }
  }
  return <main className="purchase-page"><Link className="purchase-brand" href="/">Gathos</Link><div className="purchase-content redeem-content">
    <p className="eyebrow">Your personal invitation</p><h1>{offer ? `Congratulations, ${offer.customer_name}!` : error ? "Offer unavailable" : "Loading your offer…"}</h1>
    {offer && <><p>You’ve received <strong>{offer.percentage}% off</strong>. Choose your plan to continue.</p>
      <p className="redeem-expiry">Redeem before {new Date(offer.expires_at).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short", timeZoneName: undefined })} (your local time).</p>
      <fieldset className="redeem-plans" disabled={busy || Boolean(offer.selected_plan_id)}><legend className="sr-only">Choose an eligible plan</legend>{offer.plans.map(plan => <label className={`redeem-plan ${planId === plan.plan_id ? "is-selected" : ""}`} key={plan.plan_id}>
        <input type="radio" name="plan" value={plan.plan_id} checked={planId === plan.plan_id} onChange={() => setPlanId(plan.plan_id)} />
        <span><strong>{plan.name}</strong><span><s>{money(plan)}</s> <strong>{money(plan, offer.percentage)}</strong></span><small>{plan.billing_interval === "none" ? "One-time purchase" : `Renews at ${money(plan)} / ${plan.billing_interval}. Cancel anytime.`} {plan.tax_inclusive ? "Tax included." : "Applicable taxes calculated at checkout."}</small></span>
      </label>)}</fieldset>
      {cancelled && <p role="status">Payment wasn’t completed. You can resume your checkout below.</p>}
      {signedIn ? <button className="button button-primary" type="button" disabled={busy || !planId} onClick={() => void continuePayment()}>{busy ? "Opening checkout…" : cancelled ? "Resume payment" : "Continue to payment"}</button> : <div className="redeem-auth"><Link className="button button-primary" prefetch={false} href={loginUrl}>Sign in to redeem</Link><Link className="button button-secondary" prefetch={false} href={loginUrl + "&signup=1"}>Create an account</Link></div>}
    </>}
    {error && <p className="inline-notice inline-notice--danger" role="alert">{error}</p>}
    {switchAccount && <button className="button button-secondary" disabled={busy} onClick={() => void changeAccount()}>Sign in with another account</button>}
    <Link className="purchase-secondary" href="/">Back to dashboard</Link>
  </div></main>;
}
