import React from "react";
import { SiteMark } from "../components/SiteMark";
import { MIN_ACCOUNT_AGE, MIN_BUYER_AGE, OPERATOR } from "../lib/legal";
import {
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
 * listed under "What your browser fetches from others". Each claim here was
 * checked against the source, so if the app gains another server, stored key
 * or analytics script this page has to be revisited. The terms are the
 * operator's own answers; nothing undecided is filled in.
 */

const EFFECTIVE = "29 November 2026";

/** How the accessibility claim below was arrived at. */
const AUDIT = { tool: "4.10.2", date: "8 September 2026" };

/**
 * Known WCAG failures, as measured. Listing them is what an accessibility
 * statement is for; claiming conformance the audit contradicts is not.
 */
const KNOWN_ISSUES = [
  {
    criterion: "1.4.3 Contrast (Minimum) — AA",
    detail:
      "Some small text uses status colours — greens, reds, ambers for values and deltas — that fall below the 4.5:1 ratio against a white background. This affects figures on the dashboard, countries, economies and crime pages in light mode. The value is always available as text and never conveyed by colour alone, but the contrast itself is short of the standard.",
  },
  {
    criterion: "1.1.1 Non-text Content — A",
    detail:
      "Segments inside some charts on the crime page are drawn without text alternatives of their own. The same figures appear as labelled text next to the chart.",
  },
  {
    criterion: "2.1.1 Keyboard — A",
    detail:
      "One scrollable list on the crime page cannot be scrolled by keyboard alone, because the region is not focusable.",
  },
  {
    criterion: "2.5.8 Target Size (Minimum) — AA (WCAG 2.2)",
    detail:
      "At least one inline source link is smaller than the 24×24 pixel minimum.",
  },
];

/** The keys this app writes, so the privacy section can be specific. */
const STORED_KEYS = [
  ["cs-display-name", "The name shown in the header"],
  ["cs-email", "The email on the profile screen"],
  ["cs-username", "The chosen username"],
  ["cs-profile-photo", "The avatar image, downscaled in the browser"],
  ["cs-avatar-color", "The avatar colour, or the glass option"],
  ["cs-theme", "Light or dark"],
  ["cs-filters-open", "Whether the filter row is folded away"],
  ["cs_pinned_countries", "Countries pinned to the dashboard strip"],
  ["cs_pinned_states", "States pinned to the dashboard strip"],
  ["cs_focus", "The country or state you follow on the dashboard"],
  ["cs-notes", "Notes written while signed out"],
  ["cs-followed-cities", "The cities and municipalities you follow with a star"],
  ["cs-followed-names", "Their names, and the page each opens on"],
  ["cs-live-refresh-v1", "The World Bank figures last fetched, so they need not be fetched on every visit"],
  ["cs-watchlist", "Places watched while signed out, and their figures as last seen"],
  ["cs-plan-interest", "A plan you registered interest in"],
  ["cs.news", "The place, subject and days last chosen on the News page"],
  ["cs.calendarArea", "The area last chosen in the calendar"],
  ["cs-election-season", "Whether the election season view is on"],
  ["cs-hide-…-button", "A floating button you have hidden"],
  ["cs-followed-dock-open", "Whether the bar of saved places is open"],
  ["cs_pins_synced_for", "Which account this browser last synced pins with"],
  ["sb-…-auth-token", "Your sign-in session, while you are signed in"],
] as const;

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

export function LegalPage() {
  const sections = [
    { id: "terms", label: "Terms of Use" },
    { id: "privacy", label: "Privacy & Your Data" },
    { id: "sources", label: "Data & Accuracy" },
    { id: "accessibility", label: "Accessibility" },
    { id: "gdpr", label: "Your Rights (GDPR)" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-4xl mx-auto">
        {/* ── Header ── */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3">
            <SiteMark />
            Terms &amp; Policies
          </h1>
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
          {/* ── Terms ── */}
          <Section
            id="terms"
            icon={<Scroll size={18} weight="fill" />}
            title="Terms of Use"
          >
            <P>
              CommonSphere presents public-interest data — economies, states,
              countries, cities, policy, conflict and environmental indicators —
              for research and reference. Using the site means accepting the
              terms on this page.
            </P>

            <H>Who runs the site</H>
            <P>
              CommonSphere is run by {OPERATOR.name}, in {OPERATOR.place}. Contact:{" "}
              <a href={`mailto:${OPERATOR.email}`} className="underline hover:text-foreground">
                {OPERATOR.email}
              </a>
              .
            </P>

            <H>What you may do</H>
            <P>
              Read, search, compare and export the data for personal, academic,
              journalistic or professional research, including commercial
              research. Exported CSVs are yours to keep and cite. Where a figure
              carries a source, cite that source rather than this site, since
              the underlying publishers set their own licences.
            </P>

            <H>What you may not do</H>
            <P>
              Do not present the site's figures as your own original
              measurements, scrape it in a way that degrades it for others, or
              re-publish it as a competing mirror. Do not use it to make
              decisions that require verified, current data — see the accuracy
              section below.
            </P>

            <H>Accounts</H>
            <P>
              Anyone may read the site without an account. You must be {MIN_ACCOUNT_AGE} or older to have one. Give an email address that is yours and keep your password and sign-in links to yourself. Do not try to get into another person's account or interfere with how the site works. You can delete your account at any time in Settings. An account that breaks these terms may be suspended or closed; notice is given first, by email to the account's address.
            </P>

            <H>What you add</H>
            <P>
              Notes, links, recordings, images and profile details you add stay yours. You allow the site to store them and show them back to you, so that your account works, and for nothing else. Do not add anything unlawful, or anything you have no right to store.
            </P>

            <H>Paid memberships</H>
            <P>
              Billing is not open. No membership can be bought today, and choosing a plan charges nothing. The plans and prices on the Membership page show what is intended; a feature marked as planned is not a promise that it will be built, or by when. You must be {MIN_BUYER_AGE} or older to buy a membership. How one renews, is cancelled and is refunded, and how tax is added, will be set out here before anything can be bought, and the price and billing period will be shown before anyone pays.
            </P>

            <H>Where the figures come from</H>
            <P>
              The figures belong to their publishers, or are in the public domain, as each panel's sources say. Nothing here gives you rights in a publisher's data beyond the publisher's own licence.
            </P>

            <H>No warranty</H>
            <P>
              The site is provided as-is. Figures are gathered from public
              sources and curated datasets, and may be out of date, incomplete
              or wrong. Nothing here is legal, financial, medical or investment
              advice. To the extent the law allows, CommonSphere accepts no
              liability for decisions taken on the basis of what it shows.
            </P>

            <P>
              Nothing in these terms limits a liability or a consumer right that the law does not allow to be limited.
            </P>

            <H>Law</H>
            <P>
              These terms are governed by the law of the State of Maryland, United States, and disputes go to Maryland's courts. A consumer elsewhere keeps any protection their own law gives them that cannot be waived.
            </P>

            <H>Changes</H>
            <P>
              These terms may change as the site does. A change is announced on the site, and the effective date above moves.
            </P>
          </Section>

          {/* ── Privacy ── */}
          <Section
            id="privacy"
            icon={<ShieldCheck size={18} weight="fill" />}
            title="Privacy &amp; Your Data"
          >
            <P>
              This section describes what this build actually does, rather than
              reserving rights it does not exercise.
            </P>

            <H>Without an account, nothing you type leaves your browser</H>
            <P>
              You can use all of CommonSphere without signing in. Then nothing
              you type — a note, a display name, an email, a search — is sent
              to us: it is kept in your own browser, on the device you are
              using, and clearing your browser data removes it permanently.
            </P>

            <H>With an account, we keep what you save</H>
            <P>
              If you create an account, we store what you give us so it can
              follow you between devices: your email address and a password
              (held only as a one-way hash by our authentication service),
              your display name, username and avatar colour, a profile photo
              if you upload one, your notes and the links attached to them,
              voice recordings you attach to notes, the countries and states
              you pin or watch (with the figures as you last saw them, which
              is how alerts are worked out), and whether you want an email
              digest. Searches, pages visited and data you look at are not
              recorded.
            </P>
            <P>
              This is held in a Supabase project (Supabase, Inc. provides the
              database, file storage and sign-in service). Every table and
              file is locked to its owner: the database itself refuses to show
              one account's data to any other, and voice recordings are
              private files that only their owner can open. A profile photo is
              the exception — like a profile picture on most sites, anyone who
              has its link can view it.
            </P>

            <H>What your browser keeps</H>
            <P>
              These are the keys this site writes to your browser's
              localStorage. None of them is a tracking identifier.
            </P>
            <div className="rounded-xl border border-border overflow-hidden mt-1">
              {STORED_KEYS.map(([key, what], i) => (
                <div
                  key={key}
                  className={`flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 ${
                    i % 2 ? "bg-muted/30" : ""
                  }`}
                >
                  <code className="text-[11px] font-mono text-foreground">
                    {key}
                  </code>
                  <span className="text-[11px] font-sans text-muted-foreground">
                    {what}
                  </span>
                </div>
              ))}
            </div>

            <P>
              Images you attach to a note are kept in your browser too, in its IndexedDB storage (cs-note-images), signed in or not: they are not uploaded, and do not follow you to another device.
            </P>

            <H>Profile photos</H>
            <P>
              A photo is resized to 256 pixels in your browser first. Signed
              out, it is kept in localStorage and never uploaded. Signed in,
              it is uploaded to your account's own folder, replacing any
              earlier one.
            </P>

            <H>No analytics, no advertising, no third-party tracking</H>
            <P>
              There is no analytics script, no advertising network, no tag
              manager and no tracking pixel. No cookies are set for tracking.
            </P>

            <H>What your browser fetches from others</H>
            <P>
              The site is hosted by Vercel Inc., and its news headlines and latest figures are read from its database at Supabase, by every reader's browser, with an account or without. A request for news can name the place whose page is open. If you are signed in, it goes with your session. As with any web request, both see your IP address.
            </P>
            <P>
              To keep indicators current, the site calls the World Bank's public
              API (api.worldbank.org) from your browser. That request carries no
              account details and no identifier — only the indicator being
              fetched. As with any web request, the World Bank will see your IP
              address, as its own privacy policy describes.
            </P>
            <P>
              The same is true of the other things your browser fetches from
              outside this site, none of which is sent anything about you beyond
              the request itself: flag images from flagcdn.com and Wikimedia
              Commons; a place's history, and the record of who holds an office,
              from Wikipedia and Wikidata when a window that shows them is opened;
              the typefaces from Google Fonts; federal spending from USAspending.gov,
              when the window of a US state or county that shows it is opened; a
              disaster's map from the Global Disaster Alert and Coordination System
              when its entry is opened; and an embedded Google
              map when the Map tab of a city's or a town's window is opened. Each
              of them will see your IP address, as its own privacy policy describes.
            </P>

            <H>Signing in</H>
            <P>
              Sign-in is handled by Supabase Auth. Your password goes straight
              to it over an encrypted connection and is stored only as a hash;
              nobody at CommonSphere can read it. Emails for confirming an
              address, resetting a password or signing in with a link are sent
              by the same service. If you choose to sign in with another
              provider, such as Google, that provider shares your name and
              email with us under its own privacy policy.
            </P>

            <H>Children</H>
            <P>
              The site is not directed at children and asks for no information
              about them. An account is for people aged {MIN_ACCOUNT_AGE} or over, and the forms
              that create one ask you to confirm it. An account found to belong to
              someone younger is deleted; if you know of one, write to{" "}
              <a href={`mailto:${OPERATOR.email}`} className="underline hover:text-foreground">
                {OPERATOR.email}
              </a>
              .
            </P>

            <H>Your control</H>
            <P>
              Settings shows and edits everything in your profile, and lets
              you download a copy of your account's data or delete the
              account. Deleting it removes your profile, photo, notes, links,
              recordings, pins and watch list at once. What is kept in your browser you
              erase by clearing site data.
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
              Indicators are drawn from public sources — the World Bank, the IMF,
              the OECD, UN agencies, Eurostat, the US Census Bureau and other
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
              World Bank indicators are fetched live and carry a timestamp.
              Everything else is curated and updates when the underlying figures
              are revised, not continuously. A year label on a figure is the
              year that figure refers to, which is often behind today's date
              because official statistics are published in arrears.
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
              Automated testing with axe-core {AUDIT.tool} against WCAG 2.1 A
              and AA rules, run over the main pages in both light and dark
              themes on {AUDIT.date}. Automated tools catch only part of the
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
              deficiency. Interactive controls carry accessible names, and the
              interface is operable with a keyboard.
            </P>

            <H>Feedback</H>
            <P>
              If something is unusable with a screen reader, a keyboard or at
              high zoom, that is a defect worth reporting — including the page
              and the assistive technology in use. Reports about accessibility
              are treated as bugs, not requests.
            </P>
          </Section>

          {/* ── GDPR ── */}
          <Section
            id="gdpr"
            icon={<Database size={18} weight="fill" />}
            title="Your Rights (GDPR)"
          >
            <P>
              Where the General Data Protection Regulation applies, these are
              the rights it gives you and how they work here.
            </P>

            <H>What personal data is processed</H>
            <P>
              Without an account: only the IP address that comes with each web
              request, which the hosts listed above see — what you enter stays in
              your browser. With an account: your email address, password hash,
              display name, username, avatar colour and photo, notes, note
              links, voice recordings, pins, watch list and email-digest
              choice, plus the technical records the
              sign-in service keeps to run sessions (such as the time of your
              last sign-in and the IP address a session came from).
            </P>

            <H>Legal basis</H>
            <P>
              Account data is processed to provide the account you asked for
              (performance of a contract), and you can end that at any time
              by deleting the account. Preferences such as theme are strictly
              necessary for the interface you requested. No processing is
              carried out for marketing, profiling or automated
              decision-making — none of those happen here.
            </P>

            <H>Who else is involved</H>
            <P>
              Supabase processes account data on our behalf, as the provider
              of the database, file storage, sign-in and email service. The
              Vercel hosts the site. The World Bank, and the others listed under
              "What your browser fetches from others", receive your IP address
              when your browser fetches from them, as any web request implies.
              If you sign in through another provider, it handles that step
              under its own privacy notice.
            </P>

            <H>Retention</H>
            <P>
              Account data is kept until you delete it or the account.
              Deleting a note removes it and its recording; deleting the
              account removes everything tied to it. Data kept in your
              browser stays there until you clear it.
            </P>

            <H>Your rights</H>
            <P>
              You have the right to access your data, correct it, erase it,
              restrict or object to its processing, and to data portability.
              You can exercise most of these yourself: Settings shows and
              edits your profile, downloads a copy of your account's data as a
              file, and deletes the account; clearing site data in your
              browser erases what is kept there. You also have the right to
              lodge a complaint with your national supervisory authority.
            </P>

            <H>Transfers outside the EEA</H>
            <P>
              Account data is stored in the region chosen for the site's
              Supabase project, which may be outside the EEA. Requests to the
              World Bank's API reach servers outside the EEA and carry your IP
              address.
            </P>

            <H>The data controller</H>
            <P>
              {OPERATOR.name}, {OPERATOR.place}. For any privacy request, write to{" "}
              <a href={`mailto:${OPERATOR.email}`} className="underline hover:text-foreground">
                {OPERATOR.email}
              </a>
              .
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
