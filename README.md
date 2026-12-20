# Quad Campus Club (QCC) — V4 Institutional Chapter Command Portal

**ITM (SLS) Baroda University** • Multi-Chapter Governance, Appointment Letters, Certificates, Treasury & Word-Grade Documentation Studio (`AWS_SBG`, `TECHNO_LAB`, `GDGOC`, plus 4th Chapter Coming Soon).

---

## Architecture Overview

- **Frontend (`offer-letter-genrator/`)**: React 19 + Design System Tokens (`src/styles/tokens.css`, light/dark `[data-theme]`, per-chapter `--chapter-accent`) + Reusable UI Primitives (`src/components/ui/`) + Lazy-loaded Studio Modules (`DocumentationEditor`, `TreasurerFinanceHub`, `CertificateStudio`, `SuperAdminConsole`, `DirectorsLeadsHub`).
- **Auth & RBAC**: Supabase Auth (`profiles` table with `status = 'pending'` onboarding -> admin approval) + 8 canonical roles (`admin`, `co_lead`, `legal_doc`, `developer`, `treasurer`, `faculty_advisor`, `media_creative`, `member`) enforced in UI (`src/utils/rbac.js`) and PostgreSQL RLS (`v4_schema.sql`).
- **Serverless API (`api/`)**:
  - `api/send-offer-letter.js` — Authenticated Nodemailer SMTP dispatch (Supabase JWT + role check + `ALLOWED_ORIGINS` CORS + rate limiting; SMTP credentials from env only).
  - `api/news.js` & `api/ai.js` — Server-side proxy for NewsAPI / OpenAI / Groq / OpenRouter (no keys in browser).
  - `api/figma.js` — Server-side Figma REST API frame exporter (`FIGMA_TOKEN` env only).
  - `api/onlyoffice-config.js` — JWT-signed config generator for optional `ONLYOFFICE` Document Server engine.
- **Optional MongoDB Backend (`Offer-Letter-DB/`)**: Express + Mongoose fallback API protected by `ALLOWED_ORIGINS` CORS, rate limiting, and admin JWT + typed confirmation on `/api/seed`.

---

## Role-Based Access Control (8 Canonical Roles)

| Role | Dashboard & My Space | Letter & Docs Studio | Certificates | Team Roster | Finance & Approvals | Branding & Tech Lab | Super Admin & Audit Logs |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `admin` | Full | Full | Issue / Revoke | Full | Override (Reason + Audit) | Full | Full |
| `co_lead` | Full | Full | Issue | Full | Stage 2 Reviewer | View | — |
| `legal_doc` | Full | Full | Issue / Verify | Verify | — | — | — |
| `developer` | Telemetry | Templates | Engine | — | — | Full | — |
| `treasurer` | Full | View | — | View | Stage 1 Submitter | — | — |
| `faculty_advisor` | Full | View | View | View | Stage 3 Reviewer | — | — |
| `media_creative` | Full | View | View | View | — | Full | — |
| `member` | My Space | Own Letter | Own Certs | Directory | — | — | — |

---

## Local Setup

```bash
# 1. Install frontend dependencies
cd offer-letter-genrator
npm install

# 2. Configure environment variables
cp .env.example .env
# Set REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY

# 3. Start development server
npm start

# 4. Run unit tests
npm test -- --watchAll=false src/__tests__/documentationEditor.test.js src/__tests__/v4CoreSuites.test.js
```

---

## Required Environment Variables

### Client (`offer-letter-genrator/.env`)
- `REACT_APP_SUPABASE_URL`
- `REACT_APP_SUPABASE_ANON_KEY`
- `REACT_APP_API_URL` (optional, defaults to `/api` or `http://localhost:5000/api`)
- `REACT_APP_DOC_ENGINE` / `VITE_DOC_ENGINE` (`tiptap` default | `onlyoffice`)
- `VITE_ONLYOFFICE_URL` (only if using ONLYOFFICE)

### Server / Vercel Environment Variables
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `ALLOWED_ORIGINS` (comma-separated frontend origins)
- `AWS_EMAIL_PASS`, `TECHNO_EMAIL_PASS`, `GDGOC_EMAIL_PASS`
- `NEWS_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`
- `FIGMA_TOKEN` (for Figma frame import)
- `ONLYOFFICE_SERVER_URL`, `ONLYOFFICE_JWT_SECRET` (optional)

---

## Database Migrations (Run Manually in Order)
1. `v4_schema.sql` — Core normalized tables, RBAC `profiles`, `verify_certificate` & `verify_offer_letter` RPCs, and RLS policies.
2. `supabase_documents_migration.sql` — `documents`, `document_versions`, RLS, and `documents-originals` / `documents-assets` buckets.
3. `v4_extensions_migration.sql` — `approvals` (with separation-of-duties trigger), `notifications`, `event_attendance`, and `figma-imports` bucket.
4. Optional data migration dry-run: `node scripts/migrate_from_brandings.js` (pass `--apply` to write).
