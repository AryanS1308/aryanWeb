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

## Environment Variables
Copy `.env.example` to `.env` to customize:
- `PORT` (default `3001`)
- `ADMIN_KEY` (auto-generated in `.env` if omitted on first run)
- `SESSION_SECRET` (auto-generated in `.env` if omitted on first run)
