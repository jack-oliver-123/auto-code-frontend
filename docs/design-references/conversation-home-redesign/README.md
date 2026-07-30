# Auto Code conversation and homepage redesign

This reference set was generated locally as standalone high-fidelity HTML renders because the
dedicated bitmap generator was unavailable in this session. The production Vue pages were not
changed during this design step.

## Art direction

- Theme: quiet premium neutral
- Background: subtle technical grid with restrained ambient color
- Typography: refined grotesk with a strong Chinese display hierarchy
- Page rhythm: editorial offsets for storytelling and an open studio layout for generation
- Signature components: off-grid editorial composition, product UI panel stack, layered preview
  frames, and a gapless application data grid
- Motion language: staggered float-up reveals and cinematic fade-through transitions

## Reference images

| File | Purpose |
| --- | --- |
| `01-conversation-desktop.png` | Desktop generation workspace |
| `02-conversation-mobile.png` | Mobile conversation state |
| `03-home-auth-library.png` | Logged-in homepage content below the shared hero |
| `04-home-guest-story-intent.png` | Guest story page 1: describe the application |
| `05-home-guest-story-live.png` | Guest story page 2: watch generation and preview |
| `06-home-guest-story-publish.png` | Guest story page 3: publish and share |

## Extracted design system

### Color

- Ink: `#0b2038`
- Primary blue: `#1768e5`
- Deep blue: `#0d4db8`
- Mint accent: `#39d6bd`
- Mint status: `#0b8f7a`
- Fog surface: `#f3f7f9`
- Mist surface: `#e7f0f4`
- Hairline: `rgba(23, 55, 84, 0.12)`

### Typography

- Display: HarmonyOS Sans SC, MiSans, Alibaba PuHuiTi 3, then Microsoft YaHei UI
- Body: Aptos, Source Han Sans SC, PingFang SC, then Microsoft YaHei
- Guest section headings: 54-78 px desktop, 1.02 line height, tight negative tracking
- Workspace title: 15 px and 690 weight
- Conversation body: 13 px desktop, 12 px mobile, approximately 1.75 line height
- Utility text: 9-11 px and used only for real state or navigation information

### Conversation workspace

- Desktop columns: roughly 29.5% conversation, flexible live preview, and a 96 px version rail
- Top toolbar: 66 px with identity left, preview controls centered, and deployment right
- Assistant content stays open and borderless; user requests use one restrained blue message shape
- File or feature changes use one flat grouped list rather than nested cards
- Composer is one large input surface with the icon-only send control inside the bottom-right corner
- No character-count hint and no separate white wrapper around the composer
- Mobile uses a simple underline switch between conversation and preview

### Homepage states

- Logged-in: the shared hero flows directly into `我的作品`, followed by `精选案例`, matching the
  NoCode prototype architecture. It does not include the scrolling product story.
- Logged-out: three natural-scroll pages cover intent, live generation, and publishing. No sticky
  left column, progress line, section border, or floating decorative labels are used.
- The light grid and mist gradient continue out of the hero. The final dark page begins with a
  light-to-ink gradient so the transition reads as one continuous page rather than a hard cut.

## Motion notes for implementation

- Reveal each page with a short stagger across heading, supporting copy, and product visual.
- Let the product visual drift 8-14 px against scroll and use a brief fade-through when preview
  content changes.
- Pulse only live-generation status dots and the preview synchronization edge.
- Disable transforms and looping animation under `prefers-reduced-motion: reduce`.
