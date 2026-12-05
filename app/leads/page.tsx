"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Award,
  Building2,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import LeadForm from "@/components/LeadForm";
import LeadDetailsDrawer from "@/components/LeadDetailsDrawer";
import LeadActivityTimeline from "@/components/LeadActivityTimeline";
import LinkedCompanyContacts from "@/components/LinkedCompanyContacts";
import FilterDropdown from "@/components/FilterDropdown";
import {
  LEAD_STATUSES,
  type Lead,
  type LeadStatus,
  type LeadsListResponse,
  type Profile,
} from "@/lib/types";

const PAGE_LIMIT = 10;

type LeadsView = "active" | "won" | "archived";

interface CompanyGroup {
  key: string;
  companyName: string;
  leads: Lead[];
}

function groupLeadsByCompany(leads: Lead[]): CompanyGroup[] {
  const groups = new Map<string, CompanyGroup>();

  for (const lead of leads) {
    const trimmed = lead.company_name?.trim() ?? "";
    const key = trimmed ? trimmed.toLowerCase() : "__independent__";
    const existing = groups.get(key);

    if (existing) {
      existing.leads.push(lead);
    } else {
      groups.set(key, {
        key,
        companyName: trimmed || "Independent / No Company",
        leads: [lead],
      });
    }
  }

  return Array.from(groups.values());
}

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-chestnut/10 text-chestnut border-chestnut/25",
  Contacted: "bg-coffee/10 text-coffee border-coffee/25",
  "Follow-up": "bg-amber-50 text-amber-800 border-amber-200",
  Converted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Lost: "bg-stone-100 text-stone-600 border-stone-200",
};

function getFollowUpUrgency(
  lead: Lead,
  todayIso: string
): "overdue" | "today" | null {
  if (!lead.follow_up_date) return null;
  if (lead.status === "Converted" || lead.status === "Lost") return null;
  if (lead.follow_up_date < todayIso) return "overdue";
  if (lead.follow_up_date === todayIso) return "today";
  return null;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [activeView, setActiveView] = useState<LeadsView>("active");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});

  // Modal, drawer & row action state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [selectedLeadForDetails, setSelectedLeadForDetails] =
    useState<Lead | null>(null);
  const [timelineLead, setTimelineLead] = useState<Lead | null>(null);
  const [leadToArchive, setLeadToArchive] = useState<Lead | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [unarchivingId, setUnarchivingId] = useState<string | null>(null);
  const [companyToSecure, setCompanyToSecure] = useState<{
    companyName: string;
    contacts: Lead[];
  } | null>(null);
  const [selectedClosingContactId, setSelectedClosingContactId] =
    useState<string>("");
  const [securingCompany, setSecuringCompany] = useState(false);
  const [secureCompanyError, setSecureCompanyError] = useState<string | null>(
    null
  );

  // Debounce search input
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setLoading(true);
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // Fetch leads from /api/leads
  useEffect(() => {
    const controller = new AbortController();

    async function fetchLeads() {
      try {
        const params = new URLSearchParams({
          view: activeView,
          page: String(page),
          limit: String(PAGE_LIMIT),
          sort: sortOrder,
        });

        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }
        if (statusFilter && statusFilter !== "All") {
          params.set("status", statusFilter);
        }

        const response = await fetch(`/api/leads?${params.toString()}`, {
          signal: controller.signal,
        });

        const data = (await response.json()) as Partial<LeadsListResponse> & {
          error?: string;
        };

        if (!response.ok) {
          setError(data.error ?? "Failed to load leads.");
          return;
        }

        setError(null);
        setLeads(data.leads ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        if (data.currentUser) {
          setCurrentUser(data.currentUser);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load leads. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchLeads();

    return () => {
      controller.abort();
    };
  }, [activeView, page, debouncedSearch, statusFilter, sortOrder, refreshTick]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setRefreshTick((tick) => tick + 1);
  }, []);

  function switchView(nextView: LeadsView) {
    if (nextView === activeView) return;
    setLoading(true);
    setActiveView(nextView);
    setStatusFilter("All");
    setPage(1);
  }

  function toggleCreatedSort() {
    setLoading(true);
    setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
    setPage(1);
  }

  function openCreateModal() {
    setEditingLead(null);
    setIsFormModalOpen(true);
  }

  function openEditModal(lead: Lead) {
    setEditingLead(lead);
    setIsFormModalOpen(true);
  }

  function closeFormModal() {
    setIsFormModalOpen(false);
    setEditingLead(null);
  }

  function handleFormSuccess() {
    closeFormModal();
    if (!editingLead) {
      setPage(1);
    }
    triggerReload();
    window.dispatchEvent(new Event("leadflow:notifications-updated"));
  }

  async function handleConfirmArchive() {
    if (!leadToArchive) return;
    setArchiving(true);
    setArchiveError(null);

    try {
      const response = await fetch(`/api/leads/${leadToArchive.id}`, {
        method: "DELETE",
      });

      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setArchiveError(result.error ?? "Failed to archive lead.");
        return;
      }

      const wasLastItemOnPage = leads.length === 1 && page > 1;
      setLeadToArchive(null);
      if (wasLastItemOnPage) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      triggerReload();
      window.dispatchEvent(new Event("leadflow:notifications-updated"));
    } catch {
      setArchiveError("An unexpected error occurred while archiving the lead.");
    } finally {
      setArchiving(false);
    }
  }

  async function handleUnarchive(lead: Lead) {
    setUnarchivingId(lead.id);
    setError(null);

    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleted_at: null, archived_by: null }),
      });

      const result = (await response.json()) as {
        lead?: Lead;
        error?: string;
      };

      if (!response.ok) {
        setError(result.error ?? "Failed to unarchive lead.");
        return;
      }

      const wasLastItemOnPage = leads.length === 1 && page > 1;
      if (wasLastItemOnPage) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      triggerReload();
      window.dispatchEvent(new Event("leadflow:notifications-updated"));
    } catch {
      setError("An unexpected error occurred while unarchiving the lead.");
    } finally {
      setUnarchivingId(null);
    }
  }

  async function handleConfirmSecureCompany() {
    if (!companyToSecure) return;
    setSecuringCompany(true);
    setSecureCompanyError(null);

    try {
      const response = await fetch("/api/leads/secure-company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyToSecure.companyName,
          closing_contact_id: selectedClosingContactId || undefined,
        }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        updatedCount?: number;
        error?: string;
      };

      if (!response.ok) {
        setSecureCompanyError(
          result.error ?? "Failed to secure company leads."
        );
        return;
      }

      setCompanyToSecure(null);
      setPage(1);
      triggerReload();
      window.dispatchEvent(new Event("leadflow:notifications-updated"));
    } catch {
      setSecureCompanyError(
        "An unexpected error occurred while securing the company."
      );
    } finally {
      setSecuringCompany(false);
    }
  }

  const isAdmin = currentUser?.role === "admin";
  const todayIso = new Date().toLocaleDateString("en-CA");
  const startItem = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endItem = Math.min(page * PAGE_LIMIT, total);
  const totalColumns = isAdmin ? 9 : 8;
  const companyGroups = useMemo(() => groupLeadsByCompany(leads), [leads]);

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  useEffect(() => {
    if (!timelineLead) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setTimelineLead(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [timelineLead]);

  function renderTimelineInfoButton(lead: Lead) {
    return (
      <button
        type="button"
        onClick={() => setTimelineLead(lead)}
        title="Activity Timeline"
        aria-label={`View activity timeline for ${lead.full_name}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-coffee hover:text-espresso hover:bg-cream transition cursor-pointer"
      >
        <Info className="w-4 h-4" strokeWidth={1.75} />
      </button>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-espresso">
      <Navbar initialProfile={currentUser} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Page Header + Add New Lead */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-wide text-espresso">
              Leads Pipeline
            </h1>
            <p className="mt-1 text-sm text-coffee">
              {isAdmin
                ? "Manage, filter, assign, and review archived leads across the organization."
                : "Track, filter, update, and restore your assigned leads."}
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-espresso hover:bg-mahogany px-4 py-2.5 text-sm font-medium text-white transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            <span>Add New Lead</span>
          </button>
        </div>

        {/* 3 Tabs: Active Pipeline, Secured Clients (Won), Archived */}
        <div
          role="tablist"
          aria-label="Lead views"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-cream/70 border border-stone-200 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "active"}
            onClick={() => switchView("active")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-all cursor-pointer ${
              activeView === "active"
                ? "bg-white text-espresso shadow-xs border border-stone-200/80"
                : "text-coffee hover:text-espresso"
            }`}
          >
            Active Pipeline
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "won"}
            onClick={() => switchView("won")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all cursor-pointer ${
              activeView === "won"
                ? "bg-white text-emerald-800 shadow-xs border border-emerald-200"
                : "text-coffee hover:text-espresso"
            }`}
          >
            <Award className="w-4 h-4 text-emerald-700" strokeWidth={1.75} />
            <span>Secured Clients (Won)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "archived"}
            onClick={() => switchView("archived")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all cursor-pointer ${
              activeView === "archived"
                ? "bg-white text-mahogany shadow-xs border border-stone-200/80"
                : "text-coffee hover:text-espresso"
            }`}
          >
            <Archive className="w-4 h-4 text-coffee" strokeWidth={1.75} />
            <span>Archived</span>
          </button>
        </div>

        {/* Top Filter Bar (Visible & Functional on ALL THREE Tabs) */}
        <section className="rounded-xl bg-white border border-stone-200 p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-coffee/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, or phone..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] pl-10 pr-9 py-2 text-sm text-espresso placeholder:text-stone-400 focus:border-brownie focus:bg-white focus:outline-none focus:ring-2 focus:ring-caramel/30 transition"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-espresso transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter + Sort */}
          <div className="flex flex-col sm:flex-row gap-3">
            <FilterDropdown
              ariaLabel="Filter by status"
              value={statusFilter}
              options={[
                { value: "All", label: "Status" },
                ...LEAD_STATUSES.map((status) => ({
                  value: status,
                  label: status,
                })),
              ]}
              onChange={(nextStatus) => {
                setLoading(true);
                setStatusFilter(nextStatus);
                setPage(1);
              }}
              minWidthClassName="min-w-[145px]"
            />

            <FilterDropdown
              ariaLabel="Sort leads"
              value={sortOrder}
              options={[
                { value: "desc", label: "Newest" },
                { value: "asc", label: "Oldest" },
              ]}
              onChange={(nextSort) => {
                setLoading(true);
                setSortOrder(nextSort as "desc" | "asc");
                setPage(1);
              }}
              minWidthClassName="min-w-[130px]"
            />
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Leads Data Table */}
        <section className="rounded-xl bg-white border border-stone-200 hover:shadow-lg transition-all duration-200 overflow-hidden">
          {loading ? (
            <div className="px-6 py-16 flex flex-col items-center justify-center gap-3 text-coffee">
              <Loader2 className="w-6 h-6 animate-spin text-brownie" />
              <p className="text-sm font-medium">Loading leads...</p>
            </div>
          ) : leads.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-serif text-lg font-medium text-espresso">
                {activeView === "won"
                  ? "No secured clients yet"
                  : activeView === "archived"
                    ? "No archived leads"
                    : "No active leads found"}
              </p>
              <p className="mt-1 text-sm text-coffee">
                {debouncedSearch || statusFilter !== "All"
                  ? "Try adjusting your search or status filter."
                  : activeView === "won"
                    ? "Leads marked as Converted will appear here."
                    : activeView === "archived"
                      ? isAdmin
                        ? "Leads archived by admins or older than 24 hours appear here."
                        : "Leads you archive will appear here."
                      : "Get started by adding your first lead."}
              </p>
              {activeView === "active" &&
                !debouncedSearch &&
                statusFilter === "All" && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-espresso hover:bg-mahogany px-4 py-2 text-xs font-medium text-white transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add New Lead
                  </button>
                )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#FAF6F0]/80 text-[11px] font-semibold uppercase tracking-wider text-coffee">
                    <th className="px-5 py-3.5">Name</th>
                    <th className="px-5 py-3.5">Company</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Phone</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Follow-up Date</th>
                    <th
                      className="px-5 py-3.5"
                      aria-sort={
                        sortOrder === "asc" ? "ascending" : "descending"
                      }
                    >
                      <button
                        type="button"
                        onClick={toggleCreatedSort}
                        title={
                          sortOrder === "desc"
                            ? "Newest first — click to sort oldest first"
                            : "Oldest first — click to sort newest first"
                        }
                        className="group inline-flex items-center gap-1.5 uppercase tracking-wider hover:text-stone-900 transition cursor-pointer select-none"
                      >
                        <span>Created</span>
                        {sortOrder === "desc" ? (
                          <ArrowDown
                            className="w-3.5 h-3.5 text-stone-800 group-hover:text-stone-900 transition-colors"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowUp
                            className="w-3.5 h-3.5 text-stone-800 group-hover:text-stone-900 transition-colors"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </th>
                    {isAdmin && <th className="px-5 py-3.5">Assigned To</th>}
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {companyGroups.map((group) => {
                    const isCollapsed = Boolean(collapsedGroups[group.key]);
                    const contactCount = group.leads.length;
                    const activeContacts = group.leads.filter(
                      (lead) => !lead.deleted_at && lead.status !== "Converted"
                    );
                    const canSecureCompany =
                      activeView === "active" &&
                      group.key !== "__independent__" &&
                      activeContacts.length > 0;
                    const closedThroughContact =
                      activeView === "won"
                        ? group.leads.find((l) => l.is_deal_contact)?.full_name ??
                          group.leads.find((l) => l.closed_through_name)
                            ?.closed_through_name ??
                          null
                        : null;

                    return (
                      <Fragment key={group.key}>
                        {/* Parent Company Row */}
                        <tr
                          role="button"
                          tabIndex={0}
                          aria-expanded={!isCollapsed}
                          onClick={() => toggleGroup(group.key)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleGroup(group.key);
                            }
                          }}
                          className="bg-[#F5EDE2]/80 hover:bg-[#EDE1D0] border-t border-stone-200 cursor-pointer transition-colors select-none"
                        >
                          <td colSpan={totalColumns} className="px-5 py-3">
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/80 border border-cream-border text-brownie shrink-0">
                                  <ChevronDown
                                    className={`w-4 h-4 transition-transform duration-200 ${
                                      isCollapsed ? "-rotate-90" : "rotate-0"
                                    }`}
                                    strokeWidth={2}
                                  />
                                </span>
                                <Building2
                                  className="w-4 h-4 text-coffee shrink-0"
                                  strokeWidth={1.75}
                                />
                                <span className="font-serif text-sm font-semibold text-espresso truncate">
                                  {group.companyName}
                                </span>
                                <span className="inline-flex items-center rounded-full border border-cream-border bg-white px-2.5 py-0.5 text-xs font-medium text-brownie tabular-nums shrink-0">
                                  {contactCount}{" "}
                                  {contactCount === 1 ? "Contact" : "Contacts"}
                                </span>
                                {closedThroughContact && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 shrink-0">
                                    <CheckCircle className="w-3 h-3" />
                                    Closed through: {closedThroughContact}
                                  </span>
                                )}
                              </div>

                              {canSecureCompany && (
                                <div className="flex items-center gap-3 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSecureCompanyError(null);
                                      setSelectedClosingContactId(
                                        activeContacts[0]?.id ?? ""
                                      );
                                      setCompanyToSecure({
                                        companyName: group.companyName,
                                        contacts: activeContacts,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2d4a3e] hover:bg-[#233b31] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    <span>Secure Company</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Child Contact Rows */}
                        {!isCollapsed &&
                          group.leads.map((lead) => {
                            const urgency = getFollowUpUrgency(lead, todayIso);
                            const isGracePeriodRow =
                              isAdmin &&
                              activeView === "active" &&
                              Boolean(lead.deleted_at);
                            const isUnarchiving = unarchivingId === lead.id;

                            return (
                              <tr
                                key={lead.id}
                                className="bg-white hover:bg-[#FAF6F0]/70 transition-all duration-150"
                              >
                                <td className="pl-11 pr-5 py-3.5 min-w-[260px] border-l-2 border-l-caramel/40">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedLeadForDetails(lead)
                                        }
                                        className={`text-left text-sm font-medium whitespace-nowrap transition cursor-pointer hover:underline underline-offset-4 ${
                                          isGracePeriodRow
                                            ? "line-through text-stone-400 hover:text-stone-500"
                                            : "text-espresso hover:text-brownie"
                                        }`}
                                      >
                                        {lead.full_name}
                                      </button>
                                      {lead.lead_source && (
                                        <span className="text-xs text-stone-500 whitespace-nowrap">
                                          • {lead.lead_source}
                                        </span>
                                      )}
                                    </div>
                                    {isGracePeriodRow && (
                                      <div className="pt-0.5">
                                        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-medium text-red-700">
                                          Archived by{" "}
                                          {lead.archived_by_name ?? "Employee"}{" "}
                                          (Moves to archive in 24h)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td
                                  className={`px-5 py-3.5 text-xs whitespace-nowrap ${
                                    isGracePeriodRow
                                      ? "line-through text-stone-400"
                                      : "text-coffee/75"
                                  }`}
                                >
                                  ↳ Contact
                                </td>
                                <td className="px-5 py-3.5 text-sm text-stone-600">
                                  {lead.email || "—"}
                                </td>
                                <td className="px-5 py-3.5 text-sm text-stone-600 tabular-nums">
                                  {lead.contact_number ||
                                  lead.secondary_phone ? (
                                    <div className="space-y-0.5">
                                      {lead.contact_number && (
                                        <div>{lead.contact_number}</div>
                                      )}
                                      {lead.secondary_phone && (
                                        <div className="text-xs text-stone-500">
                                          Alt: {lead.secondary_phone}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="px-5 py-3.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_BADGE_STYLES[lead.status]}`}
                                    >
                                      {activeView === "won" &&
                                      lead.status === "Converted"
                                        ? "Secure"
                                        : lead.status}
                                    </span>
                                    {activeView === "won" &&
                                      lead.is_deal_contact && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
                                          <Award className="w-3 h-3 text-amber-700" />
                                          Deal Contact
                                        </span>
                                      )}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5">
                                  {lead.follow_up_date ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1.5 text-sm text-stone-700 tabular-nums">
                                        <Calendar className="w-3.5 h-3.5 text-coffee/70" />
                                        {lead.follow_up_date}
                                      </span>
                                      {urgency === "overdue" && (
                                        <span className="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                          Overdue
                                        </span>
                                      )}
                                      {urgency === "today" && (
                                        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                          Upcoming Today
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-sm text-stone-400">
                                      Not scheduled
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-sm text-stone-500 tabular-nums whitespace-nowrap">
                                  {new Date(lead.created_at).toLocaleDateString(
                                    "en-CA"
                                  )}
                                </td>
                                {isAdmin && (
                                  <td className="px-5 py-3.5 text-sm text-stone-700">
                                    {lead.assigned_to_name || (
                                      <span className="text-stone-400">
                                        Unassigned
                                      </span>
                                    )}
                                  </td>
                                )}
                                <td className="px-5 py-3.5 text-right">
                                  {activeView === "archived" ? (
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      {renderTimelineInfoButton(lead)}
                                      <button
                                        type="button"
                                        disabled={isUnarchiving}
                                        onClick={() => handleUnarchive(lead)}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-brownie hover:bg-cream hover:border-caramel/50 disabled:opacity-60 transition cursor-pointer"
                                      >
                                        {isUnarchiving ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <ArchiveRestore className="w-3.5 h-3.5" />
                                        )}
                                        <span>Unarchive</span>
                                      </button>
                                    </div>
                                  ) : isGracePeriodRow ? (
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      {renderTimelineInfoButton(lead)}
                                      <button
                                        type="button"
                                        disabled={isUnarchiving}
                                        onClick={() => handleUnarchive(lead)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-brownie hover:bg-cream hover:border-caramel/50 disabled:opacity-60 transition cursor-pointer"
                                      >
                                        {isUnarchiving ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <ArchiveRestore className="w-3.5 h-3.5" />
                                        )}
                                        <span>Unarchive</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setArchiveError(null);
                                          setLeadToArchive(lead);
                                        }}
                                        aria-label={`Archive ${lead.full_name}`}
                                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:text-mahogany hover:bg-cream hover:border-caramel/50 transition cursor-pointer"
                                      >
                                        <Archive className="w-3.5 h-3.5" />
                                        <span>Archive</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      {renderTimelineInfoButton(lead)}
                                      <button
                                        type="button"
                                        onClick={() => openEditModal(lead)}
                                        aria-label={`Edit ${lead.full_name}`}
                                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-brownie hover:bg-cream hover:border-caramel/50 transition cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setArchiveError(null);
                                          setLeadToArchive(lead);
                                        }}
                                        aria-label={`Archive ${lead.full_name}`}
                                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:text-mahogany hover:bg-cream hover:border-caramel/50 transition cursor-pointer"
                                      >
                                        <Archive className="w-3.5 h-3.5" />
                                        <span>Archive</span>
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-t border-stone-200 bg-[#FAF6F0]/50">
            <p className="text-xs sm:text-sm text-coffee">
              Showing{" "}
              <span className="font-semibold text-espresso">{startItem}</span>{" "}
              to <span className="font-semibold text-espresso">{endItem}</span>{" "}
              of <span className="font-semibold text-espresso">{total}</span>{" "}
              leads
            </p>

            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500 mr-2">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((prev) => Math.max(1, prev - 1));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-espresso hover:bg-cream disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((prev) => Math.min(totalPages, prev + 1));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-espresso hover:bg-cream disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Add / Edit Lead Modal */}
      {isFormModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white border border-stone-200 shadow-2xl">
            <LeadForm
              key={editingLead?.id ?? "new"}
              initialLead={editingLead}
              userRole={currentUser?.role}
              currentUserId={currentUser?.id}
              inModal
              onCancel={closeFormModal}
              onSuccess={handleFormSuccess}
            />
          </div>
        </div>
      )}

      {/* Lead Details & Activity Timeline Drawer */}
      <LeadDetailsDrawer
        lead={selectedLeadForDetails}
        isAdmin={Boolean(isAdmin)}
        onClose={() => setSelectedLeadForDetails(null)}
        onEdit={(lead) => openEditModal(lead)}
      />

      {/* Quick Lead Timeline Modal (from Info button) */}
      {timelineLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Activity Timeline: ${timelineLead.full_name}`}
          onClick={() => setTimelineLead(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-white border border-stone-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-stone-200 bg-[#FAF6F0]/80 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-serif text-lg font-semibold text-espresso truncate">
                  Activity Timeline: {timelineLead.full_name}
                </h3>
                {timelineLead.company_name && (
                  <p className="text-xs text-coffee truncate">
                    {timelineLead.company_name}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setTimelineLead(null)}
                aria-label="Close timeline modal"
                className="rounded-lg p-1.5 text-stone-400 hover:text-espresso hover:bg-cream transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-stone-100">
              {timelineLead.company_name && (
                <div className="p-5 bg-[#FAF9F6]">
                  <LinkedCompanyContacts
                    companyName={timelineLead.company_name}
                    excludeLeadId={timelineLead.id}
                  />
                </div>
              )}

              <LeadActivityTimeline
                leadId={timelineLead.id}
                inputId="quick-timeline-modal-note"
                hideHeader
                listMaxHeightClass="max-h-[40vh]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Secure Company Confirmation Modal */}
      {companyToSecure && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-stone-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif text-lg font-semibold text-espresso">
                  Secure Company
                </h3>
                <p className="mt-1 text-sm text-coffee">
                  Are you sure you want to secure all contacts for{" "}
                  <span className="font-semibold text-espresso">
                    {companyToSecure.companyName}
                  </span>
                  ? This will move them to the Secured Clients tab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompanyToSecure(null)}
                aria-label="Close secure company confirmation"
                className="rounded-lg p-1 text-stone-400 hover:text-espresso hover:bg-cream transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-coffee">
                Deal Closed Through Which Contact?
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {companyToSecure.contacts.map((contact) => {
                  const isSelected = selectedClosingContactId === contact.id;
                  return (
                    <label
                      key={contact.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm cursor-pointer transition ${
                        isSelected
                          ? "border-emerald-500 bg-emerald-50/70"
                          : "border-stone-200 bg-[#FAF9F6] hover:bg-cream/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="radio"
                          name="closingContact"
                          value={contact.id}
                          checked={isSelected}
                          onChange={() =>
                            setSelectedClosingContactId(contact.id)
                          }
                          className="accent-emerald-600"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-espresso truncate">
                            {contact.full_name}
                          </p>
                          <p className="text-xs text-coffee truncate">
                            {contact.email ||
                              contact.contact_number ||
                              "No email or phone"}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE_STYLES[contact.status]}`}
                      >
                        {contact.status}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {secureCompanyError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{secureCompanyError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={securingCompany}
                onClick={() => setCompanyToSecure(null)}
                className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-brownie hover:bg-cream transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={securingCompany}
                onClick={handleConfirmSecureCompany}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2d4a3e] hover:bg-[#233b31] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 transition cursor-pointer"
              >
                {securingCompany ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Securing...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Secure Company
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {leadToArchive && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-stone-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif text-lg font-semibold text-espresso">
                  Archive Lead
                </h3>
                <p className="mt-1 text-sm text-coffee">
                  Are you sure you want to archive{" "}
                  <span className="font-semibold text-espresso">
                    {leadToArchive.full_name}
                  </span>
                  ?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeadToArchive(null)}
                aria-label="Close archive confirmation"
                className="rounded-lg p-1 text-stone-400 hover:text-espresso hover:bg-cream transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {archiveError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{archiveError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={archiving}
                onClick={() => setLeadToArchive(null)}
                className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-brownie hover:bg-cream transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archiving}
                onClick={handleConfirmArchive}
                className="inline-flex items-center gap-2 rounded-lg bg-espresso hover:bg-mahogany px-4 py-2 text-sm font-medium text-white disabled:opacity-60 transition cursor-pointer"
              >
                {archiving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Archiving...
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4" />
                    Archive Lead
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
