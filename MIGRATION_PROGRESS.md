# The Club Query — V4 Migration Progress

Status legend: `[ ]` todo | `[-]` doing | `[x]` done

## Area 1: Security
- [ ] 1.1 Replace client-side password checks (`AuthScreen.js`, `SuperAdminConsole.js`, `App.js`) with Supabase Auth + `profiles` (pending signup -> admin approval)
- [ ] 1.2 Remove `GLOBAL_SMTP` sync & Gmail App Password storage (`reactEmailService.js`, `api/send-offer-letter.js`); SMTP creds from env only
- [ ] 1.3 Protect `api/send-offer-letter.js` & `Offer-Letter-DB/server.js` (Supabase JWT, role check, CORS `ALLOWED_ORIGINS`, rate limit, gate `/api/seed`)
- [ ] 1.4 Remove fake `AUTHENTIC_VERIFIED` fallback in `certificateVaultService.js`; use `verify_certificate` & `verify_offer_letter` RPCs
- [ ] 1.5 Sanitize every `dangerouslySetInnerHTML` and email-template interpolation (`DOMPurify` + escaping)
- [ ] 1.6 Verify `supabaseClient.js` has no fallback URL/key (already done; verify)
- [ ] 1.7 Move NewsAPI/OpenAI/Groq/OpenRouter calls into `api/news.js` & `api/ai.js`; remove API keys from localStorage
- [ ] 1.8 Remove committed credential/brand-asset PDFs from repo & add to `.gitignore`

## Area 2: Database & Data Layer
- [ ] 2.1 Rewrite `src/services/*` onto `v4_schema.sql` normalized tables (domain services + shared error wrapper + Realtime)
- [ ] 2.2 Move base64 images to Supabase Storage with client-side compression
- [ ] 2.3 Persist `DirectorsLeadsHub` (`meetings`, `cloud_services`, `outreach_partners`)
- [ ] 2.4 Align enums (`GDGOC` in Mongo models, unified role names, `registerSupabaseUser` fix)
- [ ] 2.5 Add new migration SQL (`documents`, `document_versions`, `approvals`, `notifications`, `event_attendance`, RLS, buckets)
- [ ] 2.6 Write `scripts/migrate_from_brandings.js` (dry-run by default)
- [ ] 2.7 Restrict `localStorage` to read cache only

## Area 3: Design System & Global Shell
- [x] 3.1 `src/styles/tokens.css` (light/dark `[data-theme]`, WCAG AA, `--chapter-accent`)
- [x] 3.2 `src/components/ui/` primitives (add `ConfirmDialog` + `DropdownMenu` + `DataTable` row selection/col visibility)
- [x] 3.3 Sidebar (`Workspace` / `Admin`, collapsible rail, slim storage bar, mobile bottom nav)
- [x] 3.4 TopBar & Command Palette (wire `notifications` table into dropdown)
- [x] 3.5 Consistent `"The Club Query"` branding + dynamic title/favicon
- [ ] 3.6 Progressively split `App.css` into per-component CSS modules
- [x] 3.7 Dashboard overhaul (KPIs, sparklines, Needs Attention, Quick Actions, News cards)

## Area 4: Team Roster Redesign
- [ ] 4.1 Fix header KPIs & General Members classification logic + tests
- [ ] 4.2 Single-row toolbar + `More` menu + move Reseed to Super Admin Danger Zone
- [ ] 4.3 Bulk selection bar, per-row `⋯` menu, copyable ref ID, virtualization, grid view
- [ ] 4.4 Fuzzy duplicate detection + side-by-side Merge tool (`member_history`)
- [ ] 4.5 Bulk CSV/Excel import with preview, validation, dry-run

## Area 5: Finance & Swags Hub Redesign
- [ ] 5.1 5 main tabs (`Swags`, `Budgets`, `Vouchers`, `Sponsorships`, `Hardware`) + single role filter
- [ ] 5.2 Clickable KPI cards (Sanctioned Budget, Spent, Inflows, Swag kits)
- [ ] 5.3 Approval pipeline (`approvals` table, separation of duties in DB/RLS + UI, horizontal stepper, Super Admin override with reason)
- [ ] 5.4 Swag table (stock from `swag_movements`, column visibility, chips, claim flow, manifest PDF)
- [ ] 5.5 Budgets, Vouchers (receipt upload/preview), Sponsorships, Hardware (overdue alerts)
- [ ] 5.6 Monthly spend & category reports (CSV + PDF)

## Area 6: Letter Studio & Documentation Editor
- [x] 6.1-6.5 Letter Studio 2-tab shell, 3-column Team tab, TipTap Documentation Editor, Word `.docx` import + Fidelity Report + ONLYOFFICE adapter, Figma import (verify polish & integration)

## Area 7: New Features
- [ ] 7.1 Approval Inbox + in-app notifications
- [ ] 7.2 Certificate revoke with reason
- [ ] 7.3 Bulk certificate email with retry queue & per-recipient status
- [ ] 7.4 Event QR check-in + one-click certificate issue
- [ ] 7.5 "My Space" page for members
- [ ] 7.6 Admin Audit Log viewer with filters & CSV export

## Area 8: Tooling, Tests & Docs
- [ ] 8.1 Migrate CRA to Vite; remove `--legacy-peer-deps` & `CI=false`; update `vercel.json` & GitHub Pages workflow
- [ ] 8.2 Split monoliths (`TreasurerFinanceHub`, `SuperAdminConsole`, `App.js` hooks)
- [ ] 8.3 Remove duplicates (`offer-letter-genrator/api/send-offer-letter.js`, duplicate `create_users_table.sql`, rename `BULK VIEW.jsx`, move scratch scripts, unify `nodemailer`)
- [ ] 8.4 Full Jest/Vitest suite (RBAC 8 roles, verification, separation of duties, swag stock, roster classification, merge fields, docx import) + ESLint + Prettier
- [ ] 8.5 Accessibility & responsive audit (`360px`, `768px`, `1280px`, `1920px`)
- [ ] 8.6 Rewrite `README.md` + Final Report
