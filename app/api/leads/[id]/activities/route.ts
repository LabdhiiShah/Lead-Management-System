import { NextResponse, type NextRequest } from "next/server";
import { getApiUserAndProfile } from "@/lib/supabase/api-auth";
import type { LeadActivity } from "@/lib/types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function verifyLeadAccess(
  supabase: Awaited<
    ReturnType<typeof import("@/lib/supabase/server").createClient>
  >,
  leadId: string,
  userId: string,
  isAdmin: boolean
) {
  const { data: lead, error } = await supabase
    .from("leads")
    .select("id, assigned_to")
    .eq("id", leadId)
    .single();

  if (error || !lead) {
    return {
      errorResponse: NextResponse.json(
        { error: "Lead not found." },
        { status: 404 }
      ),
    };
  }

  if (!isAdmin && lead.assigned_to !== userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "You do not have permission to access this lead's activity." },
        { status: 403 }
      ),
    };
  }

  return { lead };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;
  const isAdmin = profile.role === "admin";
  const { id } = await context.params;

  const access = await verifyLeadAccess(supabase, id, user.id, isAdmin);
  if ("errorResponse" in access) {
    return access.errorResponse;
  }

  const { data, error } = await supabase
    .from("lead_activities")
    .select("id, lead_id, user_id, action, details, created_at")
    .eq("lead_id", id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data as LeadActivity[] | null) ?? [];
  const userIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter(Boolean))
  ) as string[];

  const nameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", userIds);

    for (const p of profilesData ?? []) {
      nameById.set(p.id as string, p.full_name as string);
    }
  }

  const activities: LeadActivity[] = rows.map((row) => ({
    ...row,
    user_name: row.user_id ? nameById.get(row.user_id) ?? "Team Member" : "System",
  }));

  return NextResponse.json({ activities });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;
  const isAdmin = profile.role === "admin";
  const { id } = await context.params;

  const access = await verifyLeadAccess(supabase, id, user.id, isAdmin);
  if ("errorResponse" in access) {
    return access.errorResponse;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const record =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const rawDetails =
    typeof record.details === "string" ? record.details.trim() : "";
  const rawAction =
    typeof record.action === "string" && record.action.trim()
      ? record.action.trim()
      : "Note";

  if (!rawDetails) {
    return NextResponse.json(
      { error: "Please enter a note or activity detail." },
      { status: 400 }
    );
  }

  const formattedDetails =
    rawAction === "Note"
      ? `${profile.full_name} added a note: '${rawDetails}'`
      : rawDetails;

  const { data, error } = await supabase
    .from("lead_activities")
    .insert({
      lead_id: id,
      user_id: user.id,
      action: rawAction,
      details: formattedDetails,
    })
    .select("id, lead_id, user_id, action, details, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const activity: LeadActivity = {
    ...(data as LeadActivity),
    user_name: profile.full_name,
  };

  return NextResponse.json({ activity }, { status: 201 });
}
