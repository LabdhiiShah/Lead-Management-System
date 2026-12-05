import { NextResponse, type NextRequest } from "next/server";
import { getApiUserAndProfile } from "@/lib/supabase/api-auth";
import type { FollowUpNotification, LeadStatus } from "@/lib/types";

interface NotificationRow {
  id: string;
  full_name: string;
  company_name: string | null;
  contact_number: string | null;
  status: LeadStatus;
  follow_up_date: string;
}

export async function GET(request: NextRequest) {
  const auth = await getApiUserAndProfile();
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const { supabase, user, profile } = auth;

  if (profile.role !== "employee") {
    return NextResponse.json({ count: 0, notifications: [] });
  }

  const todayParam = request.nextUrl.searchParams.get("today")?.trim();
  const todayIso =
    todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam)
      ? todayParam
      : new Date().toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("leads")
    .select(
      "id, full_name, company_name, contact_number, status, follow_up_date"
    )
    .eq("assigned_to", user.id)
    .is("deleted_at", null)
    .not("follow_up_date", "is", null)
    .lte("follow_up_date", todayIso)
    .neq("status", "Converted")
    .neq("status", "Lost")
    .order("follow_up_date", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data as NotificationRow[] | null) ?? [];
  const notifications: FollowUpNotification[] = rows.map((row) => ({
    ...row,
    urgency: row.follow_up_date < todayIso ? "overdue" : "today",
  }));

  return NextResponse.json({
    count: notifications.length,
    notifications,
  });
}
