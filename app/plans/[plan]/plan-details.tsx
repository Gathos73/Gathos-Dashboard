"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Check, Code2, Image, KeyRound, Layers3, LockKeyhole, Mic, ShieldCheck, Sparkles, Video, Zap } from "lucide-react";
import { formatPlanAmount, planCadence, type PublicPlan } from "@/lib/plan-catalog";

const productIcons = { image: Image, image2image: Layers3, tts: AudioLines, stt: Mic, video: Video };

export function PlanDetails({ plan, selectedPriority, windowSeconds, freeGenerations, trialDays, trialEligible, siteUrl }: {
  plan: PublicPlan; selectedPriority: boolean; windowSeconds: number; freeGenerations: number;
  trialDays: number; trialEligible: boolean | null; siteUrl: string;
}) {
  const [priority, setPriority] = useState(Boolean(plan.priority_option && selectedPriority));
  const selected = priority && plan.priority_option ? plan.priority_option : plan;
  const recurring = selected.billing_interval !== "none";
  const offerTrial = recurring && trialEligible !== false;
  const price = formatPlanAmount(selected.price_minor, selected.currency);
  const extra = plan.priority_option ? formatPlanAmount(plan.priority_option.price_minor - plan.price_minor, plan.currency) : null;
  const cadence = planCadence(selected.billing_interval);
  const hours = windowSeconds / 3600;
  const number = new Intl.NumberFormat("en-US");

  return <main className="plan-review-page">
    <header className="plan-review-header">
      <Link className="brand-wordmark" href={siteUrl}>Gathos</Link>
      <span><LockKeyhole size={13} aria-hidden="true" /> Your plan, made simple</span>
      <Link className="plan-review-back" href={siteUrl + "/#pricing"}><ArrowLeft size={15} aria-hidden="true" /> All plans</Link>
    </header>
    <div className="plan-review-layout">
      <section className="plan-review-details" aria-labelledby="plan-title">
        <p className="plan-review-eyebrow">MAKE ROOM FOR WHAT’S NEXT</p>
        <div className="plan-review-title"><span className="plan-review-emblem"><Sparkles size={27} strokeWidth={1.5} aria-hidden="true" /></span><h1 id="plan-title">{plan.display_name}</h1></div>
        <p className="plan-review-intro">{plan.description || "Everything your next idea needs. Generate, experiment, and build with one unified API."}</p>
        <div className="plan-review-columns">
          <section aria-labelledby="includes-title"><h2 id="includes-title">Included products</h2>
            <ul className="plan-review-products">{plan.products.map((product) => {
              const Icon = productIcons[product.code as keyof typeof productIcons] || Code2;
              return <li key={product.code}><span className={`plan-product-icon plan-product-icon--${product.code}`}><Icon size={18} strokeWidth={1.6} aria-hidden="true" /></span><span>{product.name}</span></li>;
            })}</ul>
          </section>
          <section aria-labelledby="capacity-title"><h2 id="capacity-title">Space to create</h2>
            <ul className="plan-review-checks">
              {plan.fixed_window_limit !== null ? <li><Check size={15} aria-hidden="true" /><span><strong>{number.format(plan.fixed_window_limit)} generations</strong><small>Shared across products, every {hours} hours</small></span></li> : <li><Check size={15} aria-hidden="true" /><span>Product-based generation limits</span></li>}
              {plan.concurrency_limit !== null && <li><Check size={15} aria-hidden="true" /><span><strong>{number.format(plan.concurrency_limit)} concurrent requests</strong><small>Run more of your workflow together</small></span></li>}
              <li><Check size={15} aria-hidden="true" /><span>API access &amp; Playground</span></li>
              <li><Check size={15} aria-hidden="true" /><span>{plan.priority_support ? "Priority support" : "Email support"}</span></li>
            </ul>
          </section>
        </div>
        {plan.products.some((product) => product.fixed_window_limit !== null) && <details className="plan-product-limits"><summary>View generation limits by product</summary><dl>{plan.products.map((product) => <div key={product.code}><dt>{product.name}</dt><dd>{product.fixed_window_limit === null ? "Shared plan allowance" : `${number.format(product.fixed_window_limit)} / ${hours} hours`}</dd></div>)}</dl><p>Product limits and any shared plan limit both apply. Windows reset on a fixed UTC schedule.</p></details>}
        <div className="plan-review-essentials">
          <div><KeyRound size={19} aria-hidden="true" /><span><strong>One API. Your whole workflow.</strong><small>Connect your app and track every generation in one place.</small></span></div>
          {offerTrial && <div><ShieldCheck size={19} aria-hidden="true" /><span><strong>{trialDays} days to make it yours.</strong><small>Free on your first subscription. Add a payment method at checkout.</small></span></div>}
        </div>
        <aside className="plan-review-free"><span className="plan-review-free-icon"><Sparkles size={18} aria-hidden="true" /></span><div><strong>Just exploring? Start for free.</strong><p>{freeGenerations} generations per product. No expiry. No card needed.</p></div><Link href="/login?signup=1">Try Gathos <ArrowRight size={15} aria-hidden="true" /></Link></aside>
      </section>
      <aside className="plan-review-summary" aria-labelledby="subscription-choice-title">
        <div className="plan-review-summary-inner">
          <p className="plan-review-eyebrow">YOUR SUBSCRIPTION</p>
          <h2 id="subscription-choice-title">Make it your plan.</h2>
          <p className="plan-review-summary-copy">{recurring ? "Choose how you want to create." : "Review your one-time purchase."}</p>
          <fieldset className="plan-choice-list"><legend className="sr-only">Processing priority</legend>
            <label className={`plan-choice ${!priority ? "is-selected" : ""}`}>
              <input type="radio" name="plan-priority" checked={!priority} onChange={() => setPriority(false)} />
              <span className="plan-choice-body"><span className="plan-choice-heading">Standard</span><span className="plan-choice-price">{formatPlanAmount(plan.price_minor, plan.currency)}<small>{planCadence(plan.billing_interval)}</small></span><span className="plan-choice-note">Included queue priority</span></span>
            </label>
            {plan.priority_option && <label className={`plan-choice plan-choice-priority ${priority ? "is-selected" : ""}`}>
              <input type="radio" name="plan-priority" checked={priority} onChange={() => setPriority(true)} />
              <span className="plan-choice-body"><span className="plan-choice-heading"><Zap size={15} aria-hidden="true" /> High priority <span className="plan-choice-extra">+{extra}{cadence}</span></span><span className="plan-choice-price">{formatPlanAmount(plan.priority_option.price_minor, plan.currency)}<small>{cadence}</small></span><span className="plan-choice-note">Faster queue access. Same generation limits.</span></span>
            </label>}
          </fieldset>
          {offerTrial && <div className="plan-trial-note"><span>{trialDays} days free</span><p>{trialEligible === true ? "Your first subscription trial starts after payment-method authorization." : "Included with your first subscription. Eligibility is confirmed after sign-in."}</p></div>}
          <div className="plan-order-summary" aria-live="polite" aria-atomic="true">
            <div><span>{selected.display_name}</span><strong>{price}<small>{cadence}</small></strong></div>
            {offerTrial && <div><span>{trialEligible === true ? "Due today, before tax" : "First subscription trial"}</span><strong>{trialEligible === true ? formatPlanAmount(0, selected.currency) : `${trialDays} days free`}</strong></div>}
          </div>
          <Link className="button button-primary plan-review-continue" href={`/checkout?plan=${encodeURIComponent(selected.code)}${priority ? "&priority=1" : ""}`}>Continue <ArrowRight size={17} aria-hidden="true" /></Link>
          <p className="plan-review-secure"><LockKeyhole size={12} aria-hidden="true" /> Secure checkout with Dodo Payments</p>
          <p className="plan-review-terms">{offerTrial ? `Payment method required. ${price}${cadence} after your ${trialDays}-day trial, unless cancelled. ` : recurring ? `${price}${cadence}, billed on a recurring basis. ` : `${price} as a one-time payment. `}Applicable taxes are calculated at checkout.</p>
          {offerTrial && <p className="plan-review-free-terms">Subscription access replaces your free generation allowance permanently.</p>}
        </div>
      </aside>
    </div>
    <footer className="plan-review-footer"><span>Gathos · Built for your next idea.</span><Link href={siteUrl + "/legal?tab=terms"}>Terms</Link><Link href={siteUrl + "/legal?tab=privacy"}>Privacy</Link></footer>
  </main>;
}
