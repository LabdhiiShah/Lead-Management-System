import { NextResponse, type NextRequest } from "next/server";
import { logLeadActivity } from "@/lib/supabase/activities";
import {
  getApiUserAndProfile,
  validateLeadPayload,
} from "@/lib/supabase/api-auth";
import { LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/types";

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
  const { data: existingLead, error } = await supabase
    .from("leads")
    .select("id, assigned_to, status, follow_up_date, deleted_at, archived_by")
    .eq("id", leadId)
    .single();

  if (error || !existingLead) {
    return {
      errorResponse: NextResponse.json(
        { error: "Lead not found." },
        { status: 404 }
      ),
    };
  }

  if (!isAdmin && existingLead.assigned_to !== userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "You do not have permission to modify this lead." },
        { status: 403 }
      ),
    };
  }

  return { existingLead };
}

async function resolveProfileNames(
  supabase: Awaited<
    ReturnType<typeof import("@/lib/supabase/server").createClient>
  >,
  ids: Array<string | null>
) {
  const validIds = Array.from(new Set(ids.filter(Boolean))) as string[];
  const map = new Map<string, string>();
  if (validIds.length === 0) return map;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", validIds);

  for (const row of data ?? []) {
    map.set(row.id as string, row.full_name as string);
  }
  return map;
}

export async function PUT(request: NextRequest, context: RouteContext) {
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

  const { existingLead } = access;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Handle unarchive payload: { deleted_at: null, archived_by: null }
  if (
    typeof body === "object" &&
    body !== null &&
    "deleted_at" in body &&
    (body as Record<string, unknown>).deleted_at === null &&
    (body as Record<string, unknown>).archived_by === null &&
    !("full_name" in body)
  ) {
    const { data, error } = await supabase
      .from("leads")
      .update({
        deleted_at: null,
        archived_by: null,
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Unarchived",
      details: `${profile.full_name} unarchived this lead`,
    });

    return NextResponse.json({ lead: data as Lead });
  }

  const validation = validateLeadPayload(body);
  if (validation.error || !validation.data) {
    return NextResponse.json(
      { error: validation.error ?? "Validation failed." },
      { status: 400 }
    );
  }

  const assignedTo = isAdmin ? validation.data.assigned_to : user.id;

  const { data, error } = await supabase
    .from("leads")
    .update({
      ...validation.data,
      assigned_to: assignedTo,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const updatedLead = data as Lead;
  let loggedSpecificEvent = false;

  if (existingLead.status !== updatedLead.status) {
    loggedSpecificEvent = true;
    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Status Changed",
      details: `${profile.full_name} changed status to ${updatedLead.status}`,
    });
  }

  if (existingLead.assigned_to !== updatedLead.assigned_to) {
    loggedSpecificEvent = true;
    const names = await resolveProfileNames(supabase, [
      existingLead.assigned_to,
      updatedLead.assigned_to,
    ]);
    const fromName = existingLead.assigned_to
      ? names.get(existingLead.assigned_to) ?? "Previous Employee"
      : "Unassigned";
    const toName = updatedLead.assigned_to
      ? names.get(updatedLead.assigned_to) ?? "Employee"
      : "Unassigned";

    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Reassigned",
      details: `${profile.full_name} reassigned this lead from ${fromName} to ${toName}`,
    });
  }

  if (existingLead.follow_up_date && !updatedLead.follow_up_date) {
    loggedSpecificEvent = true;
    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Follow-up Completed",
      details: `${profile.full_name} completed the scheduled follow-up`,
    });
  }

  if (!loggedSpecificEvent) {
    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Updated",
      details: `${profile.full_name} updated lead details`,
    });
  }

  return NextResponse.json({ lead: updatedLead });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const record =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  if (record.completeFollowUp === true) {
    const { data, error } = await supabase
      .from("leads")
      .update({ follow_up_date: null })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logLeadActivity(supabase, {
      leadId: id,
      userId: user.id,
      action: "Follow-up Completed",
      details: `${profile.full_name} marked the follow-up as completed`,
    });

    return NextResponse.json({ lead: data as Lead });
  }

  if (
    typeof record.status === "string" &&
    LEAD_STATUSES.includes(record.status as LeadStatus)
  ) {
    const nextStatus = record.status as LeadStatus;
    const { data, error } = await supabase
      .from("leads")
      .update({ status: nextStatus })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (access.existingLead.status !== nextStatus) {
      await logLeadActivity(supabase, {
        leadId: id,
        userId: user.id,
        action: "Status Changed",
        details: `${profile.full_name} changed status to ${nextStatus}`,
      });
    }

    return NextResponse.json({ lead: data as Lead });
  }

  return NextResponse.json(
    { error: "Unsupported patch operation." },
    { status: 400 }
  );
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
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
    .from("leads")
    .update({
      deleted_at: new Date().toISOString(),
      archived_by: user.id,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logLeadActivity(supabase, {
    leadId: id,
    userId: user.id,
    action: "Archived",
    details: `${profile.full_name} archived this lead`,
  });

  return NextResponse.json({ success: true, archived: true, lead: data as Lead });
}
