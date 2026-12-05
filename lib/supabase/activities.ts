import type { SupabaseClient } from "@supabase/supabase-js";

interface LogActivityInput {
  leadId: string;
  userId: string;
  action: string;
  details: string;
}

/**
 * Inserts an audit or note entry into lead_activities.
 */
export async function logLeadActivity(
  supabase: SupabaseClient,
  { leadId, userId, action, details }: LogActivityInput
) {
  const { data, error } = await supabase
    .from("lead_activities")
    .insert({
      lead_id: leadId,
      user_id: userId,
      action,
      details,
    })
    .select()
    .single();

  if (error) {
    console.error("Failed to log lead activity:", error.message);
    return null;
  }

  return data;
}
