import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How PS99 Values handles sign-in, trading, saved items and privacy requests.",
  alternates: { canonical: "/privacy/" },
};

const sections = [
  ["Browsing and sign-in", "You can check prices and use the calculator without signing in. If you sign in through Discord, our authentication provider receives account information such as your Discord ID, username, avatar and email if supplied. We use it to recognize you, secure your account and enable saved collections and trading. We never need your Discord or Roblox password."],
  ["What other people can see", "Your trader name, avatar, public profile fields, ads and any contact details you choose to publish can be seen and copied by others. Keep real names, school, location and private contact details out of listings. Trade replies are shared with the participants. Your saved inventory and wishlist are account data. Staff can review reports, attachments and relevant activity to resolve disputes and enforce site rules."],
  ["Your browser and device", "We use browser storage for your session, theme, recent searches and tool preferences. Signing out and clearing site data on a shared device removes local information. It does not delete your account. Hosting and authentication services process technical details such as IP addresses, browser information and request times to deliver the site, prevent abuse and diagnose errors. We may use short-lived, pseudonymous request counters to limit bulk access."],
  ["Services we use", "Cloudflare hosts the site. Supabase provides sign-in, databases and file storage. Discord handles sign-in and our community server. Loading third-party artwork, thumbnails or YouTube content can send your IP address and browser details to those providers. Their own policies apply when you use their services. Providers may process information outside your country."],
  ["How long we keep information", "The 30-day history window applies to market prices and supply, not user accounts. Older market records are removed from the live database only after archive verification. Private market archives have no automatic expiry. We keep account and saved collection information while you use the account. Trade, giveaway, support and moderation records may remain after a listing expires or an account closes when needed for disputes, fraud prevention or legal obligations."],
  ["Younger players", "If you are under the minimum age for Discord in your country, do not sign in or join the server. Ask a parent or guardian before sharing information online. A parent or guardian can contact the team to request removal of a child’s information."],
] as const;

export default function Privacy() {
  return <article className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
    <div className="flex items-center gap-2 text-sm font-semibold text-accent"><ShieldCheck aria-hidden size={20}/> PS99 Values</div>
    <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Privacy policy</h1>
    <p className="mt-2 text-sm text-muted">Updated 26 December 2026</p>
    {sections.map(([title, text]) => <section key={title} className="mt-7 border-t border-border pt-6">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-2 leading-7 text-muted">{text}</p>
    </section>)}
    <section className="mt-8 rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-xl font-bold">Privacy requests</h2>
      <p className="mt-2 leading-7 text-muted">You can edit your <Link href="/account/" className="text-accent underline">account</Link> and saved items. To request access, correction or deletion, contact a moderator privately through the <Link href="/discord/" className="text-accent underline">PS99 Values Discord server</Link> and ask for the site administrator. We may need to verify account ownership. Never send passwords, login codes, identity documents or private information in public channels.</p>
    </section>
  </article>;
}
