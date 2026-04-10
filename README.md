# Vidhyalaya Attendance PWA

Production-grade offline-first attendance management for rural schools.

## Stack
- Frontend: React 18 + Vite + PWA (Workbox) + Dexie + Zustand + Recharts
- Backend: Node.js + Express + Mongoose + JWT + bcrypt
- Database: MongoDB

## Project Structure
- `frontend` -> React PWA client
- `backend` -> Express API server

## Environment Variables

### Backend (`backend/.env`)

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/attendease
NODE_ENV=development
JWT_SECRET=replace_with_a_long_random_secret
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
```

## Install

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

## Run

```bash
npm run dev
```

Backend only:

```bash
npm --prefix backend run dev
```

Frontend only:

```bash
npm --prefix frontend run dev
```

## Build Frontend

```bash
npm --prefix frontend run build
```

## MongoDB CSV Import Commands

Create database and import source CSV files:

```bash
mongoimport --uri "mongodb://127.0.0.1:27017/attendease" --collection students --type csv --headerline --file ./data/students.csv
mongoimport --uri "mongodb://127.0.0.1:27017/attendease" --collection teachers --type csv --headerline --file ./data/teachers.csv
mongoimport --uri "mongodb://127.0.0.1:27017/attendease" --collection subjects --type csv --headerline --file ./data/subjects.csv
mongoimport --uri "mongodb://127.0.0.1:27017/attendease" --collection attendance --type csv --headerline --file ./data/attendance.csv
```

## API Endpoints

Public:
- `POST /api/auth/login`

Protected (Bearer JWT):
- `GET /api/students?class=6&section=B`
- `GET /api/students/:id`
- `POST /api/attendance/bulk`
- `GET /api/attendance?student_id=S101&from=2025-03-01&to=2025-04-10`
- `GET /api/reports/classwise?from=2025-03-01&to=2025-04-10`
- `GET /api/reports/monthly?class=6&section=B`
- `GET /api/reports/student/:student_id`

## Offline-First Workflow
- Login online caches teacher credential hash in IndexedDB for offline login.
- Attendance marks are stored locally first in IndexedDB.
- Submissions are queued as `pending` and synced in batches.
- Service Worker uses Background Sync tag `sync-attendance` for retry.
- Reports are cached in IndexedDB snapshots for offline dashboard rendering.
