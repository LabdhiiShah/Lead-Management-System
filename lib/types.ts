export type UserRole = "admin" | "employee";

export type LeadStatus =
  | "New"
  | "Contacted"
  | "Follow-up"
  | "Converted"
  | "Lost";

export const LEAD_STATUSES: readonly LeadStatus[] = [
  "New",
  "Contacted",
  "Follow-up",
  "Converted",
  "Lost",
] as const;

export const LEAD_SOURCES: readonly string[] = [
  "Website",
  "Referral",
  "Social Media",
  "Cold Call",
  "Email Campaign",
  "Walk-in",
  "Trade Show",
  "Other",
] as const;

export interface Profile {
  id: string;
  full_name: string;
  username?: string | null;
  role: UserRole;
  created_at: string;
}

export interface Lead {
  id: string;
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
  created_by: string | null;
  created_at: string;
  deleted_at: string | null;
  archived_by: string | null;
  assigned_to_name?: string | null;
  archived_by_name?: string | null;
  is_deal_contact?: boolean;
  closed_through_name?: string | null;
  company_contact_count?: number;
}

export interface LinkedContact {
  id: string;
  full_name: string;
  email: string | null;
  contact_number: string | null;
  status: LeadStatus;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  user_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
  user_name?: string;
}

export interface LeadsListResponse {
  leads: Lead[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  currentUser: Profile;
}

export interface FollowUpNotification {
  id: string;
  full_name: string;
  company_name: string | null;
  contact_number: string | null;
  status: LeadStatus;
  follow_up_date: string;
  urgency: "overdue" | "today";
}

export interface NotificationsResponse {
  count: number;
  notifications: FollowUpNotification[];
}
