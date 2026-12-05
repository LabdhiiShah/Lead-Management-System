import { NextResponse, type NextRequest } from "next/server";
import { logLeadActivity } from "@/lib/supabase/activities";
import {
  getApiUserAndProfile,
  validateLeadPayload,
} from "@/lib/supabase/api-auth";
import { LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/types";

function sanitizeOrFilterValue(value: string): string {
  return value.replace(/[,()%_\\]/g, " ").trim();
}

export async function GET(request: NextRequest) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;
  const isAdmin = profile.role === "admin";
  const { searchParams } = request.nextUrl;

  // Duplicate check before creating a new lead
  if (searchParams.get("checkDuplicate") === "true") {
    const email = sanitizeOrFilterValue(searchParams.get("email") ?? "");
    const company = sanitizeOrFilterValue(searchParams.get("company") ?? "");

    if (!email && !company) {
      return NextResponse.json({ exists: false });
    }

    const conditions: string[] = [];
    if (email) {
      conditions.push(`email.ilike.${email}`);
    }
    if (company) {
      conditions.push(`company_name.ilike.${company}`);
    }

    const { data: matches, error: dupError } = await supabase
      .from("leads")
      .select("id, full_name, company_name, email")
      .is("deleted_at", null)
      .or(conditions.join(","))
      .limit(1);

    if (dupError) {
      return NextResponse.json({ exists: false, match: null });
    }

    const match = matches?.[0] ?? null;
    return NextResponse.json({
      exists: Boolean(match),
      match: match
        ? {
            id: match.id as string,
            full_name: match.full_name as string,
            company_name: (match.company_name as string | null) ?? null,
            email: (match.email as string | null) ?? null,
          }
        : null,
    });
  }

  // Linked contacts at the same company (for Lead Info modal)
  if (searchParams.get("companyContacts") === "true") {
    const company = sanitizeOrFilterValue(searchParams.get("company") ?? "");
    const excludeId = searchParams.get("excludeId")?.trim() ?? "";

    if (!company) {
      return NextResponse.json({ contacts: [] });
    }

    let contactsQuery = supabase
      .from("leads")
      .select("id, full_name, email, contact_number, status")
      .is("deleted_at", null)
      .ilike("company_name", company)
      .order("created_at", { ascending: false });

    if (excludeId) {
      contactsQuery = contactsQuery.neq("id", excludeId);
    }

    if (!isAdmin) {
      contactsQuery = contactsQuery.eq("assigned_to", user.id);
    }

    const { data: contactsData, error: contactsError } = await contactsQuery;

    if (contactsError) {
      return NextResponse.json(
        { error: contactsError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ contacts: contactsData ?? [] });
  }

  const rawSearch = searchParams.get("search") ?? "";
  const safeSearch = sanitizeOrFilterValue(rawSearch);
  const statusParam = searchParams.get("status")?.trim() ?? "";
  const rawView = (
    searchParams.get("view") ??
    searchParams.get("tab") ??
    "active"
  )
    .trim()
    .toLowerCase();
  const view =
    rawView === "won" || rawView === "secured"
      ? "won"
      : rawView === "archived"
        ? "archived"
        : "active";
  const sortParam = searchParams.get("sort")?.trim().toLowerCase() ?? "desc";

  const parsedPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const parsedLimit = Number.parseInt(searchParams.get("limit") ?? "10", 10);
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, 100)
      : 10;

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const oneDayAgoIso = new Date(
    Date.now() - 24 * 60 * 60 * 1000
  ).toISOString();

  let query = supabase
    .from("leads")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: sortParam === "asc" })
    .range(from, to);

  if (!isAdmin) {
    query = query.eq("assigned_to", user.id);
  }

  if (view === "active") {
    if (isAdmin) {
      query = query.or(
        `deleted_at.is.null,and(deleted_at.gte.${oneDayAgoIso},archived_by.neq.${user.id})`
      );
    } else {
      query = query.is("deleted_at", null);
    }

    if (statusParam && LEAD_STATUSES.includes(statusParam as LeadStatus)) {
      query = query.eq("status", statusParam);
    } else {
      query = query.neq("status", "Converted");
    }
  } else if (view === "won") {
    query = query.is("deleted_at", null).eq("status", "Converted");

    if (
      statusParam &&
      statusParam !== "All" &&
      statusParam !== "Converted" &&
      LEAD_STATUSES.includes(statusParam as LeadStatus)
    ) {
      query = query.eq("status", statusParam);
    }
  } else {
    // view === "archived"
    if (isAdmin) {
      query = query.or(
        `deleted_at.lt.${oneDayAgoIso},and(deleted_at.not.is.null,archived_by.eq.${user.id})`
      );
    } else {
      query = query.not("deleted_at", "is", null).eq("archived_by", user.id);
    }

    if (statusParam && LEAD_STATUSES.includes(statusParam as LeadStatus)) {
      query = query.eq("status", statusParam);
    }
  }

  if (safeSearch) {
    query = query.or(
      `full_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%,contact_number.ilike.%${safeSearch}%,secondary_phone.ilike.%${safeSearch}%`
    );
  }

  const { data, count, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data as Lead[] | null) ?? [];

  const profileIds = Array.from(
    new Set(
      rows
        .flatMap((row) => [row.assigned_to, row.archived_by])
        .filter(Boolean)
    )
  ) as string[];

  const nameById = new Map<string, string>();
  if (profileIds.length > 0) {
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", profileIds);

    for (const p of profilesData ?? []) {
      nameById.set(p.id as string, p.full_name as string);
    }
  }

  const companyNames = Array.from(
    new Set(
      rows
        .map((row) => sanitizeOrFilterValue(row.company_name ?? ""))
        .filter(Boolean)
    )
  );

  const companyCounts = new Map<string, number>();
  if (companyNames.length > 0) {
    let countQuery = supabase
      .from("leads")
      .select("company_name")
      .is("deleted_at", null)
      .or(companyNames.map((name) => `company_name.ilike.${name}`).join(","));

    if (!isAdmin) {
      countQuery = countQuery.eq("assigned_to", user.id);
    }

    const { data: companyRows } = await countQuery;
    for (const r of companyRows ?? []) {
      const normalized =
        typeof r.company_name === "string"
          ? r.company_name.trim().toLowerCase()
          : "";
      if (normalized) {
        companyCounts.set(normalized, (companyCounts.get(normalized) ?? 0) + 1);
      }
    }
  }

  const dealContactIds = new Set<string>();
  const closedThroughByLeadId = new Map<string, string>();

  if (view === "won" && rows.length > 0) {
    const wonIds = rows.map((row) => row.id);
    const { data: wonActivities } = await supabase
      .from("lead_activities")
      .select("lead_id, action, details, created_at")
      .in("lead_id", wonIds)
      .in("action", ["Deal Closed Contact", "Secured Company"])
      .order("created_at", { ascending: false });

    const nameByLeadId = new Map<string, string>(
      rows.map((row) => [row.id, row.full_name])
    );

    for (const act of wonActivities ?? []) {
      const leadId = act.lead_id as string;
      const action = act.action as string;
      const details = (act.details as string | null) ?? "";

      if (action === "Deal Closed Contact") {
        dealContactIds.add(leadId);
        if (!closedThroughByLeadId.has(leadId)) {
          const contactName = nameByLeadId.get(leadId);
          if (contactName) closedThroughByLeadId.set(leadId, contactName);
        }
      } else if (
        action === "Secured Company" &&
        !closedThroughByLeadId.has(leadId)
      ) {
        const match = details.match(/\(Deal closed through ([^)]+)\)/);
        if (match?.[1]) {
          closedThroughByLeadId.set(leadId, match[1]);
        }
      }
    }
  }

  const leads: Lead[] = rows.map((lead) => {
    const normalizedCompany = lead.company_name?.trim().toLowerCase() ?? "";

    return {
      ...lead,
      assigned_to_name: lead.assigned_to
        ? nameById.get(lead.assigned_to) ?? null
        : null,
      archived_by_name: lead.archived_by
        ? nameById.get(lead.archived_by) ?? null
        : null,
      is_deal_contact: view === "won" ? dealContactIds.has(lead.id) : false,
      closed_through_name:
        view === "won" ? closedThroughByLeadId.get(lead.id) ?? null : null,
      company_contact_count: normalizedCompany
        ? companyCounts.get(normalizedCompany) ?? 1
        : 0,
    };
  });

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return NextResponse.json({
    leads,
    total,
    page,
    limit,
    totalPages,
    currentUser: profile,
  });
}

export async function POST(request: NextRequest) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateLeadPayload(body);
  if (validation.error || !validation.data) {
    return NextResponse.json(
      { error: validation.error ?? "Validation failed." },
      { status: 400 }
    );
  }

  const assignedTo =
    profile.role === "admin" ? validation.data.assigned_to : user.id;

  const { data, error } = await supabase
    .from("leads")
    .insert({
      ...validation.data,
      assigned_to: assignedTo,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const createdLead = data as Lead;

  let activityDetails = `${profile.full_name} created this lead (Status: ${createdLead.status})`;
  if (assignedTo && assignedTo !== user.id) {
    const { data: assignee } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", assignedTo)
      .single();

    if (assignee?.full_name) {
      activityDetails = `${profile.full_name} created this lead and assigned it to ${assignee.full_name}`;
    }
  }

  await logLeadActivity(supabase, {
    leadId: createdLead.id,
    userId: user.id,
    action: "Created Lead",
    details: activityDetails,
  });

  return NextResponse.json({ lead: createdLead }, { status: 201 });
}
