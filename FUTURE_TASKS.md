# ARRIVAA — Future Tasks & Launch Checklist

This document tracks pending follow-ups for **ARRIVAA** (`https://arrivaa.tech`), **Voxa** (`VOICE`), **Tourist Guide**, **NEXUS**, and **ORVIX**.

> Last updated: 2026-12-21  
> Current live website commit before this doc: `55aab2c` (Warm Matte Studio 3D redesign deployed via GitHub Actions run `50807648116`).

---

## 1. Windows Code-Signing Certificate for Voxa (`VOICE`)

- **Why:** Currently `Voxa_Setup.exe` (`v1.0.0` free beta) is unsigned, so Windows SmartScreen displays an *"Unknown publisher"* prompt on first run.
- **Already wired in `VOICE`:**
  - `VOICE/build/installer.iss` includes an `#ifdef SignToolName` block (`SignTool={#SignToolName}`, `SignedUninstaller=yes`).
  - `VOICE/build/build_release.ps1` supports optional signing via:
    - `VOXA_SIGNTOOL_CMD` (passes `/Svoxa=...` to Inno Setup `ISCC`), **or**
    - `VOXA_CODESIGN_PFX` (+ optional `VOXA_CODESIGN_PASSWORD`) to post-sign `Voxa.exe` and `Voxa_Setup.exe` directly via `signtool.exe`.
- **When you get a certificate** (OV/EV code-signing cert or cloud signing such as Azure Trusted Signing):
  - [ ] Configure `VOXA_SIGNTOOL_CMD` or `VOXA_CODESIGN_PFX` (+ password) in your local build environment (never commit certs or passwords).
  - [ ] Rebuild `Voxa_Setup.exe` with `VOICE/build/build_release.ps1` and verify the signature in Windows Properties → Digital Signatures.
  - [ ] Upload the signed installer to a new release on `https://github.com/Sachin85469/voxa-releases`.
  - [ ] Compute and verify the new SHA-256 checksum and file size.
  - [ ] Update `/voxa/`, `/releases/`, `/support/`, and `website/sitemap.xml` `lastmod` on `arrivaa.tech`, then remove or update the unsigned-beta SmartScreen warning notice.

---

## 2. Paid Checkout, Pricing & Licensing

- **Why:** Voxa is currently a free beta (`v1.0.0`). Before turning on paid plans for Voxa or future products:
  - [ ] Decide pricing model (one-time license, subscription, or freemium tier) and launch currency (INR / USD).
  - [ ] Pick a payment/MoR provider (e.g., Razorpay, Stripe, Lemon Squeezy, or Gumroad). Hosted checkout links avoid relaxing `firebase.json` CSP; embedded checkout scripts require updating CSP headers intentionally.
  - [ ] Define license key generation, activation/offline validation (important for local-first apps like Voxa), and delivery flow.
  - [ ] Finalize refund, support window, tax/GST invoicing, and commercial license terms in `website/terms/index.html`.
  - [ ] Clarify per-project licensing in `README.md` (currently says *"Open-source under the MIT License"*, whereas Voxa's source code is private and only binaries are published on `voxa-releases`).
  - [ ] Update `website/privacy/index.html` and the product's privacy page with any payment processor or email delivery disclosures.
  - [ ] Add the live purchase CTA/pricing card back onto `website/voxa/index.html` (and `/products/` if applicable).

---

## 3. Product-Specific Next Steps

### Voxa (`c:\Users\Sachin\OneDrive\Desktop\VOICE`)
- [ ] Put `VOICE` under a **private** Git repository for version history and backup (it currently has no `.git` directory).
- [ ] Record a short, honest screen-recorded product demo (for YouTube/Instagram ads and optionally a self-hosted MP4/WebM on `/voxa/`).
- [ ] Keep `VOICE/README.md` shortcuts, `app/core/config.py` defaults, and `arrivaa.tech` specs in sync on every release.
- [ ] Consider adding a dedicated version bump checklist for future `v1.x` releases (`voxa-releases` + SHA-256 + `/releases/` + `/voxa/` + `/support/`).

### Tourist Guide (`Android`)
- [ ] Complete Google Play closed testing and publish the live Play Store listing URL.
- [ ] Replace the placeholder `website/assets/screens/tourist-guide-1..4.svg` files and the illustrative preview tiles on `/products/` and `/tourist-guide/` with real Android app screenshots once ready.
- [ ] Confirm Google Play Console links point to the exact live URLs:
  - Privacy Policy: `https://arrivaa.tech/tourist-guide/privacy/`
  - Account Deletion: `https://arrivaa.tech/tourist-guide/delete-account/`
- [ ] Add the Play Store button/link to `/tourist-guide/` and `/products/` when published.

### NEXUS & ORVIX
- [ ] Replace early concept previews (`nexus-1..4.svg`, `orvix-1..4.svg`, and `/nexus/`, `/orvix/` concept strips) with real screenshots once MVPs exist.
- [ ] Update product status pills (`In Development` → `In Testing` / `Available`), add release links/checksums, and review `/nexus/privacy/` and `/orvix/privacy/` before shipping downloadable builds.

---

## 4. Marketing, Ads & User Feedback (YouTube / Instagram)

- [ ] Verify landing pages (`/`, `/products/`, `/voxa/`) load fast and clearly communicate what is free vs. in testing for visitors coming from YouTube/Instagram ads.
- [ ] Consider creating short, focused product demo clips highlighting real workflows (no fake timings or synthetic metrics).
- [ ] If you later want campaign tracking (UTM params or cookieless analytics), pick a privacy-respecting option and update `firebase.json` CSP and `website/privacy/index.html` **before** adding any script.
- [ ] Optional: Verify `arrivaa.tech` in Google Search Console and submit `https://arrivaa.tech/sitemap.xml`.
- [ ] Set up a dedicated custom support email (e.g., `support@arrivaa.tech`) if you want to move off your personal Gmail address.

---

## 5. CI/CD, Hosting & Repo Hygiene

- [ ] **GitHub Actions Node.js 20 deprecation:** Both `.github/workflows/firebase-hosting-merge.yml` and `.github/workflows/firebase-hosting-pull-request.yml` use `actions/checkout@v4` (GitHub Actions flagged a Node.js 20 deprecation warning on run `50807648116`). Upgrade pinned action versions when newer major releases are available.
- [ ] **GCP service account review:** In project `arrivaa-6bab1`, review whether the second `github-deploy@arrivaa-6bab1.iam.gserviceaccount.com` account is unused (GitHub Actions uses `github-deploy-855@arrivaa-6bab1.iam.gserviceaccount.com`) and clean up if unneeded.
- [ ] **GCP essential contacts:** Dismiss or configure the Google Cloud essential contacts notice shown in IAM & Admin.
- [ ] **Keep strict CSP intact:** Run `node dev/tools/verify_redesign.js` before every major site update so all pages stay zero-CDN, zero-inline-script, zero-inline-style, overflow-free, and accessible across `360px`, `768px`, and `1280px`.
- [ ] **Unlisted page:** Leave `website/srushti-birthday/` untouched unless explicitly planning changes to it.
- [ ] **Optional cleanup:** Review old `screenshots/motion-*.png` or unused SVG placeholders (`tourist-guide-*.svg`) once real screenshots replace them.
