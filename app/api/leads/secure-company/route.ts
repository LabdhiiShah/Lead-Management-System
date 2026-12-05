import { NextResponse, type NextRequest } from "next/server";
import { getApiUserAndProfile } from "@/lib/supabase/api-auth";
import type { Lead } from "@/lib/types";

export async function PUT(request: NextRequest) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;
  const isAdmin = profile.role === "admin";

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

  const rawCompany =
    typeof record.company_name === "string" ? record.company_name.trim() : "";
  const closingContactId =
    typeof record.closing_contact_id === "string"
      ? record.closing_contact_id.trim()
      : "";

  if (!rawCompany) {
    return NextResponse.json(
      { error: "Company name is required." },
      { status: 400 }
    );
  }

  const safeCompany = rawCompany.replace(/[,()%_\\]/g, " ").trim();

  let matchQuery = supabase
    .from("leads")
    .select("id, full_name")
    .is("deleted_at", null)
    .ilike("company_name", safeCompany)
    .neq("status", "Converted");

  if (!isAdmin) {
    matchQuery = matchQuery.eq("assigned_to", user.id);
  }

  const { data: matchedRows, error: findError } = await matchQuery;

  if (findError) {
    return NextResponse.json({ error: findError.message }, { status: 500 });
  }

  const matched =
    (matchedRows as Array<{ id: string; full_name: string }> | null) ?? [];
  if (matched.length === 0) {
    return NextResponse.json(
      { error: `No active leads found for ${rawCompany}.` },
      { status: 404 }
    );
  }

  const leadIds = matched.map((row) => row.id);
  const closingContact =
    matched.find((row) => row.id === closingContactId) ?? matched[0];

  const { data: updatedLeads, error: updateError } = await supabase
    .from("leads")
    .update({ status: "Converted" })
    .in("id", leadIds)
    .select();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const activityRows = matched.map((row) =>
    row.id === closingContact.id
      ? {
          lead_id: row.id,
          user_id: user.id,
          action: "Deal Closed Contact",
          details: `Primary deal contact — ${profile.full_name} closed ${rawCompany} through ${closingContact.full_name}.`,
        }
      : {
          lead_id: row.id,
          user_id: user.id,
          action: "Secured Company",
          details: `${profile.full_name} secured ${rawCompany} (Deal closed through ${closingContact.full_name}).`,
        }
  );

  const { error: activityError } = await supabase
    .from("lead_activities")
    .insert(activityRows);

  if (activityError) {
    console.error(
      "Failed to log company secure activities:",
      activityError.message
    );
  }

  return NextResponse.json({
    success: true,
    updatedCount: leadIds.length,
    closingContactName: closingContact.full_name,
    leads: (updatedLeads as Lead[] | null) ?? [],
  });
}
