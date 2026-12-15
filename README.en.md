<p align="center">
  <a href="./README.md">简体中文</a> · <strong>English</strong>
</p>

<h1 align="center">
  <a href="https://2026life.belaleeai.com/"><img src="public/assets/icon-archive.png" width="36" align="absmiddle" alt="Open 2026 Life Archive"></a> 2026 Life Archive
</h1>

<p align="center">
  <strong>A nostalgic 2008 home desktop in your browser — talk through your year with real-time AI voice, burn memories onto a virtual CD, and export a retro archive card & annual report.</strong>
</p>

<p align="center">
  <a href="https://2026life.belaleeai.com/"><strong>Launch Live App ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://2026life.belaleeai.com/?demo=1"><strong>28s Keyless Demo ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run Locally</a>
  &nbsp;·&nbsp;
  <a href="#changelog">Changelog</a>
</p>

<p align="center">
  <a href="https://2026life.belaleeai.com/">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/hello.jpg">
      <img src="docs/screenshots/preview.webp" width="100%" alt="2026 Life Archive preview: your 12-year-old self asks from a 2008 desktop if you are happy now, then burns your year onto a virtual CD.">
    </picture>
  </a>
</p>

---

## What Happens Inside

| Real-Time Voice Chat (Barge-In Ready) | Burn Your 2026 onto a Virtual CD |
| :---: | :---: |
| ![Real-time voice conversation window with pixel audio visualizer on a 2008 desktop](docs/screenshots/talk.jpg) | ![Virtual CD drive burning annual moments and revealing the retro archive card](docs/screenshots/burn.jpg) |
| Automatically paces across **Listen → Roast → Soul** modes: holds space while you think, gently challenges blind spots with your permission, and can react to your webcam or a photo from your year. | Turns the moments you shared into virtual CD tracks, then prints a **6-section annual reflection report** quoting your own words alongside an editable **1800 × 2400 PNG archive card**. |

### Four Retro Archive Card Skins

<p align="center">
  <a href="docs/screenshots/window.jpg"><img src="docs/screenshots/window.jpg" width="23.5%" alt="Classic desktop window style archive card"></a>
  <a href="docs/screenshots/paper.jpg"><img src="docs/screenshots/paper.jpg" width="23.5%" alt="Dot-matrix print paper style archive card"></a>
  <a href="docs/screenshots/dos.jpg"><img src="docs/screenshots/dos.jpg" width="23.5%" alt="Amber DOS terminal style archive card"></a>
  <a href="docs/screenshots/hk.jpg"><img src="docs/screenshots/hk.jpg" width="23.5%" alt="Hong Kong retro pixel style archive card"></a>
</p>

- Choose between **Classic Window**, **Dot-Matrix Paper**, **Amber DOS**, and **HK Retro** skins; click any text on the card to edit before saving.
- Export a crisp `1800 × 2400` (3:4) PNG card, or expand the full 6-part report directly in the browser.

---

## Quick Start

### Option 1: Try the 28-Second Keyless Demo (Zero Setup)
Open **[2026life.belaleeai.com/?demo=1](https://2026life.belaleeai.com/?demo=1)** to experience the 2008 boot sequence, voice barge-in indicators, and CD-burning finale without an API key.

### Option 2: Live Voice Session (BYOK)
1. Get a **MOSS-Live 1.1** API key at [platform.moss.cn](https://platform.moss.cn/) (check their portal for current free-tier / billing terms).
2. Open [2026life.belaleeai.com](https://2026life.belaleeai.com/) in **Chrome or Edge** and double-click **To My Grown-Up Self** (single tap on mobile).
3. Enter your API key, grant microphone permission, and start talking.

> **Browser note**: Desktop Chrome or Edge is recommended for continuous webcam streaming. Safari supports voice chat and single-frame photo capture.

<details>
<summary><strong>URL Parameters & Keyboard Shortcuts</strong></summary>

| Parameter / Key | Action |
| :--- | :--- |
| `?demo=1` | Offline 28s demo (no API key required) |
| `?stage=work` | Skip the boot intro and open the main workspace |
| `?name=25-year-old me&age=25` | Customize the desktop greeting name and age |
| `?card=win\|print\|dos\|hk` | Preselect one of the four archive card themes |
| `Space` / `C` / `P` | Toggle mic / toggle camera / upload a photo |
| `1` `2` `3` / `R` / `S` | Switch chat modes / reboot intro / save PNG card |

See [docs/filming.md](docs/filming.md) for creator filming presets (Chinese).

</details>

---

## Run Locally

### Ask Your AI Coding Assistant
Paste this into Claude Code, Codex, Cursor, Antigravity, or Gemini CLI:

```text
Please run 2026 Life Archive locally from https://github.com/belalee-ai/life-archive-2026.
Verify Node.js >= 18, clone the repo, run npm install and npm start,
check that http://localhost:8787/?demo=1 loads cleanly, and give me the local URL.
```

### Manual Setup
Requires **Node.js 18+**:

```bash
git clone https://github.com/belalee-ai/life-archive-2026.git
cd life-archive-2026
npm install
npm start
```

Open `http://localhost:8787/` (or `http://localhost:8787/?demo=1` for the keyless demo). For local debugging without typing your key repeatedly, start with `MOSS_API_KEY=your_key npm start` (applies to `localhost` only).

<details>
<summary><strong>Project Layout & Cloudflare Deployment</strong></summary>

- `public/`: 2008 desktop UI, window manager, 16 kHz audio worklets, and PNG card exporter
- `server.mjs`: Local Node.js static server & WebSocket proxy
- `worker/index.js` + `wrangler.toml`: Cloudflare Workers production deployment (auto-deploys on push to `main`)
- Full technical and R2 CDN guide: [docs/development.md](docs/development.md) (Chinese)

</details>

---

## Privacy & Boundaries

- **BYOK pass-through only**: No shared server API key is stored. The Worker only injects your key into the upstream MOSS WebSocket handshake without logging or persistence; choosing "Remember" keeps it solely in your browser.
- **Local archive storage**: Audio, camera frames, and shared photos go directly to MOSS for real-time replies. Generated archive cards and reports live in your browser only.
- **Typography**: Uses the open-source Fusion Pixel font (SIL OFL 1.1; see [public/fonts/README.txt](public/fonts/README.txt)).

---

## Changelog

- **2026-12-14**: Added bilingual Chinese/English README, voice & CD-burning screenshots, shortcuts, and local setup guide.
- **2026-12-13**: Added animated real-app preview (`preview.webp`) and 4 retro archive card showcases.
- **2026-12-12**: Launched production custom domain `2026life.belaleeai.com` on Cloudflare Workers with R2 image CDN fallback.
- **2026-12-11**: Added automatic Listen → Roast → Soul pacing and resilient WebSocket auto-reconnect (up to 3 retries).
