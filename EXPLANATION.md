# Architecture Explanation: SSR Dashboard vs. CSR Leads Management

This application intentionally combines **Server-Side Rendering (SSR)** and **Client-Side Rendering (CSR)** in Next.js App Router so each route uses the rendering model best suited to its workload.

---

## 1. Dashboard (`/dashboard`) — Server-Side Rendering (SSR)

**File:** `app/dashboard/page.tsx`  
**Chart Island:** `components/DashboardCharts.tsx` (`"use client"`)

### How It Works
- `app/dashboard/page.tsx` is an `async` React Server Component (`export const dynamic = "force-dynamic"`).
- On every request, the server creates an authenticated Supabase client via `lib/supabase/server.ts` (`cookies()`), verifies the user with `supabase.auth.getUser()`, and fetches their `profiles` record via `getAuthenticatedProfile()`.
- Based on `profile.role`, the server queries `leads` directly in PostgreSQL:
  - **Admin:** fetches all leads in the system.
  - **Employee:** filters `.eq("assigned_to", user.id)` on the server.
- The server computes the 5 KPI stat counts (**Total**, **New**, **Follow-up**, **Converted**, **Lost**), status distribution, and lead-source counts, then passes the serialized summary props down to the client chart island (`DashboardCharts`) and renders the **Recent Leads** table.

### Why SSR Here?
1. **No Client Loading Waterfall:** Authentication, role checks, and database queries run on the server before HTML is streamed—avoiding a flash of empty stat cards or loading spinners.
2. **Reduced Client Bundle & Credential Safety:** Database querying stays on the server; only the aggregated chart arrays and recent lead summaries are serialized to the browser.
3. **Hybrid Interactivity:** Wrapping only the Recharts visualizations (`PieChart` Doughnut & `BarChart`) in a small `"use client"` boundary (`components/DashboardCharts.tsx`) keeps data fetching on the server while enabling interactive tooltips and responsive resizing on the client.

---

## 2. Leads Workspace (`/leads`) — Client-Side Rendering (CSR) + REST API

**File:** `app/leads/page.tsx` (`"use client"`)  
**API Routes:** `app/api/leads/route.ts` (`GET`, `POST`) and `app/api/leads/[id]/route.ts` (`PUT`, `DELETE`)

### How It Works
- `app/leads/page.tsx` manages interactive UI state in React:
  - Debounced search query (`search`)
  - Status dropdown filter (`status`)
  - Sort order (`sort=asc|desc`)
  - Pagination (`page`, `limit=10`)
  - Modal state for Create/Edit (`components/LeadForm.tsx`) and Delete Confirmation
- Whenever filters, search, sorting, pagination, or mutations occur, the page calls `/api/leads` or `/api/leads/[id]` using `fetch()`.
- On the server, the Next.js Route Handlers validate the user's session via `getApiUserAndProfile()`, enforce role-based scoping, validate payloads (`validateLeadPayload`), and return `401 Unauthorized` or `403 Forbidden` when an employee tries to modify or delete a lead not assigned to them.

### Why CSR + REST API Here?
1. **Fluid Interactive Filtering:** Searching by name/email/phone, switching status filters, changing sort order, and paging through results happen smoothly without full-page reloads.
2. **Centralized Server Enforcement:** Even though `/leads` is client-rendered, all mutations (`POST`, `PUT`, `DELETE`) pass through dedicated REST API endpoints that enforce `403 Forbidden` ownership checks and validate `assigned_to` / `created_by` before hitting Supabase—backed up by Supabase Row Level Security (RLS) in PostgreSQL.
3. **Clean Modal CRUD:** Creating, editing, and deleting leads update state and re-fetch the current filtered page immediately.

---

## Summary Comparison

| Concern | `/dashboard` (SSR) | `/leads` (CSR + API Routes) |
| :--- | :--- | :--- |
| **Primary Goal** | Fast initial KPI overview & charts | High-frequency search, filter, sort, pagination & CRUD |
| **Data Fetching** | Server Component (`lib/supabase/server.ts`) | `fetch("/api/leads")` from `useEffect` |
| **RBAC Enforcement** | Server-side query scoping + RLS | Route Handlers (`403 Forbidden`) + RLS |
| **Interactive Parts** | `DashboardCharts` (Recharts tooltips) | Search bar, filters, pagination, Add/Edit/Delete modals |
