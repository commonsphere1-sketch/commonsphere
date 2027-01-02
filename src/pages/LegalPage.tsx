import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { PageName } from "../components/PageName";
import { MIN_ACCOUNT_AGE, MIN_BUYER_AGE, OPERATOR } from "../lib/legal";
import {
  Cookie,
  Scroll,
  ShieldCheck,
  Database,
  Eye,
  Warning,
} from "@phosphor-icons/react";

/**
 * Terms, privacy and the other policies, in one page with anchored sections.
 *
 * The privacy text describes what this build actually does rather than the
 * usual boilerplate: signed out, everything a person types stays in their own
 * browser; signed in, their profile, notes, pins and recordings are kept in
 * the site's Supabase project; what a reader's browser fetches from others is
 * listed under "Who else receives data". It holds the points iubenda's guides
 * list for a site's terms, privacy policy and cookie policy (its pages 19482,
 * 5720 and 43610, read 29 November 2026), in the site's own words, and what
 * its scan of the site found. Each claim here was
 * checked against the source, so if the app gains another server, stored key
 * or analytics script this page has to be revisited. The terms are the
 * operator's own answers; nothing undecided is filled in.
 */

const EFFECTIVE = "24 December 2026";

/** How the accessibility claim below was arrived at. */
const AUDIT = { tool: "4.14.1", date: "16 December 2026" };

/**
 * Known WCAG failures, as measured on AUDIT.date. Listing them is what an
 * accessibility statement is for; claiming conformance the audit contradicts is not.
 */
const KNOWN_ISSUES = [
  {
    criterion: "2.1.1 Keyboard — A",
    detail:
      "A place on a map (the world map, a country's or a state's outline, the map of representatives, the planetary-boundaries wheel) is chosen by clicking or tapping it. The keyboard can move and zoom the outline maps, but cannot pick a place on a map itself; the same places open from the site's lists, cards and search.",
  },
];

function Section({
  id,
  icon,
  title,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="bg-card border border-border rounded-2xl p-6 scroll-mt-24"
    >
      <div className="flex items-center gap-2.5 mb-4">
        <span className="text-secondary">{icon}</span>
        <h2 className="text-lg font-bold font-sans text-foreground">{title}</h2>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[13px] font-sans leading-relaxed text-muted-foreground">
      {children}
    </p>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[13px] font-bold font-sans text-foreground mt-2">
      {children}
    </h3>
  );
}

/** Words that lead a point. */
function B({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold text-foreground">{children}</strong>;
}

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
      {children}
    </a>
  );
}

/** Where to write to. */
function Mail() {
  return (
    <a href={`mailto:${OPERATOR.email}`} className="underline hover:text-foreground">
      {OPERATOR.email}
    </a>
  );
}

export function LegalPage() {
  // A link to a part of this page from another (/dashboard/legal#privacy) opens on it: the page is drawn after the address is
  // read, so the browser has nothing to scroll to by itself.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  const sections = [
    { id: "terms", label: "Terms of Use" },
    { id: "privacy", label: "Privacy Policy" },
    { id: "cookies", label: "Cookie Policy" },
    { id: "gdpr", label: "Your Privacy Rights" },
    { id: "sources", label: "Data & Accuracy" },
    { id: "accessibility", label: "Accessibility" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-4xl mx-auto">
        {/* ── Header ── */}
        <div className="mb-6">
          <PageName>Terms &amp; Policies</PageName>
          <p className="text-[11px] font-mono text-muted-foreground mt-2">
            Effective {EFFECTIVE}
          </p>
        </div>

        {/* ── Jump links ── */}
        <nav
          aria-label="Sections"
          className="flex flex-wrap items-center gap-2 mb-6"
        >
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="px-3 py-1 rounded-full text-[11px] font-medium font-sans border border-border bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              {s.label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-4">
          {/* ── Terms ── the points iubenda lists as the least a site's terms hold, in the site's own words */}
          <Section
            id="terms"
            icon={<Scroll size={18} weight="fill" />}
            title="Terms of Use"
          >
            <P>
              CommonSphere presents public-interest data (economies, states, countries, cities, policy, conflict and environmental indicators) for research and reference. Using the site means accepting these terms. To create an account you tick a box saying that you agree to them.
            </P>

            <H>Who runs the site</H>
            <P>
              CommonSphere is run by {OPERATOR.name}, in {OPERATOR.place}. Contact: <Mail />.
            </P>

            <H>The service</H>
            <P>
              The site is free to read, and is delivered online only: nothing is shipped. It is open to readers anywhere. It may change, be interrupted for maintenance or by a fault, or come to an end; no particular availability is promised.
            </P>

            <H>What you may do</H>
            <P>
              Read, search, compare and export the data for personal, academic, journalistic or professional research, including commercial research. Exported CSVs are yours to keep and cite. Where a figure carries a source, cite that source rather than this site, since the underlying publishers set their own licences.
            </P>

            <H>What you may not do</H>
            <P>
              Do not present the site's figures as your own original measurements, collect pages from it in a way that degrades it for others, re-publish it as a competing mirror, try to get into another person's account, interfere with how the site works, or use it for anything unlawful.
            </P>

            <H>Using the figures safely</H>
            <P>
              Do not rely on the site alone for a decision that needs verified, current data, or one with legal, financial, medical or safety consequences: check the figure with its primary publisher. Travel advice, hazards and health notices shown here are copies of what an agency published, and may have changed since.
            </P>

            <H>Whose the content is</H>
            <P>
              The figures belong to their publishers, or are in the public domain, as each panel's sources say, and nothing here gives you rights in a publisher's data beyond the publisher's own licence. The site's own writing, design, code and logo belong to its operator; beyond what these terms allow, no right in them is given. If something on the site infringes your rights, write to <Mail /> saying what it is and where.
            </P>

            <H>Accounts</H>
            <P>
              Anyone may read the site without an account. You must be {MIN_ACCOUNT_AGE} or older to have one: the forms that make an account ask for your date of birth. Give an email address that is yours and keep your password and sign-in links to yourself. You can end your account at any time in Settings, which deletes it. An account that breaks these terms may be suspended or closed; notice is given first, by email to the account's address.
            </P>

            <H>What you add</H>
            <P>
              Notes, links, recordings, images and profile details you add stay yours, and you are responsible for them. You allow the site to store them and show them back to you, so that your account works, and for nothing else. Do not add anything unlawful, or anything you have no right to store.
            </P>

            <H>Other sites</H>
            <P>
              The site links to other sites, and news headlines link to the outlet that published them. They are not under the site's control, and their own terms apply.
            </P>

            <H>Paid memberships: renewal, cancelling and refunds</H>
            <P>
              Billing is not open. No membership can be bought today, no method of payment is accepted, and choosing a plan charges nothing, so nothing can renew and there is nothing to refund. The plans and prices on the Membership page show what is intended; a feature marked as planned is not a promise that it will be built, or by when. You must be {MIN_BUYER_AGE} or older to buy a membership.
            </P>
            <P>When billing opens, these rules apply to every membership bought:</P>
            <ul className="flex flex-col gap-1.5 list-disc pl-5 text-[13px] font-sans leading-relaxed text-muted-foreground">
              <li>
                <B>Before you pay,</B> the plan, its price, how often it is charged, that it renews automatically until you cancel, and how to cancel are shown beside the button that buys it.
              </li>
              <li>
                <B>Renewal.</B> A monthly membership renews every month and a yearly one every year, charged to the payment method you gave, until you cancel.
              </li>
              <li>
                <B>Reminder.</B> Between 15 and 45 days before a yearly membership renews, you are emailed that it will renew unless you cancel, for how long and at what price, and how to cancel.
              </li>
              <li>
                <B>Cancelling.</B> Cancel at any time in Settings, online, with a button that is as easy to use as buying was: no call or message to anyone is needed. You can also cancel by writing to <Mail />. Cancelling stops every later charge at once; the membership stays until the end of the period already paid for, then ends.
              </li>
              <li>
                <B>Refunds.</B> A month or a year that has begun is not refunded, in whole or in part, except where the law requires it.
              </li>
              <li>
                <B>In the EU and the UK,</B> a consumer may withdraw from a purchase within 14 days of making it, without giving a reason, by writing to <Mail />. If you asked for the membership to start within those 14 days, the refund is reduced in proportion to the days you had it.
              </li>
            </ul>
            <P>
              How a membership is paid for, and how tax is added, will be set out here before billing opens.
            </P>

            <H>Advertising and endorsements</H>
            <P>
              The site carries no advertising today, and publishes no reviews, ratings or testimonials. If it carries paid banners, each is marked as paid, as “Sponsored” or, for a candidate, “Paid political advertisement”.
            </P>

            <H>No warranty</H>
            <P>
              The site is provided as-is and as available. Figures are gathered from public sources and curated datasets, and may be out of date, incomplete or wrong. To the extent the law allows, no warranty is given, express or implied, including of merchantability, of fitness for a particular purpose, of accuracy and of non-infringement. Nothing here is legal, financial, medical or investment advice.
            </P>

            <H>Liability</H>
            <P>
              To the extent the law allows, CommonSphere and its operator are not liable for decisions taken on the basis of what the site shows, for indirect or consequential loss, or for loss of data or profit. Nothing in these terms limits a liability or a consumer right that the law does not allow to be limited.
            </P>

            <H>Law and courts</H>
            <P>
              These terms are governed by the law of the State of Maryland, United States, and disputes go to Maryland's courts. A consumer elsewhere keeps any protection, and any right to go to their own courts, that their law gives them and that cannot be waived.
            </P>

            <H>General</H>
            <P>
              If one part of these terms cannot be enforced, the rest stands. Not enforcing a part is not giving it up. The parts on whose the content is, warranty, liability and law still apply after an account ends.
            </P>

            <H>Changes</H>
            <P>
              These terms may change as the site does. A change is announced on the site, and the effective date above moves.
            </P>
          </Section>

          {/* ── Privacy ── what iubenda lists as the least a privacy policy tells people, each point checked against the build.
              The list of stored keys, name by name, stood here and was taken off, as asked: the Cookie Policy says what they are. */}
          <Section
            id="privacy"
            icon={<ShieldCheck size={18} weight="fill" />}
            title="Privacy Policy"
          >
            <P>
              This policy describes what the site actually does, rather than reserving rights it does not exercise.
            </P>

            <H>The owner and data controller</H>
            <P>
              {OPERATOR.name}, {OPERATOR.place}. For any privacy question or request, write to <Mail />.
            </P>

            <H>Without an account, nothing you type leaves your browser</H>
            <P>
              You can use all of CommonSphere without signing in. Then nothing you type (a note, a display name, an email, a search) is sent to us: it is kept in your own browser, on the device you are using, and clearing your browser data removes it permanently.
            </P>

            <H>What data is collected, why, and for how long</H>
            <P>
              <B>From every reader:</B> the IP address, and the technical details a browser sends with any request, such as its type and what it asks for. They reach the services listed below, which need them to deliver the pages and keep them secure (a legitimate interest). The site keeps no record of them itself; each service keeps its logs as its own policy says.
            </P>
            <P>
              <B>To have an account, you must give:</B> an email address and, unless you sign in by an emailed link, a password, which is held only as a one-way hash by the sign-in service. Without them an account cannot be made. They are used to give you the account you asked for (performance of a contract), and kept until you delete it.
            </P>
            <P>
              <B>When you make an account, your date of birth</B> is asked for, to keep out anyone under {MIN_ACCOUNT_AGE}. It is checked in your browser, and is neither sent to us nor kept. If it shows that you are younger, your browser keeps a note that it was turned away, with no date and no address, so that the form is not simply tried again; clearing the site's data removes it.
            </P>
            <P>
              <B>With an account, if you choose to add them:</B> a display name, username, avatar colour and profile photo; your notes and the links attached to them; voice recordings you attach to notes, made only when you press record and allow the microphone; the countries and states you pin or watch, with the figures as you last saw them, which is how alerts are worked out; and whether you want an email digest. They are used to show them back to you on your devices (performance of a contract), and kept until you delete them or the account.
            </P>
            <P>
              <B>If you turn on two-step sign-in:</B> a secret shared with your authenticator app, held by the sign-in service to check the codes the app shows. It is used only to sign you in (performance of a contract), and kept until you turn two-step sign-in off or delete the account.
            </P>
            <P>
              <B>When you sign in:</B> the sign-in service keeps technical records to run and protect sessions, such as the time of your last sign-in and the IP address it came from.
            </P>
            <P>
              <B>If you write to us:</B> your address and message, used to answer you (a legitimate interest, or the contract if it is about your account), and kept until the matter is settled, then deleted, unless the law requires them to be kept longer.
            </P>
            <P>
              All of it comes from you or from your browser; none is bought or gathered elsewhere. The site asks for no telephone number, and sends no text messages and makes no calls. Searches, pages visited and data you look at are not recorded by the site. Every table and file of an account is locked to its owner: the database itself refuses to show one account's data to any other. A profile photo is the exception: anyone who has its link can view it. Images you attach to a note are never uploaded.
            </P>

            <H>What is not done with it</H>
            <P>
              Personal data is not sold, not shared for advertising, and not used for targeted advertising, marketing, profiling or automated decisions. There is no analytics script, advertising network, tag manager or tracking pixel.
            </P>
            <P>
              Email is sent only to run your account: to confirm an address, reset a password or sign you in. No marketing email is sent. The digest of changes you can ask for in Settings is not sent yet.
            </P>

            <H>Who else receives data</H>
            <P>
              These services see your IP address and the request itself, when your browser fetches something from them. Each name links to its own policy, where one could be confirmed.
            </P>
            <ul className="flex flex-col gap-1.5 list-disc pl-5 text-[13px] font-sans leading-relaxed text-muted-foreground">
              <li>
                <A href="https://vercel.com/legal/privacy-notice">Vercel</A> hosts the site, its typefaces included: no other service is asked for them.
              </li>
              <li>
                <A href="https://supabase.com/privacy">Supabase</A> provides the database, file storage, sign-in and the emails that confirm an address, reset a password or sign you in. It holds account data on our behalf. News and the latest figures are read from it by every reader's browser; a request for news can name the place whose page is open, and goes with your session if you are signed in. It is reached through <A href="https://www.cloudflare.com/privacypolicy/">Cloudflare</A>, which checks that requests are not from bots.
              </li>
              <li>
                The <A href="https://www.worldbank.org/ext/en/legal/world-bank-group-privacy-notice">World Bank</A>, for indicators: the request names the indicator wanted.
              </li>
              <li>
                <A href="https://flagpedia.net/privacy-policy">Flagpedia</A> (flagcdn.com), for flags.
              </li>
              <li>
                <A href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">Wikimedia</A>, for images from Commons, and for a place's history and who holds an office, from Wikipedia and Wikidata, when a window that shows them is opened.
              </li>
              <li>
                <A href="https://policies.google.com/privacy">Google</A>, for a place's map, only when you press “Show the map” on the Map tab of its window, or after you choose to see Google's maps without asking, there or in Settings.
              </li>
              <li>
                USAspending.gov, of the <A href="https://home.treasury.gov/subfooter/privacy-policy">US Treasury</A>, for federal spending, when the window of a US state or county that shows it is opened.
              </li>
              <li>The Global Disaster Alert and Coordination System (gdacs.org), for a disaster's map, when its entry is opened.</li>
            </ul>
            <P>
              Signing in is by email address only: no other sign-in provider is used. Data is otherwise passed on only where the law requires it.
            </P>

            <H>Where it is processed</H>
            <P>
              Account data is stored by Supabase in the United States, in Oregon. The services above work from the United States and other countries, so data may leave the European Economic Area, the United Kingdom or Switzerland.
            </P>
            <P>
              Supabase's data processing agreement, part of its terms, includes the European Commission's Standard Contractual Clauses for these transfers. Vercel states in its privacy notice that it complies with the EU-U.S. Data Privacy Framework, its UK extension and the Swiss-U.S. Data Privacy Framework, and uses Standard Contractual Clauses. The other services receive a request straight from your browser, under their own policies.
            </P>

            <H>Security</H>
            <P>
              Connections are encrypted, passwords are stored only as a hash that nobody at CommonSphere can read, two-step sign-in with an authenticator app can be turned on in Settings, and recordings are private files that no other user can open; the site's operator can reach them only to run the service or where the law requires. If a breach affects your personal data, you are told of it as the law requires.
            </P>

            <H>Do Not Track and Global Privacy Control</H>
            <P>
              The site does not track anyone, and sells and shares nothing, so it behaves the same whether or not your browser sends these signals.
            </P>

            <H>Children</H>
            <P>
              The site is not directed at children and asks for no information about them. An account is for people aged {MIN_ACCOUNT_AGE} or over: the forms that make one ask for a date of birth, and turn away anyone younger without keeping it. An account found to belong to someone younger is deleted; if you know of one, write to <Mail />.
            </P>

            <H>Changing or deleting your data</H>
            <P>
              Settings shows and edits everything in your profile, downloads your profile, notes, links, pins and watch list as a file, and deletes the account, which removes your profile, photo, notes, links, recordings, pins, watch list and two-step sign-in at once, along with the images the browser you delete it from keeps for your notes. When you sign out of a browser that keeps such images, you are asked whether to remove them. Anything else kept in a browser, and images kept in another one, you erase by clearing the site's data there. For a copy of a photo or a recording, or for anything else, write to <Mail />.
            </P>

            <H>Changes to this policy</H>
            <P>
              A change is announced on the site, and the effective date above moves.
            </P>
          </Section>

          {/* ── Cookies ── */}
          <Section
            id="cookies"
            icon={<Cookie size={18} weight="fill" />}
            title="Cookie Policy"
          >
            <P>
              The site sets no cookies of its own, and uses none to track you.
            </P>

            <H>What your browser keeps for the site</H>
            <P>
              In its local storage: your choices, such as light or dark, the filters and areas last chosen, how you have arranged the Dashboard while signed in, the buttons you have hidden, whether you have taken the site's tour and whether Google's maps show without asking; whether the age check for a new account turned this browser away; what you save while signed out, such as notes, places pinned, followed or watched, and your profile; what you write in your notepad and how you have set it, signed in or out; the figures last fetched; and, while you are signed in, your session. In its session storage, until you close the tab: how you have arranged the Dashboard while signed out. Images attached to a note are kept in its IndexedDB storage. The sign-in software also writes and removes a test entry, to see whether storage works. All of it is needed for what you asked the site to do, stays on your device, and is erased by clearing the site's data.
            </P>

            <H>Cookies of other services</H>
            <P>
              Some of the services the site fetches from answer with a cookie of their own. The site does not read them. It asks for data, and for Wikimedia's pictures, without cookies, so a browser does not keep one that comes with them. Those seen when this was checked, on 29 November 2026: with data, <B>__cf_bm</B>, of <A href="https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/">Cloudflare</A>, from Supabase and the World Bank, which tells people from bots and ends after 30 minutes without use, <B>_cfuvid</B>, from the World Bank, for the session, <B>WMF-Last-Access</B>, from Wikipedia and Wikidata, and USAspending.gov's own; with pictures, <B>WMF-Uniq</B>, an identifier that <A href="https://foundation.wikimedia.org/wiki/Policy:Cookie_statement">Wikimedia</A> gives a browser, for up to a year. Checked again on 15 December 2026, a new browser that read the site kept none, though Wikimedia still offered <B>WMF-Uniq</B> with a flag; the flags from Flagpedia came with none. A Google map, once you choose to show it, may set Google's own.
            </P>

            <H>Refusing them</H>
            <P>
              Your browser's settings can block or delete cookies and stored data. Blocking the cookies of other sites does not stop this one from working; blocking storage means that your choices are not remembered, and that you cannot stay signed in.
            </P>

            <H>Why there is no cookie banner</H>
            <P>
              A cookie banner asks your permission for what a site does not need in order to do what you asked of it: analytics, advertising, tracking pixels and the like. The site has none of them. What it keeps in your browser, listed above, is for something you asked it to do, and stays on your device, so there is nothing to ask permission for.
            </P>
            <P>
              The exception is a Google map, which may set Google's own cookies. It is not loaded until you press “Show the map”, and the line beside that button says so. You can choose to see Google's maps without being asked, on the Map tab or in Settings, and undo that choice in Settings.
            </P>
            <P>
              The site also tells your browser, in its security settings, to refuse any script that does not come from the site itself, so no script from another site can run in its pages; a Google map, once shown, runs in a frame of Google's own. If the site ever adds analytics or advertising, it will ask for your consent first, and none of it will load until you accept.
            </P>
          </Section>

          {/* ── Rights ── for the laws the operator's iubenda policy is set to: the GDPR, Switzerland, Brazil and the US states */}
          <Section
            id="gdpr"
            icon={<Database size={18} weight="fill" />}
            title="Your Privacy Rights"
          >
            <P>
              Wherever you live, you can use Settings to see, correct, download and delete your account's data. The rights below come from the law where you are, where that law applies.
            </P>

            <H>How to make a request</H>
            <P>
              Write to <Mail /> from your account's address, so that we know it is you. It is free, and you are not treated differently for asking. You are answered within the time your law sets: one month under the GDPR, 45 days under the US state laws, 15 days under Brazil's.
            </P>

            <H>European Economic Area and United Kingdom (GDPR)</H>
            <P>
              You may ask for access to your data, for it to be corrected or erased, for its use to be restricted, and for a copy to take elsewhere. You may object to its use where that rests on a legitimate interest, and withdraw a consent you have given, such as the microphone's. No decision about you is made by automated means. You may complain to your data protection authority. The purposes, legal bases and periods are in the Privacy Policy above.
            </P>

            <H>Switzerland</H>
            <P>
              You may ask for access to your data, for it to be corrected or deleted, for a copy to take elsewhere, and object to its use, under the Federal Act on Data Protection, and complain to the Federal Data Protection and Information Commissioner.
            </P>

            <H>Brazil (LGPD)</H>
            <P>
              You may ask whether your data is processed, for access to it, for it to be corrected, made anonymous, blocked or deleted, for a copy to take elsewhere, and with whom it is shared; object to its use; withdraw a consent; and complain to the national authority, the ANPD.
            </P>

            <H>United States</H>
            <P>
              Notice at collection: the categories collected are identifiers (an IP address, and with an account an email address and username), internet activity (the technical details of requests), and, only if you add them, a photo and voice recordings. They are used, kept and received as the Privacy Policy above says. None is sold or shared for cross-context behavioural advertising, so there is nothing to opt out of.
            </P>
            <P>
              Where your state's law gives them, Maryland's and California's among them, you have the right to know and access your data, to correct it, to delete it, to have a copy, to opt out of its sale, sharing, use for targeted advertising or profiling (none of which happens here), and not to be treated worse for using these rights. You may act through an authorised agent. If a request is refused, you may appeal by replying to the answer, and complain to your state's attorney general; in Maryland, to its Consumer Protection Division.
            </P>
          </Section>

          {/* ── Sources ── */}
          <Section
            id="sources"
            icon={<Database size={18} weight="fill" />}
            title="Data &amp; Accuracy"
          >
            <H>Where the figures come from</H>
            <P>
              Indicators are drawn from public sources — the World Bank,
              the OECD, UN agencies, Eurostat, the Asian Development Bank, the US Census Bureau and other
              national statistical offices, USGS and comparable publishers —
              together with curated datasets compiled for this site. Panels name
              their source where one applies, and the About page lists the
              publishers.
            </P>
            <P>
              A country's legal system, constitution, executive and
              legislature are the CIA World Factbook's, from its final edition of
              January 2026 (public domain). What is illegal and legal in a
              country, and where travel is advised against, is the UK Foreign,
              Commonwealth &amp; Development Office's travel advice: it contains
              public sector information licensed under the Open Government
              Licence v3.0, and is advice to travellers, not a statement of the
              law. Travel advisories and health notices of the US Department of
              State and the CDC are in the public domain. The year's events in
              each country, and the opening and the sidebar of each political
              ideology's article, are read from Wikipedia under CC BY-SA 4.0,
              each linked to the page it was read from. World Bank, OECD and
              Eurostat figures are used under CC BY 4.0.
            </P>
            <P>
              The History page's line, and each country's historic events, are
              read from the US National Archives, the Office of the Historian,
              the Nobel Prize's open data, the German National Library, ParlGov
              and Wikidata (all CC0), NOAA and the US Geological Survey (public
              domain), the Uppsala Conflict Data Program (CC BY 4.0) and
              Wikipedia (CC BY-SA 4.0). How each country has been governed, year
              by year, is V-Dem's classification, by way of Our World in Data
              (CC BY).
            </P>
            <P>
              The laws, orders and programmes on the Policy page, and what is
              under consideration, are read from GovInfo and the Federal
              Register of the United States, EUR-Lex (CC BY 4.0),
              legislation.gov.uk (Open Government Licence v3.0), the UK
              Parliament (Open Parliament Licence v3.0), the Houses of the
              Oireachtas (its Open Data PSI Licence), the Law Library of
              Congress, Climate Change Laws of the World, the World Bank and the
              OECD (CC BY 4.0), and US federal agencies. Each names its record
              and links to it. They say what a record says, and are not legal
              advice.
            </P>
            <P>
              Where a country's entry had no breakdown of religions or
              languages, those come from the CIA World Factbook (public
              domain), labelled with the year of the figures it cites. Where it
              had no landmarks, the site lists properties on UNESCO's World
              Heritage List, used under CC BY-SA 4.0. Map boundaries are from
              Natural Earth (public domain) and the US Census Bureau; the towns
              and villages are GeoNames', under CC BY 4.0; the flags of divisions
              and of six states with no ISO code are from Wikimedia Commons, each
              under the licence Commons states for it.
            </P>

            <H>What "current" means here</H>
            <P>
              Headlines are read every half hour and world events every hour.
              World Bank, US labour (Bureau of Labor Statistics), governor and US
              economic (Bureau of Economic Analysis) figures are checked for new
              releases twice a day. Everything else is rebuilt from its publishers
              when they revise it, and each dataset gives the day it was last
              read. A year label on a figure is the year that figure refers to,
              which is often behind today's date because official statistics are
              published in arrears.
            </P>

            <H>Derived figures</H>
            <P>
              Some views combine or rescale source data — rankings, per-capita
              conversions, index scores. Where a value is derived rather than
              reported, the panel says so. Derived values are a reading of the
              source, not a new measurement.
            </P>

            <H>Corrections</H>
            <P>
              Errors are worth reporting and will be fixed. Where the error is
              in an upstream source, it will be corrected here when the
              publisher revises it.
            </P>
          </Section>

          {/* ── Accessibility ── */}
          <Section
            id="accessibility"
            icon={<Eye size={18} weight="fill" />}
            title="Accessibility"
          >
            <H>Conformance status</H>
            <P>
              The target is WCAG 2.1 level AA. CommonSphere is currently{" "}
              <strong>partially conformant</strong>: it meets much of the
              standard, but the known exceptions below are real and are not yet
              fixed. This is stated plainly rather than claimed as full
              conformance, because an overstated accessibility statement is
              itself a defect.
            </P>

            <H>How this was assessed</H>
            <P>
              Automated testing with axe-core {AUDIT.tool} against WCAG 2.0 and
              2.1 A and AA rules, run over twenty-three pages, a country's and a
              state's window among them, in both light and dark themes on{" "}
              {AUDIT.date}, after that day's fixes to contrast, keyboard use and
              the names of controls. It found no failures, other than the lighter
              half of the logo, which the standard exempts. Keyboard use was
              also tried by hand the same day: the skip link, a window opening,
              keeping the keyboard and closing, and the date of birth's lists.
              WCAG 2.2's added rules, such as target size, were not run.
              Automated tools catch only part of the
              standard — roughly a third of the success criteria — so the
              absence of a reported error is not proof of conformance. No
              independent audit and no assistive-technology user testing has
              been carried out.
            </P>

            <H>Known non-conformances</H>
            <div className="flex flex-col gap-2 mt-1">
              {KNOWN_ISSUES.map((k) => (
                <div key={k.criterion} className="flex gap-2.5">
                  <div
                    className="w-1 rounded-full shrink-0 mt-1 bg-warning"
                    style={{ minHeight: 14 }}
                  />
                  <div>
                    <p className="text-[12px] font-bold font-sans text-foreground">
                      {k.criterion}
                    </p>
                    <p className="text-[12px] font-sans leading-relaxed text-muted-foreground">
                      {k.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <H>What does work</H>
            <P>
              Charts do not rely on colour alone: series carry a legend or
              direct labels, and figures appear as text beside the graphic.
              Chart palettes are checked for separation under colour-vision
              deficiency. Interactive controls carry accessible names that
              include their visible words. A “Skip to the page” link leads past
              the menus. A window takes the keyboard when it opens, keeps it
              inside until it closes, closes with Escape (a list open in it
              closes first) and hands the keyboard back to what opened it. A card
              or a row that opens with a click also opens from a button on its
              name. Wherever the check found text short of 4.5:1 against its
              background, in either theme, its colour was changed to reach it.
            </P>

            <H>Feedback</H>
            <P>
              If something is unusable with a screen reader, a keyboard or at
              high zoom, that is a defect worth reporting — including the page
              and the assistive technology in use. Reports about accessibility
              are treated as bugs, not requests.
            </P>
          </Section>

          {/* ── Standing caveat ── */}
          <div className="bg-warning/5 border border-warning/20 rounded-2xl p-4">
            <div className="flex items-start gap-2.5">
              <Warning
                size={16}
                weight="fill"
                className="text-warning shrink-0 mt-0.5"
              />
              <div>
                <p className="text-[12px] font-bold font-sans text-foreground mb-1">
                  Not a source of record
                </p>
                <p className="text-[12px] font-sans leading-relaxed text-muted-foreground">
                  CommonSphere is a reference and research tool. For anything
                  with legal, financial or safety consequences, go to the
                  primary publisher and verify the figure there.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
