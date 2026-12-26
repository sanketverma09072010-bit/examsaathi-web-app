# ExamSaathi v2 — Fully Integrated Full-Stack Govt & GATE Exam Prep Portal

A full-stack semester mini-project built with **Node.js, Express.js, HTML5, CSS3, and Vanilla JavaScript**, with complete backend integration across all modules.

## Backend Integrations Added (v2)
1. **Token-Based Authentication (`Authorization: Bearer <token>`)**:
   - `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/demo` issue secure session tokens stored in `data/db.json`.
   - `GET /api/auth/me` validates sessions on page reload; `POST /api/auth/logout` revokes tokens on the server.
   - All protected endpoints verify identity via `requireAuth` middleware instead of trusting client-sent emails.
2. **Server-Aggregated Dashboard (`GET /api/dashboard`)**:
   - Calculates test counts, average accuracy, saved notes count, doubt count, and recent test history on the server.
3. **Server-Side Notes Search, Filter & Bookmarks**:
   - `GET /api/notes?exam=...&q=...&savedOnly=true` filters notes on the backend.
   - `POST /api/notes/:id/bookmark` toggles per-user bookmarks in `data/db.json`.
4. **Tamper-Proof Server-Side Mock Test Grading**:
   - `GET /api/mock-tests/:exam` strips answers and explanations before sending questions to the browser.
   - `POST /api/mock-tests/:exam/submit` grades user answers on the server, saves the score to history, and returns the detailed answer key.
5. **Authenticated Doubt Forum**:
   - Server-side search/filter (`GET /api/doubts?exam=...&q=...`), per-user upvote toggling (prevents duplicate upvotes), author-only resolve toggle, and `DELETE /api/doubts/:id`.

## How to Run
```bash
npm install
npm start
```
Open **http://localhost:3000** in your browser.
