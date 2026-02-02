# Copilot Instructions for Sezgin Test Reports

## Project Overview
- **Framework:** Next.js (App Router), TypeScript, Tailwind CSS, Supabase (auth + data)
- **Purpose:** Corporate test report management with visitor serial number query flow and admin panel.
- **i18n:** Route-based, e.g., `/tr`, `/en`, `/de`.

## Key Architecture & Patterns
- **App Structure:**
  - `app/`: Next.js routes, including admin and public flows.
  - `features/`: UI and logic modules (admin-dashboard, logs, products, serial-query, etc.).
  - `services/`: Business logic and API communication (e.g., `serialQueryService.ts`, `reportTemplatesService.ts`).
  - `lib/`: Utilities (i18n, errors, formatters, validation).
  - `config/`: Configuration files.
- **Admin Panel:**
  - Auth via Supabase; role/active checks in `public.user_profiles`.
  - Sidebar navigation, theme switching, and modal-based confirmations.
- **Storage:**
  - Buckets: `brand_logos`, `products` (public read, admin write).
  - File constraints: PNG/JPG/SVG, max 5MB, width limits for logos.
- **DB Structure:**
  - See `README.md` for tables: `products`, `product_translations`, `production_items`, `product_report_templates`.

## Developer Workflows
- **Install dependencies:** `npm install`
- **Start dev server:** `npm run dev`
- **Environment:** Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
- **Admin allowlist (dev):** Add `ADMIN_EMAILS` to `.env.local` for temporary access.
- **Supabase schema changes:** Restart dev server after key changes.

## UI/UX Conventions
- **Search & Sort:** All lists support search and A-Z/Z-A or column sort.
- **Modals:** Use in-app modals for alerts/confirmations (not browser dialogs).
- **Icons:** Action buttons use icons with tooltips.
- **Password fields:** Show strength suggestions and visibility toggle.
- **Export:** Excel export for products/users, filename format: `urunler-YYYY-MM-DD.xlsx`.

## Integration & Communication
- **Supabase:** Used for auth, data, and storage. See `services/` and `lib/` for API usage.
- **i18n:** Dictionary files in `i18n/`, loaded per route.
- **Theme:** Controlled via `html.dark` class, see `app/globals.css`.

## Examples
- **Service pattern:** See `services/report-templates/reportTemplatesService.ts` for API logic.
- **UI pattern:** See `features/admin-dashboard/Sidebar.tsx` for navigation and theme logic.
- **i18n usage:** See `lib/i18n/t.ts` and `i18n/` dictionaries.

## Notes
- **Do not use browser alerts/confirms.**
- **Follow file/folder naming conventions.**
- **Reference `README.md` for DB and workflow details.**
