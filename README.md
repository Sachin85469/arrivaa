# ARRIVAA — Software Studio & Product Suite

**ARRIVAA** — *Ideas Into Innovation.*  
Independent software engineering studio based in Pune, Maharashtra, India, run by developer Sachin Bableshwar. We build native Android applications and developer utilities focused on offline utility, privacy, and simplicity.

- **Live Website:** [https://arrivaa.tech](https://arrivaa.tech)
- **Studio GitHub:** [https://github.com/Sachin85469](https://github.com/Sachin85469)
- **Tourist Guide Repository:** [https://github.com/Sachin85469/Tourist_Guide_App](https://github.com/Sachin85469/Tourist_Guide_App)

---

## Products

### 1. Tourist Guide (Flagship Android App)
- **Status:** In Testing (Preparing for Google Play closed testing)
- **Description:** A dedicated travel companion for Maharashtra. Features curated destination discovery (heritage forts, temples, nature sanctuaries), multi-stop route planning, on-device translation between Marathi, Hindi, and English via Google ML Kit, and offline 20m topographic contour maps for Sahyadri trekking routes.
- **Privacy Policy:** [https://arrivaa.tech/tourist-guide/privacy/](https://arrivaa.tech/tourist-guide/privacy/)
- **Account Deletion:** [https://arrivaa.tech/tourist-guide/delete-account/](https://arrivaa.tech/tourist-guide/delete-account/)

### 2. Voxa (Windows Desktop Voice Agent)
- **Status:** In Testing (Windows v1.0.0 free beta build, active development)
- **Description:** A local-first, GPL-free Windows desktop voice agent built with Python and PySide6. Combines `faster-whisper` speech-to-text, a pure-Python CMUdict G2P + ONNX Runtime Kokoro-82M neural voice engine (plus instant Windows Speech or optional OpenAI TTS), Windows UI Automation with screenshot vision fallback, smart dictation, exact Chrome profile control, WhatsApp automation with send countdowns, and a built-in Prompt Studio.
- **Download (Windows Beta):** [https://github.com/Sachin85469/voxa-releases/releases/tag/v1.0.0](https://github.com/Sachin85469/voxa-releases/releases/tag/v1.0.0)
- **Privacy Notice:** [https://arrivaa.tech/voxa/privacy/](https://arrivaa.tech/voxa/privacy/)

### 3. NEXUS (Private Messaging)
- **Status:** In Development
- **Description:** An early-stage project exploring lightweight, private messaging with local SQLite message storage, direct chats, topic channels, and zero algorithmic tracking feeds.

### 4. ORVIX (Local AI Bridge)
- **Status:** In Development
- **Description:** A native developer interface for interacting with and inspecting local Ollama instances on your own hardware without routing prompts through external cloud telemetry.

---

## Directory Structure

```text
ARRIVAA/
├── website/                         # Deployed root (Firebase Hosting public directory)
│   ├── assets/
│   │   ├── favicon.svg             # Vector brand icon mark
│   │   ├── fonts/                  # Self-hosted typography (Fraunces, Inter, JetBrains Mono)
│   │   │   ├── fonts.css
│   │   │   ├── fraunces-latin.woff2
│   │   │   ├── inter-latin-*.woff2
│   │   │   └── jetbrains-mono-latin.woff2
│   │   ├── og-image.png            # OpenGraph and Twitter card image card
│   │   └── screens/                # Real Voxa PNG captures & illustrative app SVGs
│   ├── products/
│   │   └── index.html              # Filterable product catalog
│   ├── releases/
│   │   └── index.html              # Verified installers, SHA-256 checksums & milestones
│   ├── about/
│   │   └── index.html              # Studio principles, Sachin Bableshwar & contributors
│   ├── support/
│   │   └── index.html              # Searchable FAQ & troubleshooting accordion
│   ├── terms/
│   │   └── index.html              # Terms, licensing & refunds notice
│   ├── tourist-guide/
│   │   ├── index.html              # Tourist Guide product showcase
│   │   ├── privacy/
│   │   │   └── index.html          # Google Play Console Privacy Policy
│   │   └── delete-account/
│   │       └── index.html          # Account and data deletion instructions
│   ├── voxa/
│   │   ├── index.html              # Voxa product page
│   │   └── privacy/
│   │       └── index.html          # Voxa privacy notice
│   ├── nexus/
│   │   ├── index.html              # NEXUS product page
│   │   └── privacy/
│   │       └── index.html          # NEXUS privacy notice
│   ├── orvix/
│   │   ├── index.html              # ORVIX product page
│   │   └── privacy/
│   │       └── index.html          # ORVIX privacy notice
│   ├── privacy/
│   │   └── index.html              # Studio website privacy policy (arrivaa.tech only)
│   ├── contact/
│   │   └── index.html              # Studio contact information
│   ├── index.html                  # Studio home page
│   ├── privacy.html                # Legacy redirect to /tourist-guide/privacy/
│   ├── 404.html                    # Error page
│   ├── styles.css                  # Shared editorial stylesheet (zero CDN dependencies)
│   ├── main.js                     # Minimal mobile menu navigation script
│   ├── robots.txt                  # Search engine crawler directives
│   └── sitemap.xml                 # XML Sitemap indexing all canonical URLs
├── brand/                          # Brand wordmarks and design guidelines
├── social/                         # Marketing and launch planning documents
├── dev/                            # Verification tools and scripts
├── screenshots/                    # Multi-viewport verification captures
├── firebase.json                   # Firebase Hosting configuration (security headers, caching)
├── .firebaserc                     # Firebase project binding
├── ISSUES.md                       # Comprehensive project audit findings
├── CHANGES.md                      # Changelog detailing all modifications
└── README.md                       # Project documentation
```

---

## Technical Specifications

- **Architecture:** Static HTML5, modern CSS, and lightweight vanilla JavaScript (zero libraries, zero CDNs, zero build tools).
- **Dependencies:** Completely self-contained. All typography (Fraunces variable serif, Inter sans, JetBrains Mono variable mono) is self-hosted in WOFF2 format.
- **Design System:** Luminous Mineral Glassmorphism (medium-light 3D frosted optical glass) — mineral mist canvas (`#D5DCE8`) with subtle fixed ambient mesh (lavender-quartz, champagne, glacial sky, sage), frosted crystal cards (`rgba(250, 252, 255, 0.56)` + `backdrop-filter: blur(22px) saturate(160%)`), etched recessed glass wells (`rgba(176, 189, 214, 0.30)`), specular rims, refractive indigo-violet (`#5B32D6` / `#31118A` bevel), and smoked obsidian glass (`rgba(12, 15, 22, 0.88)`) + coral (`#FF5A36`) scoped exclusively to Voxa/ORVIX hardware screens.
- **Navigation & Footer:** Product-agnostic frosted glass header (`Home`, `Products`, `Releases`, `About`, `Support` + `Explore Projects` CTA, right-hinged 3D frosted drawer on mobile) and scalable 4-column glass footer.
- **Motion & Interaction Tokens:** Subtle physical spring easing (`--ease: cubic-bezier(0.22, 1, 0.36, 1)`) with `90ms` / `240ms` / `380ms` transitions. Includes interactive 3D hardware stage switcher, fanned phone trio, live `Left Ctrl`/`Esc` keycap response on `/voxa/`, catalog platform/status/search filtering, FAQ category tabs/search, `mailto:` topic builder, `[data-copy-target]` clipboard helpers, sticky legal TOC scroll-spy, pointer tilt, and 3D scroll reveals.
- **Responsiveness & Accessibility:** Tested across 360px, 768px, and 1280px with 0 horizontal overflow. Perfect WCAG AA contrast, >= 44px touch targets, full keyboard accessibility (focus traps, Escape handlers, arrow navigation), and complete graceful degradation when JavaScript is disabled.
- **Motion Reduction:** Full @media (prefers-reduced-motion: reduce) support with immediate state display.
- **Security:** Strict Content Security Policy (`default-src 'self'; script-src 'self'; style-src 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` configured in `firebase.json` (zero inline scripts and zero inline `style=""` attributes across all pages).

---

## Contributors

Each ARRIVAA project tracks its own contributors independently:

- **Tourist Guide (Android):** Sachin Bableshwar, Srushti Bagad, Atharva Jaju
- **Voxa (Windows Beta):** Sachin Bableshwar, Srushti Bagad
- **NEXUS (Concept):** Sachin Bableshwar, Srushti Bagad
- **ORVIX (Concept):** Sachin Bableshwar, Srushti Bagad

Studio members & profiles:

1. **Sachin Bableshwar** (Founder & Lead Developer)
   - **Contribution:** Architecture, core engineering & systems across ARRIVAA products.
   - **Profiles:** [GitHub](https://github.com/Sachin85469) &middot; [LinkedIn](https://www.linkedin.com/in/sachin-bableshwar-657853392/)
2. **Srushti Bagad** (Core Contributor)
   - **Contribution:** UI/UX, routing flows, ML integration & product design across Tourist Guide, Voxa, NEXUS & ORVIX.
   - **Profiles:** [GitHub](https://github.com/bagadsrushti) &middot; [LinkedIn](https://www.linkedin.com/in/srushti-bagad/)
3. **Atharva Jaju** (Contributor — Tourist Guide)
   - **Contribution:** Destination research, Maharashtra fort & heritage metadata & Marathi curation.
   - **Profile:** [LinkedIn](https://www.linkedin.com/search/results/all/?keywords=Atharva%20Jaju)
4. **Atharva Surange** (Studio Collaborator — Project credits TBA)
   - **Focus:** Offline topographic maps & osmdroid.
   - **Profile:** [GitHub](https://github.com/atharvasur-hub)
5. **Atharva Bodke** (Studio Collaborator — Project credits TBA)
   - **Focus:** QA testing & closed beta coordination.
   - **Location:** Pune, Maharashtra, India

---

## Contact & Grievance Redressal

**Sachin Bableshwar**  
Lead Developer & Privacy Contact, ARRIVAA  
Pune, Maharashtra, India  
Email: [sachinbableshwar1828@gmail.com](mailto:sachinbableshwar1828@gmail.com)  
GitHub: [https://github.com/Sachin85469](https://github.com/Sachin85469)

---

## License

Open-source under the [MIT License](https://opensource.org/licenses/MIT).
