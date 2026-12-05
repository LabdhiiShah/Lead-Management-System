import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { LEAD_STATUSES, type LeadStatus, type Profile } from "@/lib/types";
import { isValidGmail, isValidTenDigitPhone } from "@/lib/validation";

/**
 * Resolves the authenticated user and their profile for API route handlers.
 */
export async function getApiUserAndProfile() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("id, full_name, username, role, created_at")
    .eq("id", user.id)
    .single();

  const profile: Profile = (profileData as Profile | null) ?? {
    id: user.id,
    full_name:
      (user.user_metadata?.full_name as string | undefined) ??
      user.email ??
      "User",
    role: "employee",
    created_at: new Date().toISOString(),
  };

  return { supabase, user, profile };
}

export interface ValidatedLeadFields {
  full_name: string;
  email: string | null;
  contact_number: string | null;
  secondary_phone: string | null;
  company_name: string | null;
  lead_source: string | null;
  status: LeadStatus;
  follow_up_date: string | null;
  remarks: string | null;
  assigned_to: string | null;
}

function toNullableTrimmed(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Validates and normalizes incoming JSON body for lead creation and updates.
 */
export function validateLeadPayload(body: unknown):
  | { data: ValidatedLeadFields; error?: never }
  | { data?: never; error: string } {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request payload." };
  }

  const record = body as Record<string, unknown>;
  const fullName =
    typeof record.full_name === "string" ? record.full_name.trim() : "";

  if (!fullName) {
    return { error: "Full Name is required." };
  }

  const rawStatus =
    typeof record.status === "string" ? record.status.trim() : "New";
  if (!LEAD_STATUSES.includes(rawStatus as LeadStatus)) {
    return { error: "Invalid lead status." };
  }

  const email = toNullableTrimmed(record.email);
  if (email && !isValidGmail(email)) {
    return { error: "Email must be a valid @gmail.com address." };
  }

  const contactNumber = toNullableTrimmed(record.contact_number);
  if (contactNumber && !isValidTenDigitPhone(contactNumber)) {
    return { error: "Contact Number must be exactly 10 digits." };
  }

  return {
    data: {
      full_name: fullName,
      email: email ? email.toLowerCase() : null,
      contact_number: contactNumber,
      secondary_phone: toNullableTrimmed(record.secondary_phone),
      company_name: toNullableTrimmed(record.company_name),
      lead_source: toNullableTrimmed(record.lead_source),
      status: rawStatus as LeadStatus,
      follow_up_date: toNullableTrimmed(record.follow_up_date),
      remarks: toNullableTrimmed(record.remarks),
      assigned_to: toNullableTrimmed(record.assigned_to),
    },
  };
}
