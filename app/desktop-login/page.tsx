import type { Metadata } from "next";
import { DesktopLoginFlow } from "./desktop-login-flow";
import { isDesktopResumeQuery, validateDesktopRequest, type SearchParameters } from "@/lib/desktop-login";

export const metadata: Metadata = { title: "Continue to Gathos Desktop", robots: { index: false, follow: false } };
type PageProps = { searchParams: Promise<SearchParameters> };

export default async function DesktopLoginPage({ searchParams }: PageProps) {
  const parameters = await searchParams;
  const request = validateDesktopRequest(parameters);
  const resume = isDesktopResumeQuery(parameters);
  return <DesktopLoginFlow initialRequest={request} resume={resume} validStart={request !== null} />;
}
