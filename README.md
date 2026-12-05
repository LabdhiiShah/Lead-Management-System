# LeadFlow — Lead Management System

A full-stack **Lead Management System** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **Supabase** (Auth + PostgreSQL + Row Level Security). Designed with a premium warm brown/cream aesthetic.

- **Live Application:** http://leadflow-l0b3fv8wl-labdhi4.vercel.app/
- **GitHub Repository:** https://github.com/LabdhiiShah/Lead-Management-System

---

## Features

- **Authentication & Route Protection**
  - Username-based Login, 3-field Employee Sign Up, and Logout.
  - Next.js Middleware (`middleware.ts`) protecting `/dashboard` and `/leads` while refreshing Supabase SSR sessions.
- **Role-Based Access Control (RBAC)**
  - **Admin:** Views organization-wide metrics, interactive charts, team leaderboards, and all leads; can assign/reassign any lead via the **Assign To** dropdown.
  - **Employee:** Views only leads assigned to them; **Assign To** dropdown is hidden and leads auto-assign to self.
  - REST API routes enforce `403 Forbidden` if an employee attempts to edit/delete a lead not assigned to them.
- **Smart Archiving (Soft Delete)**
  - Employees can archive leads. Admins see a 24-hour grace period with strike-throughs before it permanently moves to the archive.
- **Secured Clients (Won)**
  - A dedicated pipeline for closed deals. Admin can secure an entire company at once.
- **Communication Timeline**
  - A built-in activity log inside the Edit modal to track notes, status changes, and reassignments with timestamps.
- **SSR Analytics Dashboard (`/dashboard`)**
  - 5 real-time stat cards.
  - **Recharts** visualizations: Sales Funnel (Admin), Lead Status Doughnut, and Lead Source Bar Chart.
- **Full Leads Workspace (`/leads`)**
  - Debounced Search, Status filters, Date sorting, and Pagination.
  - Grouping leads by Company into collapsible parent-child rows.
  - Smart **Overdue** badges and duplicate lead detection.

---

## SSR vs. CSR Implementation

This project utilizes a hybrid rendering approach to maximize both performance and user experience:

- **Server-Side Rendering (SSR) - Dashboard (`/dashboard`):** 
  Built using Next.js Server Components. It fetches the user's profile, role, and aggregated lead statistics directly from the database on the server. This ensures the dashboard loads instantly with pre-rendered data, eliminating loading spinners, and preventing sensitive database queries from being exposed to the client.
  
- **Client-Side Rendering (CSR) - Leads Table (`/leads`):** 
  Built using Client Components. Features like real-time search, status filtering, sorting, and pagination require high interactivity. By fetching this data via our REST API on the client side, we can update the table instantly without triggering a full page reload, providing a snappy, app-like feel.

---

## 🛠️ Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS + `lucide-react`
- **Charts:** Recharts
- **Backend & Auth:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`)

---

## 📦 Local Setup

### 1. Install Dependencies
Run the following command to install all required packages:
```bash
npm install
```

### 2. Configure Environment Variables
First, you need to set up your environment variables. Copy the provided `.env.example` file to create a new `.env.local` file in the root directory using the following command:
```bash
cp .env.example .env.local
```

### 3. Configure Supabase Auth
Next, navigate to your Supabase Dashboard → Authentication → Sign In / Providers → Email. Ensure that the "Confirm email" toggle is turned OFF. This allows for an instant sign-up redirect to the /dashboard without requiring the user to verify their email address first.

### 4. Set Up Database Schema & RLS Policies
To initialize your database, open your Supabase Dashboard and go to the SQL Editor. Copy and run the entire script provided in the schema.sql file located in the root of this repository. This single script will automatically create the profiles, leads, and lead_activities tables, enable all necessary Row Level Security (RLS) policies, create the helper functions required for the username-based login, and generate performance indexes for fast searching.

### 5. Run the Development Server
Finally, start the local development server by running:

```bash
npm run dev
```   
Open http://localhost:3000 in your browser to view and test the application.
