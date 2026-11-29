import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/server-user";
import { RedeemOffer } from "./redeem-offer";
export const metadata: Metadata = { title: "Your personal offer", referrer: "no-referrer" };
export const dynamic = "force-dynamic";
export default async function RedeemPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ cancelled?: string }>;
}) {
  const [{ token }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  return <RedeemOffer token={token} signedIn={Boolean(user)} cancelled={query.cancelled === "1"} />;
}
