import type { Metadata } from "next";
import { UnsubscribeOffers } from "./unsubscribe-offers";
export const metadata: Metadata = { title: "Sales email preferences", referrer: "no-referrer" };
export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  return <UnsubscribeOffers token={(await params).token} />;
}
