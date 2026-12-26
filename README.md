# ExamGuard – Advanced MERN Examination System
Premium online examination starter: React + Vite + Tailwind, Express + TypeScript, MongoDB/Mongoose, JWT, bcrypt.

## Included
- Student/admin roles, JWT login/register, password hashing
- Admin exam creation with MCQs, publish/unpublish
- Student exam portal, countdown, submission and automatic scoring
- Student result history, admin attempt list and dashboard metrics
- MongoDB models, protected REST APIs, seed script

## Run locally
Prerequisites: Node.js 20+ and MongoDB (Atlas or local).

### Backend
```bash
cd server
npm install
```
Copy `.env.example` to `.env`, then set `MONGODB_URI` and a long random `JWT_SECRET`.
```bash
npm run seed
npm run dev
```
API: http://localhost:5000

### Frontend (new terminal)
```bash
cd client
npm install
```
Copy `.env.example` to `.env`, keep `VITE_API_URL=http://localhost:5000/api`.
```bash
npm run dev
```
Open http://localhost:5173

### Demo accounts
Admin: `admin@examguard.dev` / `Admin@12345`
Student: `student@examguard.dev` / `Student@12345`

## API
- POST `/api/auth/register`, POST `/api/auth/login`, GET `/api/auth/me`
- GET `/api/dashboard/stats`
- GET/POST `/api/exams`, GET `/api/exams/:id`, PATCH `/api/exams/:id/publish`
- POST `/api/exams/:id/attempts`
- GET `/api/attempts/mine` (student), GET `/api/attempts` (admin)

## Deploy
Backend: Render, root `server`, build `npm install && npm run build`, start `npm start`; set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`.
Frontend: Vercel, root `client`, build `npm run build`; set `VITE_API_URL` to deployed API `/api`.

## Important
This is a learning project, not a high-stakes proctoring system. Client-side timers can be manipulated; server validates elapsed time at submission. Before real institutional use add proctoring, audit logs, rate limiting, email verification, password reset, monitoring, backups, accessibility and security review. Auth token is stored in localStorage for simplicity; prefer secure HttpOnly cookies with CSRF protection for production.
