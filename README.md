# NOID — Retro-Futuristic Waitlist & Playable Space Experience

Live Demo: https://anxhhh.github.io/NOID_HERO/

Interactive single-page waitlist landing page for **NOID** built with React, Vite, Three.js (`@react-three/fiber`), Framer Motion, and Tailwind CSS.

## Features

- **Luminous 185-Dot 3D NOID Constellation**: Custom GLSL circular mini-dot shader with mouse-controlled radial sonar rings, bioluminescent afterglow trails, click-origin shockwaves, synaptic constellation filaments, and orbiting micro-dust.
- **Playable NOID-80 Space Arcade**: Click `PLAY NOID-80` to transform the NOID constellation into a swaying 80s space-arcade formation with an 8-bit starfighter, Galaga-style diving hunters, twin-laser power-ups, synthesized Web Audio chiptune SFX, and persistent local `HI-SCORE`.
- **Automated Launch Countdown**: Live countdown to `01 JAN 2027` in standby mode, automatically removed during active gameplay.
- **Waitlist Form & Backend Adapter**: Client-side email validation, loading/error/confirmation states, and an optional `VITE_WAITLIST_ENDPOINT` adapter (`.env.example`) ready for Supabase, Firebase, or a custom REST API.
- **Responsive & Accessible**: Tailored across desktop and mobile viewports, supporting keyboard navigation, `prefers-reduced-motion`, and a 2D Canvas WebGL fallback.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Backend Configuration (Optional)

Copy `.env.example` to `.env` and configure `VITE_WAITLIST_ENDPOINT`:

```env
VITE_WAITLIST_ENDPOINT=https://your-project.supabase.co/functions/v1/waitlist
```
---

## Credits

Designed and developed by **Ansh M** using **Google Antigravity**.

Built with creativity, code, and a little nostalgia for the future.
