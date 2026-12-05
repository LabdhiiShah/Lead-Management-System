import Link from "next/link";
import {
  Users,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Award,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import ActionRequiredBanner from "@/components/ActionRequiredBanner";
import {
  LeadsBySourceChart,
  LeadsByStatusChart,
  SalesFunnelChart,
  type FunnelChartDatum,
  type SourceChartDatum,
  type StatusChartDatum,
} from "@/components/DashboardCharts";
import { getAuthenticatedProfile } from "@/lib/supabase/profile";
import type { LeadStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

interface LeadSummaryRow {
  id: string;
  full_name: string;
  company_name: string | null;
  contact_number: string | null;
  lead_source: string | null;
  status: LeadStatus;
  follow_up_date: string | null;
  assigned_to: string | null;
  created_at: string;
}

interface LeaderboardRow {
  id: string;
  employeeName: string;
  totalAssigned: number;
  conversionRate: number;
}

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-chestnut/10 text-chestnut border-chestnut/20",
  Contacted: "bg-coffee/10 text-coffee border-coffee/25",
  "Follow-up": "bg-amber-50 text-amber-800 border-amber-200",
  Converted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Lost: "bg-stone-100 text-stone-600 border-stone-200",
};

export default async function DashboardPage() {
  const { supabase, user, profile } = await getAuthenticatedProfile();

  const isAdmin = profile.role === "admin";
  const todayIso = new Date().toISOString().slice(0, 10);

  let leadsQuery = supabase
    .from("leads")
    .select(
      "id, full_name, company_name, contact_number, lead_source, status, follow_up_date, assigned_to, created_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (!isAdmin) {
    leadsQuery = leadsQuery.eq("assigned_to", user.id);
  }

  const { data: leadsData, error: leadsError } = await leadsQuery;
  const leads: LeadSummaryRow[] = (leadsData as LeadSummaryRow[] | null) ?? [];

  const totalLeads = leads.length;
  const newLeads = leads.filter((lead) => lead.status === "New").length;
  const contactedLeads = leads.filter(
    (lead) => lead.status === "Contacted"
  ).length;
  const followUpLeads = leads.filter(
    (lead) => lead.status === "Follow-up"
  ).length;
  const convertedLeads = leads.filter(
    (lead) => lead.status === "Converted"
  ).length;
  const lostLeads = leads.filter((lead) => lead.status === "Lost").length;

  const statCards = [
    {
      label: "Total Leads",
      value: totalLeads,
      icon: Users,
      topBorder: "border-t-[#3A1010]",
      subtitle: isAdmin ? "Across organization" : "Assigned to you",
    },
    {
      label: "New",
      value: newLeads,
      icon: Sparkles,
      topBorder: "border-t-[#8F3030]",
      subtitle: "Awaiting first contact",
    },
    {
      label: "Follow-up",
      value: followUpLeads,
      icon: Clock,
      topBorder: "border-t-amber-600",
      subtitle: "Scheduled for check-in",
    },
    {
      label: "Converted",
      value: convertedLeads,
      icon: CheckCircle2,
      topBorder: "border-t-emerald-700",
      subtitle: "Successfully closed",
    },
    {
      label: "Lost",
      value: lostLeads,
      icon: XCircle,
      topBorder: "border-t-stone-400",
      subtitle: "Closed without conversion",
    },
  ];

  // Secured Clients (Converted)
  const securedClients = leads.filter((lead) => lead.status === "Converted");

  // Admin datasets
  const funnelData: FunnelChartDatum[] = [
    { stage: "New", count: newLeads, fill: "#8F3030" },
    { stage: "Contacted", count: contactedLeads, fill: "#895737" },
    { stage: "Follow-up", count: followUpLeads, fill: "#C08552" },
    { stage: "Converted", count: convertedLeads, fill: "#15803D" },
  ];

  let employeeStats: LeaderboardRow[] = [];
  const profileNameById = new Map<string, string>();

  if (isAdmin) {
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .order("full_name", { ascending: true });

    const allProfiles =
      (profilesData as Array<{
        id: string;
        full_name: string;
        role: string;
      }> | null) ?? [];

    for (const p of allProfiles) {
      profileNameById.set(p.id, p.full_name);
    }

    const employees = allProfiles.filter((p) => p.role === "employee");

    employeeStats = employees
      .map((employee) => {
        const assigned = leads.filter(
          (lead) => lead.assigned_to === employee.id
        );
        const totalAssigned = assigned.length;
        const converted = assigned.filter(
          (lead) => lead.status === "Converted"
        ).length;
        const conversionRate =
          totalAssigned > 0 ? Math.round((converted / totalAssigned) * 100) : 0;

        return {
          id: employee.id,
          employeeName: employee.full_name,
          totalAssigned,
          conversionRate,
        };
      })
      .sort(
        (a, b) =>
          b.conversionRate - a.conversionRate ||
          b.totalAssigned - a.totalAssigned ||
          a.employeeName.localeCompare(b.employeeName)
      );
  }

  const recentlySecuredClients = securedClients.slice(0, 6);

  // Employee datasets
  const statusData: StatusChartDatum[] = [
    { name: "New", value: newLeads, color: "#8F3030" },
    { name: "Contacted", value: contactedLeads, color: "#895737" },
    { name: "Follow-up", value: followUpLeads, color: "#D97706" },
    { name: "Converted", value: convertedLeads, color: "#15803D" },
    { name: "Lost", value: lostLeads, color: "#78716C" },
  ];

  const sourceCounts = new Map<string, number>();
  for (const lead of leads) {
    const sourceLabel = lead.lead_source?.trim() || "Unspecified";
    sourceCounts.set(sourceLabel, (sourceCounts.get(sourceLabel) ?? 0) + 1);
  }

  const sourceData: SourceChartDatum[] = Array.from(sourceCounts.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  const urgentFollowUps = !isAdmin
    ? leads
        .filter(
          (lead) =>
            Boolean(lead.follow_up_date) &&
            (lead.follow_up_date as string) <= todayIso &&
            lead.status !== "Converted" &&
            lead.status !== "Lost"
        )
        .sort((a, b) =>
          (a.follow_up_date as string).localeCompare(
            b.follow_up_date as string
          )
        )
    : [];

  const recentActiveLeads = leads
    .filter((lead) => lead.status !== "Converted")
    .slice(0, 5);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-espresso">
      <Navbar initialProfile={profile} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        {/* 1. Shared Welcome Header */}
        <section className="space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-wide text-espresso">
            Welcome, {profile.full_name}
          </h1>

          <p className="text-sm text-coffee max-w-2xl">
            {isAdmin
              ? "Monitor organization-wide pipeline velocity, team assignments, and conversions."
              : "Stay on top of your assigned prospects, upcoming follow-ups, and closed deals."}
          </p>
        </section>

        {/* Employee-Only Action Required: Follow-ups Banner */}
        {!isAdmin && urgentFollowUps.length > 0 && (
          <ActionRequiredBanner
            initialFollowUps={urgentFollowUps.map((lead) => ({
              id: lead.id,
              full_name: lead.full_name,
              company_name: lead.company_name,
              contact_number: lead.contact_number,
              follow_up_date: lead.follow_up_date as string,
            }))}
            todayIso={todayIso}
          />
        )}

        {leadsError && (
          <div className="rounded-xl border border-chestnut/30 bg-chestnut/10 px-4 py-3 text-sm text-mahogany">
            Unable to load lead statistics: {leadsError.message}
          </div>
        )}

        {/* 5 Stat Cards (Admin Only) */}
        {isAdmin && (
          <section aria-label="Lead statistics">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {statCards.map(
                ({ label, value, icon: Icon, topBorder, subtitle }) => (
                  <div
                    key={label}
                    className={`rounded-xl bg-white border border-stone-200 border-t-4 ${topBorder} p-5 hover:shadow-lg hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center gap-2 text-stone-600">
                      <Icon
                        className="w-4 h-4 text-coffee shrink-0"
                        strokeWidth={1.5}
                      />
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        {label}
                      </span>
                    </div>

                    <p className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-espresso tabular-nums">
                      {value}
                    </p>

                    <p className="mt-2 text-xs text-coffee">{subtitle}</p>
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* 2. Role-Specific Layouts */}
        {isAdmin ? (
          // ==========================================
          // ADMIN VIEW
          // ==========================================
          <div className="space-y-7">
            {/* Row 1: Sales Funnel Only (Full Width) */}
            <SalesFunnelChart data={funnelData} />

            {/* Row 2: Team Leaderboard Only (Full Width) */}
            <section className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-espresso">
                    Team Leaderboard
                  </h2>
                  <p className="text-xs text-coffee">
                    Employee workload and lead conversion performance
                  </p>
                </div>
                <Link
                  href="/leads"
                  className="group text-xs font-semibold text-brownie hover:text-chestnut inline-flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {employeeStats.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="text-sm font-medium text-espresso">
                    No employees found yet.
                  </p>
                  <p className="mt-1 text-xs text-coffee">
                    Employee conversion metrics will appear here once team
                    members register.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <th className="px-6 py-3">Employee Name</th>
                        <th className="px-6 py-3">Total Leads Assigned</th>
                        <th className="px-6 py-3 text-right">
                          Conversion Rate
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {employeeStats.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FAF6F0]/80 hover:-translate-y-0.5 transition-all duration-150"
                        >
                          <td className="px-6 py-4 text-sm font-medium text-espresso">
                            {row.employeeName}
                          </td>
                          <td className="px-6 py-4 text-sm text-stone-700 tabular-nums">
                            {row.totalAssigned}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center justify-end gap-3">
                              <div className="hidden sm:block w-24 h-1.5 rounded-full bg-stone-200 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-brownie"
                                  style={{ width: `${row.conversionRate}%` }}
                                />
                              </div>
                              <span className="inline-flex items-center rounded-full border border-caramel/40 bg-cream px-2.5 py-0.5 text-xs font-semibold text-espresso tabular-nums">
                                {row.conversionRate}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Row 3: Recently Secured Clients */}
            <section className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-emerald-700" strokeWidth={1.75} />
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-espresso">
                      Recently Secured Clients
                    </h2>
                    <p className="text-xs text-coffee">
                      Converted deals closed across the organization
                    </p>
                  </div>
                </div>
                <Link
                  href="/leads"
                  className="group text-xs font-semibold text-brownie hover:text-chestnut inline-flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {recentlySecuredClients.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-espresso">
                    No secured clients yet.
                  </p>
                  <p className="mt-1 text-xs text-coffee">
                    Leads marked as Converted will appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <th className="px-6 py-3">Client Name</th>
                        <th className="px-6 py-3">Company</th>
                        <th className="px-6 py-3">Closed By</th>
                        <th className="px-6 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {recentlySecuredClients.map((client) => (
                        <tr
                          key={client.id}
                          className="hover:bg-[#FAF6F0]/80 hover:-translate-y-0.5 transition-all duration-150"
                        >
                          <td className="px-6 py-4 text-sm font-medium text-espresso">
                            {client.full_name}
                          </td>
                          <td className="px-6 py-4 text-sm text-stone-600">
                            {client.company_name || "—"}
                          </td>
                          <td className="px-6 py-4 text-sm text-stone-600">
                            {client.assigned_to
                              ? profileNameById.get(client.assigned_to) ?? "—"
                              : "Unassigned"}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                              Secure
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) : (
          // ==========================================
          // EMPLOYEE VIEW
          // ==========================================
          <div className="space-y-7">
            {/* Row 1: Doughnut Chart & Bar Chart */}
            <section
              aria-label="Employee lead analytics"
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <LeadsByStatusChart data={statusData} />
              <LeadsBySourceChart data={sourceData} />
            </section>

            {/* Row 2: Recent Leads Table */}
            <section className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-espresso">
                    Recent Leads
                  </h2>
                  <p className="text-xs text-coffee">
                    Latest active prospects assigned to you
                  </p>
                </div>
                <Link
                  href="/leads"
                  className="group text-xs font-semibold text-brownie hover:text-chestnut inline-flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {recentActiveLeads.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="text-sm font-medium text-espresso">
                    No active leads found yet.
                  </p>
                  <p className="mt-1 text-xs text-coffee">
                    Head over to the Leads workspace to create your first lead.
                  </p>
                  <Link
                    href="/leads"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-espresso px-4 py-2 text-xs font-medium text-white hover:bg-mahogany transition"
                  >
                    Create a Lead
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <th className="px-6 py-3">Lead</th>
                        <th className="px-6 py-3">Company</th>
                        <th className="px-6 py-3">Follow-up Date</th>
                        <th className="px-6 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {recentActiveLeads.map((lead) => (
                        <tr
                          key={lead.id}
                          className="hover:bg-[#FAF6F0]/80 hover:-translate-y-0.5 transition-all duration-150"
                        >
                          <td className="px-6 py-4 text-sm font-medium text-espresso">
                            {lead.full_name}
                          </td>
                          <td className="px-6 py-4 text-sm text-stone-600">
                            {lead.company_name || "—"}
                          </td>
                          <td className="px-6 py-4 text-sm text-stone-500 tabular-nums">
                            {lead.follow_up_date || "Not scheduled"}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[lead.status]}`}
                            >
                              {lead.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Row 3: My Secured Clients */}
            <section className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-[#FAF6F0]/60">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-emerald-700" strokeWidth={1.75} />
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-espresso">
                      My Secured Clients
                    </h2>
                    <p className="text-xs text-coffee">
                      Clients you have successfully converted and won
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                  {securedClients.length} Won
                </span>
              </div>

              {securedClients.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-espresso">
                    No secured clients yet.
                  </p>
                  <p className="mt-1 text-xs text-coffee">
                    Once you convert a lead, they will be celebrated here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {securedClients.map((client) => (
                    <li
                      key={client.id}
                      className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF6F0]/80 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-semibold text-espresso">
                          {client.full_name}
                        </p>
                        <p className="text-xs text-coffee">
                          {client.company_name || "Independent Client"}
                        </p>
                      </div>
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        Converted
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
