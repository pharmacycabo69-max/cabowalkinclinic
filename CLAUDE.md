# Cabo Walk-In Clinic — project rules

Static site (HTML + Vercel serverless `api/`), deployed by Vercel from `main` of the **public** GitHub repo `pharmacycabo69-max/cabowalkinclinic`. Pushing `main` = publishing to production.

This domain is the institutional brand for **general medicine**: walk-in clinic, house calls, video visits, diagnostics coordination (V6, 2026-11-26).

## Source of truth
- Prompt V6 (2026-11-26) > V4 > V3.1. Owner-confirmed data wins. Unresolved conflicts stay unpublished.
- **Master catalog: `api/_catalog.json`** (prices, payment mode, groups). Checkout, `/api/request` and the wizard read it; after any change run `node tools/catalog.mjs`. Never put internal costs or margins in it (public repo).

## Hard rules
- Never push to `main` or deploy without explicit owner approval. Work on a `dev/*` branch.
- Prices (V12): video $59, clinic $99, house call $189, IV $159 standard / $169 others, Total Wellness IV $189 (public, request only), NAD+ $279; group IV $119 per person (see V12); nursing, lab, X-ray, specialists by quote. USD, tax included. Never change charges without owner approval.
- Payments (V6 §13): clinic visits never require prepayment; deposit 50% (100% prepared behind `PAYMENT_FULL_APPROVED`, off); **video consultations are never charged with Stripe** (telemedicine prohibited for MX accounts); quotes never charged online. Amounts only server-side.
- Hours (owner 2026-11-29): clinic 9:00–23:00 daily. After-hours (23:00–09:00) by appointment, subject to doctor confirmation. Google Business Profile must match. "24/7" only for **online requests** ("We receive online requests 24/7"), never for care. No "immediate" or arrival-time promises.
- Requests: every request gets a folio; say "received, pending confirmation" only when it was stored or a team channel accepted it.
- Insurance: US and Canada insurance **subject to verification**. Never promise coverage, direct billing or reimbursement. Never ask for policy documents in public forms, URLs or analytics.
- **Aesthetic medicine is retired from this brand** (V6 §3): `/aesthetic-medicine-cabo/` answers 410; no aesthetics content, links, schema or Ads. Do not redirect it to unrelated pages.
- Team (V6 §8): Dr. Kevin González Adame (operating physician, IPN, 14796516); Dra. Myriam Palacios (Xochicalco, 11664989, availability confirmed when booking); Dra. Rosibel Núñez Rojo (responsable sanitaria, UAG, 7408277 — shown on /about/ and the legal footer only, pending official document and visibility authorization). Lic. Jenifer Arciga is a Licenciada, not a medical specialist. **Luis Camacho: no title published until verified.**
- Radiology (V6 §9): coordination with external licensed collaborators; never "our X-ray room"; portable X-ray only on request and after provider confirmation; no CT/MRI/ultrasound until formally confirmed; no specific studies or prices until the provider validates them. Lab: only confirmed tests, quote-based.
- No COFEPRIS certification claims or official seals. Show the aviso de funcionamiento number only.
- Privacy (V6 §21): never send notes, symptoms, results, the service name or chat topics to Stripe, analytics or ad platforms (`track.v4.js`). Since 2026-12-07 (owner) the customer's name and phone are not sent to Stripe either: checkout seals them in the register and the webhook reads them by folio for the team email and QuickTurno. No enhanced conversions, offline imports, remarketing or customer lists. Internal WhatsApp notices carry the folio only.
- `/assets/` is cached for a year (immutable). Change a file's **name** (`.vN`) whenever you change its content, and update every page that references it. Keep the previous version file for cached pages.
- `_drafts/`, `docs/`, `tools/` and `CLAUDE.md` are excluded from deploy. The repo is public: confidential documents go to `.private/` (git-excluded), never to `docs/`.
- No pharmacy catalog, medication catalog or locations content on this site.
- Windows: legacy files have `?` in their names; the checkout skips them (skip-worktree / sparse). Never commit their deletion; if the index loses them, re-add with `git -c core.protectNTFS=false update-index --add --cacheinfo` and mark `--skip-worktree`.

## Workflow
- Header/footer/mobile bar: `node tools/chrome.mjs`. Ads landings: `node tools/landing.mjs` (data in `tools/landings.data.mjs`). Wizard catalog: `node tools/catalog.mjs`.
- Before any commit: `node tools/test.mjs` must pass. Integrations in tests are simulated; never call a mocked check "verified".
- Docs: `docs/V6_*.md` (architecture, tests, Ads/SEO, release/rollback, URL inventory). Owner decisions: `.private/v6/INFORME_EJECUTIVO_V6.md`.

## V8 (2026-11-29)
- Google Ads account 811-055-6846 is suspended for "Unauthorized pharmacies". Never add pharmacy, prescription, refill or medication-delivery content to this domain; legacy pharmacy URLs answer 410 (`tools/legacy-urls.mjs`). Never create a new Ads account to get around the suspension.
- Search Console: domain property verified (two owner accounts, DNS TXT in Vercel DNS — never delete those TXT records). Legacy WordPress URLs: 308 only to a real equivalent service page, 410 for pharmacy/unoffered services.

## V9 (2026-11-29)
- Root cause of the Ads suspension: the same Ads account advertised pharmacy sites (other brands) without Google pharmacy certification. Never advertise pharmacies from the clinic's Ads account. Appeal text lives in `.private/` and needs owner approval before sending.
- A site-wide Search Console removal (requested 2026-10-16) hid the domain; it was cancelled 2026-11-29. Never request prefix removals of the whole domain.
- Preview has no access to the production register (Upstash `cwc-requests` is connected to Production only). Preview requests fall back to email/503 by design. Do not reconnect production data to Preview.
- Google Business Profile: hours 9:00–23:00 daily (owner-approved); website https://www.cabowalkinclinic.com/ saved in the panel. Check the public Maps listing before calling it published.
- The domain has no MX records (no inbound email). Planned: Google Workspace Business Starter, 1 licence (admin@) plus free aliases; owner signs up and pays.
- Owner decisions and the single executive report: `.private/v11/INFORME_V11.md` (supersedes V9/V10).

## V10 (2026-11-29)
- Google Maps public listing shows the website and 9:00–23:00 hours (verified).
- A suspended Ads account cannot be edited; pharmacy campaigns are paused/disapproved. The appeal must state the pharmacy history truthfully.
- Internal WhatsApp notices (UltraMsg) currently fail; email is the working team channel. Do not claim WhatsApp delivery.
- Legacy WordPress files that expose personal data must be removed from the repo.

## V11 (2026-11-29)
- Legacy WordPress shortlinks `/?p=ID` 308 to the equivalent page (`node tools/wp-shortlinks.mjs --apply`, `has` query rules on `/`). Never send them to the home page. Tests ignore `has` redirects when checking `/`.
- After-hours copy: never "any hour" or "at your door any hour"; say "by appointment, confirmed by a doctor". No pharmacy mentions anywhere, including FAQs and schema.
- Do not privatize the GitHub repo without the owner's choice: Axel is not a Vercel team member, so on a private repo his commits would need manual authorization or a paid seat.
- Future Ads copy must use the current site prices ($99 clinic, $189 house call, $159/$169 IV). Old ads said "From $200" and "from $149".

## V12 (2026-12-01)
- **Group IV policy (owner-approved):** $119 per person when 6+ people choose eligible drips (any mix, Total Wellness included); NAD+ always $279 and never counts toward the 6. Clinic, hotel, villa, yacht. No stacked discounts, no invented travel fees; extraordinary costs disclosed and accepted before payment. Never promise hotel access; refund services not provided if access is denied.
- **Group flow:** the client gets a server quote and folio (`/api/request`, `service:"iv-group"`), nothing is charged. The team opens the signed link in its email (`/api/group-deposit`), ticks access/staff/supplies/capacity, and only then a single 50% Stripe deposit link is created (idempotent, 23 h, amounts re-priced server-side, no drip names in Stripe). Kill switch: env `GROUP_DEPOSIT=off`. Individual payments unchanged.
- **Single price source** stays `api/_catalog.json` (`groupIv` block). After any change: `node tools/catalog.mjs` (wizard `book.v12.js`), `node tools/iv.mjs` (IV catalog widget `assets/iv/iv.v1.js` and the pages `/iv-therapy/`, `/group-iv-therapy-los-cabos/`, `/es/sueros-iv-cabo/`, `/es/sueros-iv-para-grupos-cabo/`), `node tools/chrome.mjs`, then `node tools/test.mjs`.
- Generators must use **function replacements** in `String.replace` (prices like "$119" are read as `$1` back-references otherwise).
- `/group-iv-therapy-los-cabos/` is a live page again; bachelorette/bachelor/wedding/corporate group URLs and `/?p=` 978, 897, 899, 901, 946 redirect to it. Re-running `node tools/wp-shortlinks.mjs --apply` would undo this: check the diff first.
- IV images are AI illustrations, labelled "Illustration"; replace with real, authorised photos. IV copy: no medical outcome claims; pending medical review.
- B2B form (`/hotel-concierge-medical-partnerships/`) carries `utm_source` from `?ref=` for partner/QR links; team emails show "Source:". Never publish partnerships, commissions or exclusivity that are not signed.
- **Daily summary** (`/api/reconcile`, cron 15:00 UTC) is emailed every day: KPIs for 1 and 30 days (Stripe-confirmed collected vs booked value, balance, individual vs group, refunds, sources) plus pending folios. Test folios (service `test*`, `utm_source` containing "test", or name with PRUEBA/TEST/NO ATENDER) are excluded. A request without payment is never a sale. Label every production test that way.
- Internal WhatsApp (UltraMsg) instance is **stopped for non-payment** (API answer, 2026-12-01). Email is the only working team channel. No CRM webhook is configured.
- Performance: compare with the same tool and conditions (A/B on one machine or PageSpeed Insights); the local lab tool `tools/perf.mjs` varies with machine load. PSI mobile 2026-12-01: home 99/96/100/100, group page 99/97/100/100.
- Owner decisions and the single executive report: `.private/v12/INFORME_V12.md` (supersedes V11).

## V12.1 (2026-12-02)
- **Publish = push `main` only** (`git push origin HEAD:refs/heads/main`). Pushing `dev/*` with the same sha made Vercel build it as Preview; if that happens, `vercel promote <dpl> --yes`. Recovery point: tag `pre-v12.1` (cf712e3).
- **Team folio page** `/api/folio?ref&sig` (HMAC link in team emails only): status, booked/collected/balance, Stripe fee/net, notification evidence and email delivery event, attention state + initials (`confirmed, completed, cancelled, no_show, not_suitable, test`). Saving a state never charges, refunds or messages anyone; no clinical details.
- One payable deposit link per folio (an open previous session is expired first); a second payment or an amount mismatch is flagged in the webhook, never overwritten.
- Daily summary (cron `0 15 * * *` = 08:00 Mazatlán): channel check (read-only), Stripe verification of paid folios, pending folios with folio links, team-email delivery from Resend events. Manual run: `MSYS_NO_PATHCONV=1 vercel crons run /api/reconcile` (it emails the team: label it and do it once).
- Verified 2026-12-02: UltraMsg answers "instance Stopped due to non-payment" (HTTP 404); Resend domain verified, sender reservas@, **no Reply-To** (env `NOTIFY_REPLY_TO` supported; root domain has no MX, so client emails ask to reply on WhatsApp); CRM webhook not configured (QuickTurno is); Stripe key is restricted (`/v1/account` 403), settlement in MXN.
- Refund policy EN + `/es/politica-de-reembolso/` from `node tools/refund.mjs` (then `node tools/chrome.mjs`). Group rules there: free request, deposit only after access/staff/supplies/capacity, assessment on the day before each IV, access-denied refund, participant changes reviewed in writing, **no automatic penalties** (owner policy for partial cancellation/unfit participant still pending).
- Assets: `assets/iv/iv.v2.js|css` (from `tools/iv.mjs`), `assets/book/book.v13.js` (from `tools/catalog.mjs`). v1/v12 files kept for cached pages.
- Claims: no CT/MRI/ultrasound, no "partner hospital" (no signed agreement), no "free assessment". `/x-ray-imaging-cabo/` 308 → `/radiology-x-ray-cabo-san-lucas/`. Video visits: never "pay a deposit".
- All generators use function replacements (landing.mjs and chrome.mjs fixed; three meta descriptions had been corrupted by `$1`).
- Report: `.private/v12.1/INFORME_V12.1.md` (supersedes V12).

## V12.2 (2026-12-02)
- **Team pages need a staff session** (P0): `/api/folio` and `/api/group-deposit` require the signed link AND a session from `/api/staff` (one-time email link, 15 min; `__Host-cwc_staff` HttpOnly 12 h; hashed tokens; CSRF on every POST; 5 links/h per address; `safeNext` allows only team pages). Authorized addresses: env `STAFF_EMAILS`, else `NOTIFY_EMAIL`. Never weaken this or add a link-only bypass.
- Team inbox `/api/staff`: open / closed / all, "no response yet" red after 2 h. Per folio: responsible (staff only), contact log (channel + result, no free text), states in `api/_lib/folio.js` (`ATTENTION`, `OPEN_STATES`, `CLOSED_STATES`). Every change logged with the staff address; payment status never overwritten; nothing charges, refunds or messages patients.
- Store has `take` (GETDEL) and `del`. Team pages share `api/_lib/teamui.js` (no-store, noindex, CSP `default-src 'none'`, DENY frames).
- Daily summary adds 7-vs-7 and 30-vs-30 comparisons (`compareText` in `api/_lib/kpi.js`; KPI windows are `[now-days, now]`).
- Legacy 404s from Search Console are reviewed by hand; `tools/legacy-urls.mjs` regex fixed ("nad" matched "canadian"). Guides without an equivalent page stay 404.
- Email DNS: root has no MX and no DMARC; Resend sends from `send.` (own MX/SPF) + DKIM `resend._domainkey`. Adding root MX for a mailbox/forwarder does not affect Resend. Do not change DNS without owner approval.
- WhatsApp: the customer bot on +52 624 226 1023 must never be disconnected; an official Cloud API notice channel needs a different number. UltraMsg is used only by this clinic (stopped for non-payment).
- Cabo Bay Medical is NOT the owner's (D18); it publishes Dra. Myriam Palacios's licence number. Do not attribute anything to anyone without evidence.
- PSI public API has a small daily quota; use pagespeed.web.dev for comparable runs. `/book/` showed CLS 0.904 in PSI twice (not reproducible locally): open item.
- Report: `.private/v12.2/INFORME_V12.2.md` (supersedes V12.1) + `KIT_B2B_Y_GBP.md`. Group-policy drafts there are NOT approved: do not publish them.

## V13 (2026-12-02)
- Restore point: tag `pre-v13` (c21587f).
- **Phone layout:** the EN header overflowed 12px at 360px, which zoomed the mobile page out. PSI showed this as CLS 0.904 on `/book/`. After the fix `/book/` measured 94 with CLS 0, twice. CSS parts now end with `assets/shared/site.v5.css`, built by `chrome.mjs` into `cwc.5a59f15c9b.css` (the previous bundle is kept). Test guard: header and one-column grids (`.bk-grid`, `.split2`) never widen the page.
- **Generator order:** `node tools/landing.mjs` → `node tools/iv.mjs` → `node tools/chrome.mjs` → `node tools/sitemap.mjs` → `node tools/test.mjs` (sitemap step added in V13.2). `landing.mjs` alone rewrites `/iv-therapy/` with stale data and drops the sticky-bar icons. `iv.mjs` alone leaves the ES header half-done. `chrome.mjs` adds blank lines before the CSS link on `/book/` and `/es/reservar/`; remove them before committing.
- `landing.mjs` keeps the FAQPage JSON-LD equal to the visible FAQs (Python-style JSON).
- **Google rating:** show it exactly as on the public Maps listing (2026-12-02: 4.8 from 44 reviews). The test holds `RATING`/`COUNT`; update both when the listing changes. No self-published rating schema.
- `/home-doctor/`: title "Home Doctor in Cabo San Lucas | Hotel & House Calls", H1 "English-Speaking Doctors at Your Hotel or Home in Cabo".
- `/iv-therapy/`: title "IV Therapy Cabo San Lucas | Mobile IV Drips & Group Services". No drip durations (the "45–60 minutes" was unconfirmed and was removed).
- Group pages show examples (6/10/15/20 × $119 per person, plus deposit) and 7 audience sections inside the page. A guard requires "$119" to always read as a per-person price.
- **Indexing:** Google kept some WordPress-era **apex** URLs (`https://cabowalkinclinic.com/...`, last crawled Aug 2026) as canonical: group IV, hangover IV, cruise port. The apex → www 308 is correct. Indexing was requested once on 2026-12-03 for the 3 apex URLs and for www `/group-iv-therapy-los-cabos/` (still "Duplicate, Google chose a different canonical" that day). Do not re-request: check the result in URL inspection after about a week. Legacy WP sitemap paths 308 to `/sitemap.xml`. Update `sitemap.xml` lastmod by hand for real content changes.
- Old Ads display paths `/doctor-hotel/cabo`, `/iv/therapy`, `/video/doctor` 308 to their service pages. The old ad copy still says "House Call From $200": never reuse it.
- **GBP:** the profile is managed from the owner's second Google account (primary owner) plus one administrator, "Empresas McCoy" (confirmed by the owner on 2026-12-03 as the owner's own admin: keep it). Category "Clínica"; second phone 624 267 3177 listed (owner to confirm); holiday hours Dec 24, Dec 25 and Jan 1: open 9:00–23:00 (owner, 2026-12-03).
- **Staff access:** neither owner Google account is in NOTIFY_EMAIL/STAFF_EMAILS (real test 2026-12-02: no login token created). Adding an address to `STAFF_EMAILS` is a permission change that needs owner approval.
- Competitors: ivtherapycabo.com has had an expired TLS certificate since Feb 2024. getwellclinics.mx promises 24/7, "30 min" and direct billing; do not match those claims. No evidence that any competitor domain belongs to the owner.
- Daily summary: conversion by source (requests with a Stripe-confirmed payment).
- Report: `.private/v13/INFORME_V13.md` (supersedes V12.2).

## V13.1 (2026-12-03) — organic search for IV therapy and home doctor
- Restore point: tag `pre-v13.1` (0f53227). Report: `.private/v13.1/SEO_GROWTH_V13_1.md` (baseline positions, competitors, follow-up at 7/14/30/60/90 days). Goal Top 3, never promised.
- **One URL per intent** (no keyword-variant pages): IV / mobile IV / IV hydration → `/iv-therapy/`; group → `/group-iv-therapy-los-cabos/`; hangover → `/hangover-iv-drip-cabo-san-lucas/`; SJD IV → `/iv-therapy-san-jose-del-cabo/`; home / hotel / house-call / mobile doctor → `/home-doctor/`; English-speaking → `/english-speaking-doctor-cabo-san-lucas/`; ES: `/es/sueros-iv-cabo/`, `/es/medico-a-domicilio-cabo-san-lucas/`. Legacy WP URLs 308 to these.
- (Superseded by V16 for /iv-therapy/ and /home-doctor/.) Owner titles/H1 (tests guard them): `/iv-therapy/` "IV Therapy in Cabo San Lucas | Mobile IV Drips & Hydration", H1 "IV Therapy in Cabo San Lucas – Clinic, Hotel & Villa Visits"; `/home-doctor/` "Home Doctor in Cabo San Lucas | Hotel & House Calls – $189", H1 "Home Doctor Visits in Cabo San Lucas – English-Speaking Doctors". Sections `ivw-t`/`ivg-t`/`ivs-t` and `hl-t`/`rl-t` live in `tools/landings.data.mjs` (`extra`).
- Video page never says a deposit is paid online.
- **Attribution:** `assets/shared/track.v5.js` (v4 kept). Without UTM/click id it stores only the referrer class: `organic/google|bing|duckduckgo|yahoo`, `ai/<assistant host>`, `referral/<host>`; none = `direct` (was "direct/organic"). Never the full referrer, never sent to ad platforms. Daily summary shows organic / AI / referral requests and paid.
- Indexing quota is shared per property per day. 2026-12-03: 4 requests used (3 apex + www group page); `/iv-therapy/` and `/home-doctor/` were refused for quota on 2026-12-03 and requested once each on 2026-12-04 (accepted). Do not re-request unless the page changes substantially.
- PSI mobile is noisy on `/iv-therapy/` (90, 91, 100 the same day; LCP = lead paragraph). Run 2–3 times before acting; local A/B showed no regression.
- **GBP services (2026-12-03):** pharmacy delivery service deleted; "24/7" removed from house-call and video services; X-ray without CT/MRI; walk-in, house call, mobile IV and video carry approved USD prices. IV services cleaned up on 2026-12-04 (owner OK): only the catalog's 7 drips + NAD+, USD prices in the text, no MXN price, ingredients, durations or "same-day"; non-catalog drips deleted. Originals in `.private/v13.1/GBP_IV_ORIGINALES_2026-12-04.md`.
- **Owner's other domains:** pharmacydoctors.com repeats this site's offer (same doctors/prices, "24/7" title, 9–5 hours) and competes for the same queries; consolidation is an owner decision in that repo. No links between pharmacy sites and the clinic (Ads history). cabowalkin.com 301s to cabobaymedical.com (not the owner's, D18) and serves the clinic's old WP slugs; ownership unverified — do not attribute or act.
- Links: only legitimate citations, partners and earned mentions (list in the report). No bought links, reviews or traffic; no link networks between the owner's brands.

## V13.2 (2026-12-04) — crawling and sitemap
- Restore point: tag `pre-v13.2` (1956c8d).
- **`sitemap.xml` is generated** by `node tools/sitemap.mjs` from the pages themselves: a page is listed only if it is indexable (no `noindex`), has a self canonical, is not taken by a `vercel.json` redirect/rewrite, and is not on `EXCLUDE` (`/thanks/`). New indexable pages appear automatically; redirected or noindexed pages drop out. Never edit `sitemap.xml` by hand.
- **lastmod = last real content change:** fingerprint of title + meta description + `<main>` (header/footer/asset names ignored), stored in `tools/sitemap.lock.json`. A changed fingerprint gets today's date (Mazatlán); new pages get the date of the commit that introduced their current content. Hreflang pairs are copied into the sitemap only when both URLs are listed.
- `node tools/test.mjs` fails if the sitemap is stale (`--check`); `--report` prints every page with the reason it is listed or skipped.
- `robots.txt`: `Allow: /`, `Disallow: /api/` (payments, requests, team pages), sitemap line. Never block pages, `/assets/` or `/images/` (Google renders with them). `/thanks/` stays crawlable with `noindex` (blocking it would hide the noindex).
- Footer "Care" column also links `/english-speaking-doctor-cabo-san-lucas/` and `/urgent-care-near-me-cabo-san-lucas/` (they had 1 internal link each).
- Without manual requests, Google discovers changes through the sitemap (resubmitted in Search Console after a deploy that adds or substantially changes pages) and internal links. The Google sitemap "ping" endpoint is retired; do not build automatic Indexing API calls (that API is only for job postings and livestreams).
- `/category/travel-health-guide/` is a thin hub: noindex since V14 (see below).

## V14 (2026-12-04) — medical domain: indexing, trust, IndexNow, privacy
- Restore point: tag `pre-v14` (d9f97be). Report: `.private/v14/INFORME_V14.md` (supersedes V13.2); unpublished guide drafts in `.private/v14/guias/` (need professional review before publishing).
- **IndexNow** (`api/indexnow.js`, cron `30 15 * * *`, CRON_SECRET): reads the live sitemap, sends only new, changed (lastmod) or removed URLs to api.indexnow.org; the first run sends the sitemap once as the baseline. State `indexnow:state`, log `indexnow:log` (last 60 runs, counts and HTTP status). Kill switch env `INDEXNOW=off`; `?dry=1` shows the diff. Public key file `/66419dc389c8b06a46ba3e1bf2901957.txt` (must stay equal to `KEY`). Accepted (200/202) is not indexed. Google does not use IndexNow; never use the Google Indexing API.
- **Ads tag privacy:** every page sets `page_location`/`page_referrer` through `cwcU()` before `gtag('config')`: only gclid/gbraid/wbraid/utm_* survive. `/thanks/?ref=<folio>` and `/book/?service=...` were reaching Google Ads before V14. New pages must copy the same snippet (test guard).
- **Copy rules (tests guard):** no "any/every hotel" (only "cannot guarantee access to any hotel"), no "we deliver it to your hotel", no "our ambulance(s)" or "we dispatch" (we coordinate with licensed providers), no arrival windows, no "Online bookings take a 50%" (deposit applies to house calls and IV; clinic visits no prepayment; video never charged online). Same-day = "often, depending on availability". JSON-LD must not contain HTML entities.
- Pueblo Bonito resorts were removed from the home page's hotel list (the owner flagged its access restrictions in V14); hotel copy says some hotels need prior authorization or do not admit outside providers. Do not list named hotels as served without the owner's confirmation.
- `/category/travel-health-guide/` is `noindex, follow` (3 impressions, position 96, no internal links, no articles); URL kept. Lift noindex only when reviewed guides are published.
- Legacy URLs: 3 more 404s with impressions now 308 to their equivalent page. Every historic URL with clicks or 10+ impressions (Sep–Oct 2026) answers 200, 308 or 410 (list in the report). 410s for pharmacy, vaccines, MRI, evacuation, dental and unconfirmed tests are deliberate: do not redirect them.
- AI and search crawlers (Googlebot, Bingbot, OAI-SearchBot, GPTBot, PerplexityBot, ClaudeBot, Applebot, CCBot...) get 200; robots.txt allows all except /api/. Blocking training crawlers is an owner decision; no llms.txt or other non-standard files.

## V14.1 (2026-12-04) — Bing, Bing Places, Apple
- **Bing Webmaster Tools:** imported from GSC by the owner (2026-12-04). The property is `https://cabowalkinclinic.com/` and covers www (URL inspection of www pages works). Verified "Imported from GSC": if GSC access is removed, Bing loses verification. The same import added the owner's pharmacy sites (cabopharmacy, cvupharmacy, pharmacycabo, rmcpharmacy, cmcpharmacycabo, pharmacydoctors, cabosurprise): never link them to the clinic. Sitemap `https://www.cabowalkinclinic.com/sitemap.xml` submitted in Bing on 2026-12-04. Do not resubmit it; IndexNow handles changes.
- Bing IndexNow history shows the old WordPress (RankMath) submissions until 2026-10-14; ours are under host www.
- **Bing AI Performance** (Copilot citations, Sep–Nov 2026): about 1K citations, mostly from old WordPress medication/pharmacy articles (generic vs brand, antibiotics, OTC medicines, buying medicine without a prescription). Those URLs now answer 410 (`legacy-urls.mjs` GONE regex extended; test guard). Clinical articles without an equivalent page stay 404 (e.g. saline vs lactated Ringer's). Never republish medication content to win those citations.
- **Bing Places:** a listing already exists (id YN3F2C07DB34564E0B) with stale data: name "Cabo Walk-In Medical Clinic, Urgent Care & Mobile Visits", closes 10 PM, description "COFEPRIS-licensed … 24/7 mobile medical concierge", website without www. The owner must claim THIS listing (Microsoft/Facebook sign-in, ideally "import from Google Business Profile") and fix it to match GBP. Never create a second listing.
- **Bing Places status (2026-12-04):**
  - Claimed (bizid a162d379-a943-496e-8145-dd0304f38ba9) and verified once by a phone call.
  - Name "Cabo Walk-In Clinic", phone +52 624 226 1023 and website www saved.
  - Changing name/phone on a verified listing sends it back to "Necesita verificación" and locks hours and description; that day only a postal PIN was offered. Edit hours and description BEFORE identity fields next time.
  - Still stale until re-verified: closes 10 PM, and the description says "COFEPRIS-licensed … 24/7 … pharmacy delivery". The replacement text is in the V14 report §17.3.
  - Do not request the postal PIN without the owner: the address has no street number.
- **Apple Maps:** no listing found for the clinic (2026-12-04, searches by name, address and "walk in clinic"). The owner creates it in Apple Business with their Apple ID, with data identical to GBP.

## Tip (owner, 2026-12-06)
- Every card payment offers an optional tip before Stripe: 0 / 10 / 15 / 20 % of the service price or a custom amount, **15 % pre-selected**. Wizard `assets/book/book.v14.js` (v13 kept for cached pages).
- The server recomputes the tip from the catalog price (`tipCents` in `api/checkout.js`; percent outside the list ignored, custom capped at the service price) and sends it as a separate Stripe line "Tip for the care team (optional)" with `metadata.tip_usd`. The tip never goes to analytics.
- The webhook keeps service money and tip apart (`pay.cents` = service, `pay.tipC` = tip); team email and daily summary show tips separately. Group deposit links (`/api/group-deposit`) have no tip yet.

## Direct pay (owner, 2026-12-07)
- House call, clinic consultation and every individual IV (NAD+ and Total Wellness included) booked online are **paid in full by card at booking**, plus the optional tip (15 % pre-selected). Catalog: top-level `depositShare: 1`; these services are `payment: "deposit"`. `PAYMENT_FULL_APPROVED` no longer exists.
- Copy: "if we cannot attend you, we refund 100%" (EN/ES, wizard, refund policy, IV pages). Walk-in patients still pay at the clinic. Video visits and quotes are never charged online.
- Group IV keeps its own 50 % deposit flow (`groupIv.depositShare: 0.5`, `/api/group-deposit`).
- Assets: wizard `assets/book/book.v15.js` (v14 kept), IV widget `assets/iv/iv.v3.js` (v2 kept).
- Pay UX (2026-12-07): wizard `book.v16.js` (v15 kept). Before Stripe it saves the booking in sessionStorage; Stripe's cancel goes to `/book/` or `/es/reservar/` `?service=&cancelled=1`, which reopens the review step with the data and a "nothing was charged" notice. Stripe asks for the phone only if the wizard did not send it; Checkout `locale` follows the page; `/thanks/?lang=es` shows Spanish. No page may still say "50% deposit" for individual services (test guard); group IV keeps its deposit wording.

## V15 (2026-12-08) — San José del Cabo (branch `dev/v15-sjd`, restore tag `pre-v15` = 7171681)
- Owner (2026-12-07): house calls and IV in San José del Cabo, including **private homes and condos**, with the same priority as Cabo San Lucas. Pages: `/english-speaking-doctor-san-jose-del-cabo/` (H1 "English-Speaking Doctor in San José del Cabo" since V16), `/iv-therapy-san-jose-del-cabo/`, and the ES pairs `/es/medico-a-domicilio-san-jose-del-cabo/`, `/es/sueros-iv-san-jose-del-cabo/` (built by `tools/es.mjs`; pairs in `chrome.mjs` PAIRS). The first screen names home, condo, hotel or villa and says the clinic is in downtown Cabo San Lucas (test section 16).
- The EN San José pages are hand-written (not from a generator). Their FAQPage JSON-LD must equal the visible FAQs.
- Running `tools/es.mjs` rewrites every ES page from stale templates (e.g. `/es/` loses the group IV row): keep only the pages you meant to change and `git checkout` the rest; `chrome.mjs` adds blank lines to many pages (revert those that only gain blank lines).
- The booking form's Location field takes a hotel and room OR a home address; access notes reach the team (request email). No structured zone or place-type field yet.
- Team emails: a full payment reads "Paid in full / Nothing to collect at the service"; only group deposits show a balance.
- Unconfirmed in San José: lab, nursing and X-ray at the patient's location, any travel charge, pediatric care. Do not announce them until the owner confirms.
- Preview deployments are SSO-protected with `X-Robots-Tag: noindex` (set by Vercel, not by the repo). Preview has no Stripe, Resend or register: booking scenarios are simulated locally against the real handlers (`.private/v15/scenarios.mjs`).
- Report: `.private/v15/INFORME_V15.md` (dashboard with fixed queries and map points).

## V16 (2026-12-08) — organic search: IV therapy and doctor house calls (branch `dev/v16-seo`, restore tag `pre-v16` = d355466)
- Titles/H1 (owner prompt V16, tests guard them): `/iv-therapy/` "Mobile IV Therapy in Cabo San Lucas | Hotel & Villa Visits", H1 "Mobile IV Therapy in Cabo San Lucas – Hotel, Villa & Clinic"; `/home-doctor/` "Hotel Doctor in Cabo San Lucas | English-Speaking House Calls", H1 "Hotel Doctor in Cabo San Lucas – English-Speaking House Calls"; `/english-speaking-doctor-san-jose-del-cabo/` "English-Speaking Doctor in San José del Cabo | Hotel Visits"; `/iv-therapy-san-jose-del-cabo/` "Mobile IV Therapy in San José del Cabo | Hotel & Villa Visits".
- Buttons say what happens: "Book a Doctor Visit · $189" (home-doctor) and "Book Mobile IV · from $159" (preselects iv-hydration; the drip can be changed with Back). Not "Check availability": the flow ends in payment, then the team confirms. The /iv-therapy/ main button used to open the full service list (data-book="").
- `/medical-concierge-cabo/` is the hotel & villa guest guide (hand-written): the 5 priority questions (resort access, front desk, price, group IV at a villa, itemized receipt) with FAQPage equal to the visible FAQs. Removed unverified claims (triage in minutes, "leading private hospital", "we have served wedding parties", physician on call, every doctor and nurse speaks English) and an AI-looking staff photo. Never put AI images of people on the site as if they were team members.
- Analytics: only the Google Ads tag (no GA4). `track.v5.js` pushes whatsapp_click, booking_start (data-book click), booking_submit (payment started) and booking_paid (/thanks/, reached only from Stripe success). Bookings by source come from the daily summary (organic/google etc.). Adding GA4 is a data-processing change: owner approval first.
- GSC 2026-12-08: www URLs had no impressions in the previous 28 days (they were on apex WordPress URLs), so 28-vs-28 page comparisons are not like for like until about 2027-01-05. Report: `.private/v16/INFORME_V16.md`.

## V17 (2026-12-08) — supporting pages for IV and house-call searches (branch `dev/v17-seo`, restore tag `pre-v17` = 1f947cd)
- Hand-written pages that link to `/iv-therapy/` and `/home-doctor/` were cleaned: titles cut off or with "Same-Day" fixed; JSON-LD mojibake (`â\u0080\u0094`) decoded on 9 pages; "arrival window" → "visit time"; generic anchors ("IV menu →", "Request a doctor →") now say where they go.
- `/hangover-iv-drip-cabo-san-lucas/` and `/jet-lag-post-flight-iv-los-cabos/` rewritten in the `/iv-therapy/` style: no ingredients, durations, "anti-nausea", popularity or outcome claims. Jet lag shows only the catalog price ($169; it said $159 in three places). `/urgent-care-near-me-cabo-san-lucas/` said "9am–5pm"; now 9 AM – 11 PM.
- Service JSON-LD (price from the catalog) on `/home-doctor/`, `/english-speaking-doctor-san-jose-del-cabo/`, `/iv-therapy-san-jose-del-cabo/` (offers equal `/iv-therapy/`).
- Test section 16b guards all of the above on every sitemap page.
- Still unreviewed clinical text (food poisoning, cruise port ship-price comparisons): needs a real clinical reviewer before further edits. Report: `.private/v17/INFORME_V17.md`.

## V18 (2026-12-10) — house calls and IV: first screen, payment wording, links (branch `dev/v18-seo`, restore tag `pre-v18` = e035384)
- Visible H1 (tests guard): `/home-doctor/` "Hotel Doctor & House Calls in Cabo San Lucas" (the V16 `<title>` stays); ES "Médico a domicilio en Cabo San Lucas: hotel, villa o casa"; `/es/sueros-iv-cabo/` title "Sueroterapia a domicilio en Los Cabos | Sueros desde $159".
- First screen on phones of the house-call pages: doctor strip (Dr. Kevin, IPN, cédula), $189, hotel subject to authorization, book; then three separate hours (online requests 24/7 / clinic 9 AM–11 PM / visits once confirmed). Options in `tools/landings.data.mjs`: `heroDoc`, `docStrip`, `hours3`, `ctaNote`, `groupOffer`, `early`. CSS part `assets/shared/site.v6.css`.
- Individual payment wording: never "50%" or "confirmed by the team first" for single drips (the IV compare table said 50%; now `assets/iv/iv.v5.js`, v4 kept). 50% is for group IV only. Test section 16c.
- ES pages: booking links go to `/es/reservar/`, never `/book/`. `/es/medico-a-domicilio-cabo-san-lucas/` is hand-written now (do not let `tools/es.mjs` overwrite it); `/es/sueros-iv-cabo/` is built by `tools/iv.mjs`.
- `chrome.mjs` normalizes CRLF and collapses blank lines in `<head>`; the old "revert pages that only gain blank lines" step is no longer needed.
- No published rule for an individual IV refused at the screening, and no confirmed San José or yacht transfer charge: owner decisions, do not invent them. Report: `.private/v18/INFORME_V18.md`.

## V19 + V20 (2026-12-10) — three mobile entries and IV catalog (branch `dev/v19-mobile`, restore tag `pre-v19` = d083460)
- **Generator order:** `landing.mjs` → `doctor.mjs` → `iv.mjs` → (`refund.mjs`) → `chrome.mjs` → `sitemap.mjs` → `test.mjs`; `catalog.mjs` after a catalog change. `doctor.mjs` owns `/home-doctor/` and its ES pair; `iv.mjs` owns `/iv-therapy/`, the ES catalog, the group pages and the 8 English IV detail pages. Both were removed from `landings.data.mjs`. Never run `es.mjs`.
- **IV detail pages** (copy: `tools/drips.data.mjs`; one per catalog IV, EN only): hydration, athletic-recovery, glow, total-wellness and nad-plus live under `/iv-therapy/`; recovery = `/hangover-iv-drip-cabo-san-lucas/`; immune = `/immune-boost-iv-drip-los-cabos/`; post-flight = `/jet-lag-post-flight-iv-los-cabos/`. Do not hand-edit these pages. Old WordPress IV URLs 308 to the matching detail page.
- (V20 named `iv-athletic` "Muscle & Athletic Recovery IV"; V21 reverted it.)
- **Glutathione:** no formula is confirmed. Never write "Contains glutathione" until the medical team confirms it in writing; then set `glutathione: true` in `tools/iv.data.mjs` (chip and badge change by themselves). No glutathione add-on exists.
- Catalog selector: need chips + hotel/clinic place, kept in `sessionStorage.cwc_iv`; the wizard opens with the same place. Yachts go to a WhatsApp quote, never to payment. `iv_filter` event carries no choice.
- **Landing page of a booking:** `sessionStorage.cwc_entry` (path only) goes to our own register (`src.entry`); the daily summary shows paid/requests by landing page and product. Never sent to analytics or ads.
- Phone: one navy booking colour; the sticky bar appears only when no booking button is on screen (`site.v5.js`, `site.v7.css`).
- Refund copy everywhere: 100% if cancelled 24 h before, the hotel denies access, or we cannot attend. `/thanks/` says "payment received, not confirmed yet".
- The clinic facade photos on Google are AI-made (C2PA metadata) and show the wrong hours: do not use them as real photos.
- Simulation harness (local only): `.private/v19/server.cjs` (real API handlers, fake Stripe/Resend) + `e2e.mjs`.

## V21 (2026-12-10) — IV catalog with photos and eight rebuilt detail pages (branch `dev/v19-mobile`, restore tag `pre-v21`)
- `/iv-therapy/` first screen: H1 "Mobile IV Therapy in Cabo San Lucas", coverage, "From $159 USD", "Explore IV drips", "Groups of 6+" as a link. Filters: All IVs / After a flight / After a night out / After sports / Wellness (`NEEDS` in `tools/drips.data.mjs`). Photo and name of each card link to its detail page. Compare works on phones.
- Detail page order (tests guard): name, photo, price, place / why / What's in this IV? / What's included in your visit? / book / 2–3 own questions / related. ES details stay inside the ES catalog.
- **Ingredients:** no approved clinical sheet exists. Publish only "IV fluids", "electrolytes", "vitamins", "NAD+" or "the physician confirms". Never say "approved by our medical team". When two drips have the same published ingredients the compare table says so.
- **Glutathione** is an information request (WhatsApp); it never leads to the Glow checkout. `/glutathione-beauty-iv-cabo-san-lucas/` 308 → `/iv-therapy/`. This replaces the V20 glutathione chip.
- `iv-athletic` is "IV Athletic Recovery" again (the live name); "muscle recovery" is only in the title, H1 and copy. This replaces the V20 rename.
- Photos: `images/iv/photo/` (8 Unsplash ambience photos, owner-approved download, no people shown as team). The old AI drip images are no longer used. Widget files `assets/iv/iv.v7.js`, `iv.v4.css`.
- Group counter shows total / 50% deposit / balance ($714 / $357 / $357); the deposit is still charged only after the team confirms.
- Landing page of a booking (V19 `src.entry`) is stored only with env `LANDING_STATS=on`. Off: it ties a page such as the hangover one to a patient, so it needs the owner's OK.
- Report and internal formula register: `.private/v21/`.

## V22 (2026-12-10) — new home page (branch `dev/v22-home`, restore tag `pre-v22` = 045d190; published 2026-12-10 with the owner's approval)
- The first screen of `/` and `/es/` comes from `node tools/home.mjs` (run it before `chrome.mjs`): H1, the question, three rows (hotel/home doctor, clinic with a separate Get directions link, IV catalog) and two quote buttons. Prices are read from `api/_catalog.json`. Its styles are inline in both homes (`<style id="hs-css">`), so no shared CSS changed. The rest of both pages is hand-written.
- Rows use the wizard's `data-book` keys (`home-doctor`, `clinic-consult`, `xray`, `lab`); the IV row goes to `#iv-menu` of `/iv-therapy/` and `/es/sueros-iv-cabo/`. Test guards compare every row with the catalog.
- On phones the home hides the top strip, the sticky bar and the WhatsApp bubble; the language link is in the header (`.hdr-lang`, only on the two homes).
- `images/clinic-interior.jpg` looks AI-generated: do not present it as the clinic. The home uses Dr. Kevin's portrait until the owner sends a real clinic photo.

## V23 (2026-12-10) — home IV button, hotel-doctor page, reviews, local SEO (branch `dev/v23-seo-diseno`, restore tag `pre-v23` = de5e0d2)
- Home (`tools/home.mjs`): the IV row is solid blue `#1c5f9b` with "View IV drips & prices" / "Ver sueros IV y precios"; order and destinations unchanged. It also writes the meta descriptions and the reviews block of `/` and `/es/`.
- Reviews: one set in `tools/reviews.mjs` (style `tools/reviews.css`, arrows `assets/shared/reviews.v1.js`), used by both homes and both hotel-doctor pages. Only reviews read on the public Maps listing (checked 2026-12-10), no dates, no autoplay; Spanish shows Google's translation and says so. Do not bring back "Christina V." or "Lorenzo V." (not found on the listing), and do not quote reviews that name doctors who are not published on the site.
- Hotel-doctor pages: booking card with photo, language, price and "Choose date & time"; style in `tools/doctor.css`, inlined by `doctor.mjs`, which now also writes the meta description.
- `/iv-therapy/` title: "IV Therapy in Cabo San Lucas | Drips, Prices & Hotel Visits" (supersedes V16/V21; H1 unchanged).
- `landing.mjs` always writes, whatever flag it gets. Re-run the generator order after it.

## V24 (2026-12-10) — SEO with real Search Console data, patient safety copy (branch `dev/v24-seo`, restore tag `pre-v24` = 45a1788)
- Search Console, 28 days to 2026-12-08: 45 clicks, 1,870 impressions, position 11.8. The www pages started to show about 2026-12-01; before that the site was hidden (removal request). Compare from that date on. Only 6 external links (doctosan.com, zonacomercial.com.mx, clinicascerca.com).
- `/urgent-care-near-me-cabo-san-lucas/` is now built by `tools/landing.mjs` (title "Urgent Care in Cabo San Lucas | Walk-In Clinic Visit $99"). Never compare us with an ER or a ship (faster, cheaper): unsupported.
- `/emergency-care-cabo/`: always 911 first. Never write "call us first" next to emergency symptoms (test guard). The rest of that page and `/ambulance-medical-transport-cabo/` (air ambulance, costs) is unverified and needs the owner and a clinical reviewer.
- `/medical-concierge-cabo/` is the "concierge doctor" page for guests (linked from the footer, hotel doctor and the hotels page); `/hotel-concierge-medical-partnerships/` is for hotels only.
- `/es/clinica-medica-cabo-san-lucas/` targets "consultorio médico"; `/es/` keeps "clínica médica". "Renovación de recetas" was removed from it (V8 rule).
- 2026-12-10: sitemap resubmitted (56 pages), IndexNow triggered; manual indexing requests refused (daily quota).

## V25 (2026-12-11) — IV catalog photos with the brand (branch `dev/v25-iv-fotos`, restore tag `pre-v25` = a8b9480)
- Owner sent 8 branded IV pictures (AI illustrations: IV bag with the drip name, terrace facing the Arch). Used for the 7 catalog drips that match; **Energy & B12 and Myers' Cocktail are not in the catalog: their pictures are not used.** Immune Support had none: a variant of the Hydration picture with an "Immune Support" label was made. Sources in `.private/v25/src/`; built by `.private/v25/make.mjs` into `images/iv/photo/brand/<name>-480|960.webp` (square 960×960). The V21 Unsplash photos stay for cached pages.
- Every branded picture carries an "Illustration"/"Ilustración" label (test guard). They do not show our clinic, team or a real formula; never present them as real photos.
- Catalog cards: 2 per row on phones (from 320 px), 3 from 700 px, 4 from 1100 px; square photos; blue booking button `#1c5f9b`. Assets `assets/iv/iv.v5.css` and `iv.v8.js` (v4/v7 kept).
- `/iv-therapy/` title "IV Therapy & IV Drips in Cabo San Lucas | Prices & Hotel Visits"; FAQs "Is an IV drip the same as IV therapy?" and "IV hydration near me". Detail page titles show the catalog price (test: price in a title equals the catalog).
- Switching branches in the dev worktree drops the two legacy `?` files from the index: re-add them (`update-index --add --cacheinfo`, `--skip-worktree`) before every commit and check `git diff --cached --name-status` has no `D`.

## V26 (2026-12-11) — titles for the niches (branch `dev/v26-seo`)
- `/home-doctor/` had no "home doctor" text: title "Home & Hotel Doctor in Cabo San Lucas | House Calls in English", H1 "Home & Hotel Doctor in Cabo San Lucas", FAQ "Is a home doctor the same as a hotel doctor or a house call?". `/lab-tests/` title "Lab Tests in Cabo San Lucas | Blood Work at Hotel or Clinic". `/english-speaking-doctor-san-jose-del-cabo/` title ends "Home & Hotel Visits". `/iv-therapy/` FAQ "Can I get IV therapy at my hotel or villa?".

## V27 (2026-12-11) — home in the owner-approved design (branch `dev/v27-home`, restore tag `pre-v27` = e45e06f)
- `/` and `/es/` come from `node tools/home.mjs` (styles `tools/home.css`, inlined): hero "Medical Care in Los Cabos" / "Atención médica en Los Cabos" over the Arch; three photo cards (hotel/home doctor, clinic, IV), X-ray and lab quotes, video link ($59, never charged online), trust strip (licensed doctors, USD prices, insurance **subject to verification**), Google rating, address, and a phone bar (Call / WhatsApp / Book Now). Then generated sections: why us, IV treatments (catalog prices, EN links to the detail pages), care at your hotel, contact & location (`id="location"`). Hand-written sections are kept and only reordered (`ORDER` in home.mjs).
- Hero photo: Dr. Kevin's **real** portrait with the studio background removed (`images/team/dr-kevin-cutout-*.webp`, made by `.private/v27/cut.mjs`), named with his cédula. Card photos: resort aerial (no hotel named) and downtown Cabo San Lucas marina (labelled "Downtown Cabo San Lucas"; it is not the clinic). The IV card uses a branded illustration labelled "Illustration". The clinic facade photo in `wp-content/uploads/2026/05/0C1597E6...webp` is AI-made (garbled text, wrong hours): never use it as real.
- The owner's reference mock-up showed claims we do not publish: "Same-Day Service", "Fast Response ≈60–90 min", "International Insurance Accepted", "4.9/5, 500+ reviews", AI doctors. Test guards block them in the first block.
- Title EN "Cabo Walk-In Clinic | Doctors & IV Therapy in Cabo San Lucas" (owner proposal adjusted to keep the city); ES title unchanged (V24).
- A brand line under the logo ("Doctors · IV Therapy · Diagnostics") shows on the two homes only (CSS `::after`, not in the shared header).

## V28 (2026-12-14) — owner V6: Clara, one-tap booking, honest measurement (branch `dev/v28-v6`, restore tag `pre-v28` = 072642c)
- **/thanks/ is verified by the server.** Stripe returns to `/thanks/?ref=<folio>&sid={CHECKOUT_SESSION_ID}` (checkout and group deposit). The page asks `/api/pay-status` (read-only, no-store, 60 calls/h per folio, answers only `paid|pending|unknown`) and shows "payment received" only when the register holds that session as paid by the signed webhook. `booking_paid` fires once per folio (localStorage `cwc_paid_refs`), never from the route. Never visit /thanks/ in production as a test.
- `assets/shared/track.v6.js` (v5 kept): QA mode on any host other than www or with `?cwc_qa=1` (dataLayer only, nothing to gtag/fbq). LABELS stay empty until the owner gives real conversion labels; do not remove AW-16881895258.
- **Maps links by intent** (`tools/maps.mjs`, applied by `chrome.mjs`): directions → `google.com/maps/dir/…destination_place_id`, listing → `maps/search/…query_place_id`, review → `writereview?placeid`. No `maps.app.goo.gl` in live pages (test). JSON-LD phone +526242261023. UTMs only on links typed into GBP (`gbp_web`, `gbp_book`); do not edit GBP or Ads from the repo. The sitemap fingerprint treats these URLs as the old short link (a link-only change does not move lastmod).
- **Home:** 4 cards (hotel $189, clinic $99, IV from $159, Video $59) in a 2×2 grid on phones, 4 columns on desktop; the video card has no photo (no AI people). "Find my hotel or villa" opens Clara (no-JS: /home-doctor/#find). Home bar: Call · WhatsApp · Clara · Book.
- **Clara** (inside `assets/book/book.v18.js`, v17 kept; CSS `assets/shared/site.v8.css` in the bundle): rule-based, no AI, never asks symptoms or suggests a service from them; one overlay at a time; call, WhatsApp and 911 always visible; 44×44 targets; in-memory draft only, "resume" offered once; analytics get `clara_open` only (no place/service). Mobile bar on every page: Book · Call · Clara · WhatsApp (directions and hours are inside Clara). The floating chat button opens Clara on desktop and hides on phones when a bar is shown.
- **One-tap booking:** clinic/video → date step; hotel → date step with the place filled (Change buttons); single IV → that drip, "1 ×", Change; generic IV → IV-only list in two columns; group → existing builder page. The review step always shows the total and refund terms before any charge.
- **Directory:** `node tools/destinations.mjs` builds `api/_destinations.json` (100 candidates from the owner's V6 file, 14 zones) and embeds the zones (no hotel names) in the wizard. `/api/destinations` lists hotels in production only when `active: true` (owner-verified access; none today); Preview/local list all, marked "Access to confirm". Never set `active` without the owner's written confirmation; never claim "100 verified hotels"; no per-hotel pages (finder lives in /home-doctor/ and its ES pair). The search input has no `name` (nothing in URLs).
- **Quote-first zones** (Costa Palmas / La Ribera, Los Cerritos / El Pescadero, and hotels the file marks `quote_first`): the wizard sends a request (`/api/request`), never a card payment; the team sees "QUOTE FIRST (travel, price, time, access)" in the location. No unconfirmed fees shown.
- Generators: landing → doctor → iv → home → chrome → sitemap → test (`destinations.mjs` after changing the directory, `catalog.mjs` after the catalog). Browser checks (simulated, memory store, no Stripe/Resend): `.private/v28/thanks.mjs`, `.private/v28/clara.mjs`. Report: `.private/v28/INFORME_V28.md`.

## V28.1 (2026-12-14) — menu, booking modal, Clara, requestable hotels (branch `dev/v28-v6`, restore tag `pre-v28` = 072642c)
- **Menu** (`tools/menu.mjs`, built into every page by `chrome.mjs`): one panel `#mm` = mobile sheet under the header (own scroll, page locked) and desktop mega menu (Services button). 4 service cards open the booking modal directly (`data-book`, prices from `api/_catalog.json`), hotel finder, collapsible categories with every service page, Doctors/Insurance/Reviews/Location, Clara and Book Now, EN/ES. All links are plain `<a href>`; a test requires every old menu link and every English service page in the menu. Script `assets/shared/site.v6.js` (v5 kept). The header's backdrop blur is turned off while the panel is open (it traps `position:fixed` children).
- **Home cards:** hotel visit and video use the owner's V5 AI scenes (`images/home/card-*-414.webp`) with a visible "Illustration" label (test guard); never captioned as team members. The IV card opens the modal's IV catalog (`data-book="@iv"`, link to `/iv-therapy/#iv-menu` without JS).
- **Booking modal:** IV catalog in 2 columns with photo, name, short text and price (`tools/ivcards.mjs` writes the IVC block in `book.v18.js` from `tools/iv.data.mjs`); Group IV (6+, $119 pp, 50 % deposit only after confirmation) first; tapping a service jumps to the date step. Header, close and Continue stay on screen down to 320×568.
- **Clara:** icons, one suggestion for the page being visited (never from symptoms), "All services" starts any booking. The resume draft lives in sessionStorage `cwc_draft` (this tab only): service, date, time and place, never name, phone, room, notes or health data.
- **Hotels:** `req` = guests can request a visit there (searchable in production, shown as "Request available · access confirmed after"); `active` = access verified by the owner (shown as "Access verified"), never set automatically. `pr` = owner priority (Nobu, Hard Rock, Pueblo Bonito, RIU, Pedregal, Quivira, Grand Velas, Garza Blanca, Villa La Valencia, Montage, Solaz, Puerto Los Cabos, Corridor); an empty search shows them first. Cerritos and Costa Palmas stay quote first. No per-hotel or per-zone pages.
- Report: `.private/v28/INFORME_V28_1.md`.

## V29 (2026-12-18) — local SEO: one clinic identity (branch `dev/v29-local-seo`, stacked on `dev/v2-design-seo` a530038)
- **Identity source:** `tools/entity.mjs` (`ENTITY`, built on `CLINIC` in `maps.mjs`): name, phone, WhatsApp, structured address, pin, hours, Place ID, service area. `node tools/entity.mjs` checks every sitemap page; `test.mjs` runs `checkEntity` on every live page: one MedicalClinic node with exactly these values, Service `provider` = `#clinic`, tel/WhatsApp links only to the clinic numbers, no self-published rating/review, and no other business named (CMC/RMC/CVU Pharmacy, Pharmacy Doctors). Change the identity only there and in the GBP panel together, with the owner.
- Home EN/ES carry a `WebSite` node (`#website`, publisher `#clinic`) from `home.mjs`; no SearchAction (the site has no search).
- Windows checkouts: `site.v3.css` must keep the line endings it had when the bundle name was computed. With `core.autocrlf` false, `chrome.mjs` renames the bundle (same content, other hash). If only the bundle name changes, revert it.
- Strategy deliverables (keyword map, GBP, hotels, competitors, authority, 90 days) live in `.private/v29-local-seo/`. They are proposals; nothing there is approved copy.

## V30 (2026-12-18) — local search, Maps, AI visibility (branch `dev/v30-growth`, stacked on V29 c450229)
- Meta descriptions: at most 160 characters (decoded) on every indexable page; test guard. Fix them in the generators too (`home.mjs`, `doctor.mjs`, `landings.data.mjs`, data in `es.mjs`; never run `es.mjs`).
- `entity.mjs` also reports sitemap pages that are missing and root `Service` nodes without `provider` (`#clinic`); negative identity tests in `test.mjs` must keep failing on bad fixtures.
- Redirects: every non-`has` redirect is one hop to an existing page (test guard). Legacy 404s with an equivalent page get a direct 308; 410s stay.
- Contextual links: `/urgent-care-near-me-cabo-san-lucas/` from 8+ pages and `/tourist-medical-clinic-cabo-san-lucas/` from 4+ (test guard). Urgent-care copy says illness and minor injuries; never present the clinic as a hospital.
- GSC: "iv therapy cabo" position ~2 was apex-home data from 17 Sep–13 Oct 2026 only (zero since). The 17 Oct–28 Nov hole is the site-wide removal; clean 28-vs-28 comparisons start 2027-01-05. Never quote a GSC position as a Maps position or move it between keywords.
- Google rating on the public listing 2026-12-18: 4.8 from 47 reviews (`COUNT` in `home.mjs`, `reviews.mjs`, `test.mjs`; text in `doctor.mjs`, `landing.mjs`, and by hand in `/about/`, `/book/`, `/es/reservar/`).
- Report and working files (keywords, legacy URLs, local grid, AI visibility, authority, GBP second audit): `.private/v30-growth/V30-SEO-MAPS-AI-PATIENT-GROWTH.md`.

## V30.1 (2026-12-18) — Ads privacy and IV on the first mobile screen (branch `dev/v30.1`, on top of `dev/v30-growth`)
- **Google Ads tag:** every served page carries the snippet from `tools/adsprivacy.mjs` (`node tools/adsprivacy.mjs` rewrites it; test guard). `page_title` is always "Cabo Walk-In Clinic"; `cwcP()` keeps the path only for commercial pages on `ALLOW` (home, service, booking, contact, about) and sends "/" for symptom, condition, nursing, lab, imaging, insurance, drip-detail and any new page; query keeps only gclid/gbraid/wbraid/utm_*; other sites' referrers keep only their origin. A new commercial page must be added to `ALLOW` to keep its landing path. The filter recognises only `cabowalkinclinic` hosts, so on localhost every URL reads "/" (expected).
- `assets/shared/track.v7.js` (v6 kept): event `page_path` goes through `cwcP`; the Meta pixel call was removed (no Meta pixel is approved).
- Home (EN/ES): the hero lead names mobile IV therapy and the IV card says "At your hotel, villa or our clinic". Card order unchanged (doctor, clinic, IV).

## V32 (2026-12-22) — medical SEO: safe wording, schema, links, guide drafts (branch `dev/v32-seo`, on top of `dev/v30.1`)
- Published 2026-12-24 with the owner's approval, together with V2 SEO, V29, V30 and V30.1 (restore tag `pre-v32` = c9ce467). The home keeps the photo cards: `home.mjs` builds variant A by default; the compact chooser (B) is not approved.
- **Generator order:** `landing` → `doctor` → `iv` → `home` → `guides` → `schema` → `chrome` → `sitemap` → `test`. `tools/schema.mjs` owns the Service JSON-LD of walk-in, urgent care, English-speaking doctor and video, and six breadcrumb names. On Linux `chrome.mjs` renames the CSS bundle (same bytes): revert the name.
- `/emergency-care-cabo/` answers "911, hospital or clinic?"; urgent care keeps the "urgent care" searches. `/ambulance-medical-transport-cabo/` is information only: we have no ambulances and sell no flights, no transport prices or coverage amounts. `tel:911` is allowed by `entity.mjs`.
- Cruise, airport, after-hours and food-poisoning pages lost promises (ship price comparisons, priority, fit-to-fly sign-off, quick recovery). No new clinical advice was added. Fit-to-fly documents need the owner's confirmation. Test section 11b.
- **Guides** (published 2026-12-24 at `/guides/<slug>/`; the owner confirmed Dr. Kevin's approval): text in `tools/guides.data.mjs`, built by `node tools/guides.mjs` between `home` and `schema`. A guide goes live only with a physician in `REVIEW`; changing clinical text needs a new review. `LINKS` adds "Guides for visitors" to nine service pages; guides are not in the menu. Night house call = same $189 (owner, 2026-12-28), by appointment and confirmed by a doctor. Unconfirmed and left out: two people in one hotel visit, refund when the IV screening says no. "Doctor to your hotel" and "Can a doctor visit my resort" have no guide: `/home-doctor/` and `/medical-concierge-cabo/` answer them.

## V31 (2026-12-26) — measurement, branch `dev/v31-growth` (unpublished)
- Gate A diagnosis and keyword map: `.private/v31/GATE_A_DIAGNOSTICO.md`, `.private/v31/KEYWORD-URL-V31.csv`. Sales KPIs come from the signed register and Stripe reconciliation, never from the funnel counters.
- **First-party funnel** (`api/funnel.js`, `api/_lib/funnel.js`): daily counters `funnel:<Mazatlán day>:<event>:<value>:<lang>`, 120-day TTL. Allowlist only: `open` page|modal, `step` 1–4, `error` name|phone|email|location (never the value), `submit` pay|request|whatsapp. No IP, cookie, folio, service or text; other origins and crawlers ignored. **Off unless env `FUNNEL=on`** (owner decision D1). Never add a field that names a service, symptom, hotel or person. The wizard skips beacons in QA mode (`cwc_qa`).
- Daily summary shows the funnel for 1/7/28 days next to register requests/payments only when `FUNNEL=on`. The "> 2 h not attended" list and the WhatsApp channel check already existed.
- Wizard `assets/book/book.v19.js` (v18 kept) and `assets/shared/track.v8.js` (v7 kept): Google Ads gets the event name, the filtered path and only `link_url`/`form`; no value, currency, service or method.
- `GET`/`HEAD /api/checkout` (reload or back after Stripe) 303 to `/book/` or `/es/reservar/` (with `?service=` only for a catalog service); nothing is created. Other methods still 405.
- 12 serverless functions in `api/`; the Vercel team is on Pro (checked 2026-12-26).
- Windows dev worktree: working files must have the LF endings git stores; CRLF copies made the guide test fail (`main()` compare) and `chrome.mjs` produced a CSS bundle with a new name but the same bytes. Revert such renames.

## Phones (owner, 2026-12-26)
- Clinic line, calls and WhatsApp: **+52 624 318 6477**. "Emergencies and complaints" (every footer): **+52 624 226 1023**, the line with the bot. 911 stays for life-threatening emergencies. Older notes above that name +52 624 226 1023 as the clinic phone are superseded. The Google profile was not changed.
- Current assets after the change: `book.v20.js`, `iv.v9.js`, `1e71168b135c.v3.js`, `2705a408f3a5.v2.js`, `4a15f7b17cd5.v2.js`, `69aff2ad6de4.v2.js`.

## V33 (2026-12-28) — legacy 404s and roles with urgentcare.mx (branch `dev/v33-404`)
- Legacy 404s that Google, Bing or visitors still request (Search Console plus the Vercel request log) get a 301 to the page that answers the same question, or a 410 (pharmacy, medication, MRI/CT/ultrasound, air ambulance, repatriation). Topics without an equivalent page stay 404: never send them to the home page. New rules use `statusCode: 301`; older ones use `permanent: true` (308). Both are permanent for Google.
- Old "urgent care" URLs point to `/urgent-care-near-me-cabo-san-lucas/`, not to the walk-in page.
- Roles (owner, 2026-12-28): this site is the clinic, its services and bookings; urgentcare.mx answers "where do I go with this problem?". Titles and texts of pages that already receive visits change only after the owner sees the proposal.

## V34 (2026-12-29) — home speaks for the clinic; urgentcare.mx decides where to go (branch `dev/v34-titles`)
- Owner-approved titles (supersede V27 for the home and V32 for emergencies; tests guard the home): `/` "Cabo Walk-In Clinic | Medical Clinic in Cabo San Lucas", H1 "Walk-In Medical Clinic in Cabo San Lucas"; `/es/` H1 "Clínica médica sin cita en Cabo San Lucas" (title unchanged); `/emergency-care-cabo/` "Emergency in Cabo San Lucas? Call 911 | What Our Clinic Sees", H1 "Medical emergency in Cabo San Lucas: call 911 first". Cards, order, photos and prices did not change.
- Site roles: this site = clinic and "doctor near me"; urgentcare.mx = clinic, 911 or video?; `/home-doctor/` and `/iv-therapy/` keep their titles.
- `/guides/urgent-care-vs-hospital-cabo/` redirects (301) to `https://urgentcare.mx/urgent-care-or-er/`; its text stays as a draft. Links to urgentcare.mx go inside a sentence where the patient decides (urgent care, emergency, "what to do if you get sick"), never in footers or lists.
- urgentcare.mx symptom pages (stings, cuts, sprain or fall) are live and reviewed by Dr. Kevin since 2026-12-29: old sting and sprain URLs redirect there and `/emergency-care-cabo/` links to cuts and sprains. UTI, ear, sun/heat, fever and food poisoning stay on this site.
