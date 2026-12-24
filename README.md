# aryanWeb — Aryan Shukla Full-Stack Portfolio

A full-stack personal portfolio built with **Node.js (v22+)**, **Express 5**, and **SQLite** (`node:sqlite`), featuring an interactive public website and a protected Admin Portal.

## Features
- **Interactive Portfolio (`/`)**:
  - Live IST clock, 3D spiral-bound role switcher, interactive 3D doors, and desktop monitor preview.
  - Persistent **Mini To-Do App** synced with SQLite (`GET/POST/PATCH/DELETE /api/todos`).
  - Live **Contact Form** that stores messages directly in SQLite with reference codes, validation, anti-spam honeypot, and rate limiting.
  - Dynamic **Projects**, **AI & Python Roadmap** progress bars, **Daily Study Log & Streak**, **Page Views**, and **Appreciate** counter.
- **Protected Admin Portal (`/admin`)**:
  - Login with `ADMIN_KEY` (auto-generated and saved to `.env` on first run).
  - Read, filter, mark read, archive, reply, and delete contact messages.
  - Add, edit, and delete projects across Web Development, AI & Python, and Electronics & Clubs.
  - Update roadmap phase statuses/progress sliders and log daily study sessions.
  - Manage portfolio To-Do tasks.

## Quick Start
```bash
npm install
npm start
```
Then open:
- Portfolio: http://localhost:3001
- Admin Portal: http://localhost:3001/admin
- API Health: http://localhost:3001/api/health

## Deploying on Vercel
This repo includes `api/index.js` and `vercel.json` for zero-crash Vercel deployment:
1. Import `https://github.com/AryanS1308/aryanWeb` on Vercel (or push to `main` to auto-redeploy).
2. In **Project Settings -> Environment Variables**, add:
   - `ADMIN_KEY` — your secret key for `/admin`
   - `SESSION_SECRET` — a long random string for signing cookies
3. Redeploy. (Note: Vercel serverless `/tmp` storage is ephemeral across cold starts; use Render/Railway with a persistent disk or connect a hosted database like Turso/Neon Postgres for permanent cloud persistence.)
