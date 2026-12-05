"use client";

import { dashboardPath } from "@/lib/paths";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardApiError, dashboardRequest, jsonRequest } from "@/lib/client-api";
import {
  clearDesktopTransaction, DESKTOP_CALLBACK, DESKTOP_LOGIN_RETURN_TO, restoreDesktopTransaction,
  storeDesktopTransaction, validateDesktopRedirect, type DesktopRequest, type DesktopTransaction,
} from "@/lib/desktop-login";

type Phase = "restoring" | "checking" | "signed-out" | "ready" | "authorizing" | "opening" | "expired" | "invalid" | "error";
type UserResponse = { user?: { email?: string; name?: string } | null };
type AuthorizeResponse = { ok?: boolean; redirect_url?: string };

export function DesktopLoginFlow({ initialRequest, resume, validStart }: { initialRequest: DesktopRequest | null; resume: boolean; validStart: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(validStart || resume ? "restoring" : "invalid");
  const [transaction, setTransaction] = useState<DesktopTransaction | null>(null);
  const [user, setUser] = useState<UserResponse["user"]>(null);
  const [desktopUrl, setDesktopUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!resume) {
      if (!validStart || !initialRequest) return;
      storeDesktopTransaction(window.sessionStorage, initialRequest);
    }
    void Promise.resolve().then(async () => {
    if (!active) return;
    const restored = restoreDesktopTransaction(window.sessionStorage);
    if (restored.status === "expired") { setPhase("expired"); return; }
    if (restored.status !== "ready") { setPhase("invalid"); return; }
    setTransaction(restored.transaction);
    setPhase("checking");
    try {
      const result = await dashboardRequest<UserResponse>("/api/auth/me", { cache: "no-store" });
      if (!active) return;
      if (!result.user?.email) { setPhase("signed-out"); router.replace(DESKTOP_LOGIN_RETURN_TO); return; }
      setUser(result.user);
      setPhase("ready");
    } catch (cause: unknown) {
      if (!active) return;
      if (cause instanceof DashboardApiError && (cause.status === 401 || cause.status === 403)) {
        setPhase("signed-out"); router.replace(DESKTOP_LOGIN_RETURN_TO); return;
      }
      setError("We couldn’t check your dashboard session. Check your connection and try again.");
      setPhase("error");
    }
    });
    return () => { active = false; };
  }, [initialRequest, resume, validStart, router]);

  async function authorize() {
    if (!transaction || phase === "authorizing") return;
    setError(""); setPhase("authorizing");
    try {
      const response = await dashboardRequest<AuthorizeResponse>("/api/auth/desktop-authorize", jsonRequest({
        callback_url: DESKTOP_CALLBACK, state: transaction.state, source: transaction.source,
      }, { method: "POST" }));
      if (!response.ok || !validateDesktopRedirect(response.redirect_url, transaction.state)) {
        setError("Gathos could not verify the desktop authorization response. Return to the Gathos app and start again.");
        clearDesktopTransaction(window.sessionStorage); setPhase("error"); return;
      }
      setDesktopUrl(response.redirect_url);
      clearDesktopTransaction(window.sessionStorage);
      setPhase("opening");
      window.location.assign(response.redirect_url);
    } catch (cause) {
      setError(cause instanceof DashboardApiError && (cause.status === 401 || cause.status === 403)
        ? "Your dashboard session expired. Sign in again to continue to Gathos Desktop."
        : "Desktop authorization failed. Check your connection and try again.");
      setPhase("error");
    }
  }

  function cancel() {
    clearDesktopTransaction(window.sessionStorage);
    router.replace("/");
  }

  const busy = ["restoring", "checking", "authorizing"].includes(phase);
  const message = phase === "restoring" ? "Restoring desktop request…"
    : phase === "checking" ? "Checking your dashboard session…"
    : phase === "signed-out" ? "Sign in to continue to Gathos Desktop."
    : phase === "ready" ? "Review and continue to Gathos Desktop."
    : phase === "authorizing" ? "Authorizing Gathos Desktop…"
    : phase === "opening" ? "Gathos Desktop should now be opening."
    : phase === "expired" ? "This desktop sign-in request expired. Return to the Gathos app and start again."
    : phase === "invalid" ? "This desktop sign-in request is invalid. Return to the Gathos app and start again."
    : error || "Desktop authorization could not be completed.";

  return <main className="desktop-login-page">
    <section className="desktop-login-card" aria-labelledby="desktop-login-title">
      <span aria-hidden="true" className="brand-mark brand-mark--large">G</span>
      <p className="eyebrow">Gathos Desktop</p>
      <h1 id="desktop-login-title">Continue to your desktop app</h1>
      <p className="desktop-login-copy">{phase === "ready" ? `Continue as ${user?.name || user?.email || "your Gathos account"}.` : "Securely connect your dashboard session to Gathos Desktop."}</p>
      {phase === "error" || phase === "invalid" || phase === "expired" ? <p role="alert" className="desktop-login-alert">{message}</p> : <p aria-live="polite" className="desktop-login-status">{message}</p>}
      {phase === "ready" ? <button className="button button-primary desktop-login-button" disabled={busy} onClick={authorize} type="button">Continue to Gathos Desktop</button> : null}
      {phase === "authorizing" ? <button className="button button-primary desktop-login-button" disabled type="button">Authorizing…</button> : null}
      {phase === "opening" ? <button className="button button-primary desktop-login-button" onClick={() => window.location.assign(desktopUrl)} type="button">Open Gathos Desktop again</button> : null}
      {phase === "signed-out" ? <a className="button button-primary desktop-login-button" href={dashboardPath(DESKTOP_LOGIN_RETURN_TO)}>Sign in to continue</a> : null}
      {phase === "error" && transaction ? <button className="button button-primary desktop-login-button" onClick={authorize} type="button">Try authorization again</button> : null}
      {transaction && !["expired", "invalid"].includes(phase) ? <button className="desktop-login-cancel" disabled={busy} onClick={cancel} type="button">Cancel</button> : null}
    </section>
  </main>;
}
