# AnantYatra — Infinite Journey Planner

[![Live App](https://img.shields.io/badge/Live_App-anantyatra.codesagepath.dev-042A2B?logo=google-maps&logoColor=white&style=for-the-badge)](https://anantyatra.codesagepath.dev/)
[![Release](https://img.shields.io/github/v/release/CodeSagePath/AnantYatra?color=FF6B6B&label=Latest_Release&style=for-the-badge)](https://github.com/CodeSagePath/AnantYatra/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

[![React](https://img.shields.io/badge/React-v19-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?logo=tailwind-css&logoColor=white&style=flat-square)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-v22+-339933?logo=nodedotjs&logoColor=white&style=flat-square)](https://nodejs.org/)
[![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=Prisma&logoColor=white&style=flat-square)](https://www.prisma.io/)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white&style=flat-square)](https://www.sqlite.org/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white&style=flat-square)](https://www.docker.com/)

AnantYatra (Infinite Journeys) is a full-stack, map-first road trip planner designed for multi-stop journeys across India and neighbouring regions without commercial routing lock-in. It combines a responsive PWA interface with a self-hosted C++ Valhalla routing engine, Photon/Nominatim search, calibrated arrival ranges, and privacy-first link sharing.

**Live Application**: [anantyatra.codesagepath.dev](https://anantyatra.codesagepath.dev/) · **Privacy**: [privacy.html](https://anantyatra.codesagepath.dev/privacy.html) · **Credits**: [attribution.html](https://anantyatra.codesagepath.dev/attribution.html)

---

## Interface Preview

![AnantYatra Interface Preview](docs/preview.png)

---

## Core Capabilities

- **Multi-Stop Waypoint Planning & Coverage**: Plan routes across configurable `MAX_WAYPOINTS` (default `25` on the public server) and regional Valhalla coverage (`India`, `Nepal`, `Bhutan`, `Sri Lanka`, `Bangladesh`, with optional ORS fallback outside covered boxes).
- **Alternative Routes & Avoid Options**: Compare up to 2 alternative routes directly on the map and avoid **Tolls**, **Highways**, or **Ferries**.
- **Calibrated Arrival Times & Feedback**: realistic mode top-speed caps and calibrated ETA ranges (*"estimate · no live traffic"*) with optional post-trip duration feedback (`POST /api/routes/:id/feedback`) and offline `eta-factors.ts` calibration.
- **Turn-by-Turn Directions & Voice Guidance**: On-demand turn list with multi-language support (including `hi-IN`) and optional device-only Web Speech + geolocation guidance.
- **Smart Date Scheduling & Drag-and-Drop**: Day-wise scheduling with automatic stay-duration propagation, contextual rest-stop prompts, and `@dnd-kit` drag-and-drop reordering.
- **6 Transport Profiles**: Instant recalculation for **Drive** (`auto`), **Motorbike** (`motorcycle`), **Scooter** (`motor_scooter`), **Cycle** (`bicycle`), **Walk** (`pedestrian`), and **Truck** (`truck`).
- **Exports & Navigation Handoff**: Stylized PDF and SVG map/day/state itineraries, GPX 1.1 (OsmAnd/Organic Maps), KML, split Google Maps deep-links, and selectable `km` / `mi` units.
- **Share Controls & Bot Previews**: Toggle links public/private, set expiration windows, regenerate tokens, keep owner emails private, and serve OpenGraph cards to WhatsApp/Telegram bots via Nginx.
- **Worldwide Location Search & Saved Places**: Photon search-as-you-type with Nominatim fallback, map-viewport bias, local recent history, and starred saved places for signed-in users.
- **Privacy-First Check-ins & PWA**: Opt-in auto check-in with automatic 30-day pruning, offline caching for viewed map tiles and saved/shared trips, and Dark/Light themes.

---

## Architecture & Tech Stack

```mermaid
flowchart LR
  U[Browser / installed PWA<br/>React 19 · Vite · Leaflet · Zustand] -->|static files| N[nginx<br/>VPS1]
  U -->|map tiles| T[(tile.openstreetmap.org)]
  N -->|/api| A[Express 5 API<br/>pm2 · Node]
  A --> D[(SQLite via Prisma<br/>users · trips · places<br/>check-ins · feedback)]
  A -->|/route| V[Valhalla in Docker<br/>self-hosted OSM tiles]
  A -->|search| M[(Photon / Nominatim<br/>public OSM)]
  A -.->|experimental, off by default| P[Python planner<br/>+ llama.cpp]
  B[Bots: WhatsApp / Telegram] -->|share URL| N
  N -->|preview bots only| A
```

### Frontend
- **Framework**: React 19, TypeScript, Vite, Workbox PWA
- **Mapping & Visuals**: React-Leaflet, Leaflet, configurable OpenStreetMap tile source (`VITE_TILE_URL`)
- **Styling & UI**: Tailwind CSS, Lucide Icons, Custom HSL Design Tokens
- **State Management**: Zustand (Auth, Theme, Units, Map Viewport)
- **Interactivity**: `@dnd-kit` for drag-and-drop waypoint sorting

### Backend API
- **Runtime & Server**: Node.js (v22+) with Express 5
- **Database & ORM**: SQLite managed via Prisma ORM with versioned migrations
- **Security & Auth**: JWT authentication, Bcrypt password hashing, CORS origin allowlist, rate limiting, and sanitized error responses

### Routing Infrastructure
- **Engine**: Containerized Valhalla C++ routing engine running via Docker (localhost-bound, CPU/RAM capped)
- **Automation**: Scripts in `deploy/valhalla/` for Geofabrik downloads, `osmium` merges, limit patching (`patch-limits.py`), route probes, zero-downtime swaps, and one-command rollback

---

## Quick Start Guide

### Prerequisites
Before running the application locally, ensure your machine has:
- Node.js (version 22 or higher)
- npm (version 10 or higher)
- Docker (required for the Valhalla C++ routing service)
- Git

---

### Step 1: Clone the Repository
Clone the codebase to your local machine:
```bash
git clone https://github.com/CodeSagePath/AnantYatra.git
cd AnantYatra
```

To check out a specific release version (for example, v1.0.0):
```bash
git clone --branch v1.0.0 https://github.com/CodeSagePath/AnantYatra.git
cd AnantYatra
```

---

### Step 2: Start the Valhalla Routing Engine
AnantYatra uses a containerized Valhalla routing engine. Run the interactive Docker manager script:
```bash
./docker-valhalla.sh
```
Select option 1 to start the Valhalla container on port 5005.

---

### Step 3: Configure and Start the Backend Server
Navigate to the server directory, install dependencies, configure environment variables, and initialize the database:

```bash
cd server
npm install
cp .env.example .env
npx prisma migrate deploy
npm run dev
```
The backend API server will listen on `http://localhost:5000`.

---

### Step 4: Configure and Start the Frontend Client
In a new terminal window, navigate to the client directory, install dependencies, and launch Vite:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser to access the application.

---

## Environment Configuration

### Backend Server (`server/.env`)
```env
PORT=5000
DATABASE_URL="file:./db/anantyatra.db"
JWT_SECRET="your_secure_jwt_secret"
ROUTING_HOST="http://localhost:5005"
```

### Frontend Client (`client/.env`)
```env
VITE_API_URL="http://localhost:5000/api"
```

### Tests
```bash
# Backend integration + unit tests
cd server && npm test && npm run test:routing

# Client utility unit tests
cd client && node --test src/utils/*.test.ts
```

---

## Production Deployment Automation

For Linux VPS deployments (using PM2 and Nginx), helper scripts are provided in the project root:

- **Deploy Backend Updates**:
  ```bash
  ./backend-update.sh
  ```
- **Deploy Frontend Updates**:
  ```bash
  ./frontend-update.sh
  ```
- **Manage Docker Routing Container**:
  ```bash
  ./docker-valhalla.sh
  ```

---

## Privacy & Data Credits

- **Privacy**: [privacy.html](https://anantyatra.codesagepath.dev/privacy.html) — Auto check-in is off by default, check-ins expire after 30 days, and no tracking scripts or ads are used.
- **Data & credits**: [attribution.html](https://anantyatra.codesagepath.dev/attribution.html) — Map data © OpenStreetMap contributors (ODbL), routing by Valhalla, place search by Photon & Nominatim.

## What I'd Do Next

- Publish a curated read-only sample trip (`VITE_DEMO_TRIP_URL`) on the sign-in form for one-click exploration without an account.
- Expand routing coverage regions further as disk capacity allows alongside monthly Geofabrik rebuilds.
- Collect real-world trip durations in production to calibrate regional ETA factors (`ETA_FACTORS`), and run the evaluation suite before opening AI trip planning (`feat-010`) beyond owner-only access.

---

## Contributing

Contributions are welcome. If you would like to report a bug or propose a feature:
1. Fork the repository.
2. Create your feature branch (`git checkout -b feature/new-feature`).
3. Commit your changes (`git commit -m 'Add new feature'`).
4. Push to the branch (`git push origin feature/new-feature`).
5. Open a Pull Request with a clear description of your changes.

---

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.
