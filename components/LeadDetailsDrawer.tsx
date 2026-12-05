"use client";

import { useEffect } from "react";
import {
  Building2,
  Calendar,
  Clock,
  Mail,
  Pencil,
  Phone,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import LeadActivityTimeline from "@/components/LeadActivityTimeline";
import LinkedCompanyContacts from "@/components/LinkedCompanyContacts";
import type { Lead, LeadStatus } from "@/lib/types";

interface LeadDetailsDrawerProps {
  lead: Lead | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (lead: Lead) => void;
}

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-chestnut/10 text-chestnut border-chestnut/25",
  Contacted: "bg-coffee/10 text-coffee border-coffee/25",
  "Follow-up": "bg-amber-50 text-amber-800 border-amber-200",
  Converted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Lost: "bg-stone-100 text-stone-600 border-stone-200",
};

export default function LeadDetailsDrawer({
  lead,
  isAdmin,
  onClose,
  onEdit,
}: LeadDetailsDrawerProps) {
  useEffect(() => {
    if (!lead) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [lead, onClose]);

  if (!lead) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${lead.full_name} details`}
      className="fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full bg-[#FAF9F6] border-l border-stone-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-white border-b border-stone-200 flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-serif text-xl font-semibold text-espresso truncate">
                {lead.full_name}
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[lead.status]}`}
              >
                {lead.status}
              </span>
            </div>
            <p className="text-xs text-coffee flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-coffee/70" />
              <span>{lead.company_name || "No company specified"}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(lead);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-brownie hover:bg-cream transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg p-1.5 text-stone-400 hover:text-espresso hover:bg-cream transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Contact & Pipeline Info Card */}
          <div className="rounded-xl bg-white border border-stone-200 p-5 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-coffee">
              Lead Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-coffee/70" />
                  Email
                </p>
                <p className="font-medium text-espresso break-all">
                  {lead.email || "—"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-coffee/70" />
                  Primary Phone
                </p>
                <p className="font-medium text-espresso tabular-nums">
                  {lead.contact_number || "—"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-coffee/70" />
                  Secondary Phone
                </p>
                <p className="font-medium text-espresso tabular-nums">
                  {lead.secondary_phone || "—"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-coffee/70" />
                  Lead Source
                </p>
                <p className="font-medium text-espresso">
                  {lead.lead_source || "—"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-coffee/70" />
                  Follow-up Date
                </p>
                <p className="font-medium text-espresso tabular-nums">
                  {lead.follow_up_date || "Not scheduled"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-stone-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-coffee/70" />
                  Created Date
                </p>
                <p className="font-medium text-espresso tabular-nums">
                  {new Date(lead.created_at).toLocaleDateString("en-CA")}
                </p>
              </div>

              {isAdmin && (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs text-stone-500 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-coffee/70" />
                    Assigned To
                  </p>
                  <p className="font-medium text-espresso">
                    {lead.assigned_to_name || "Unassigned"}
                  </p>
                </div>
              )}
            </div>

            {lead.remarks && (
              <div className="pt-3 border-t border-stone-100 space-y-1">
                <p className="text-xs text-stone-500">Remarks</p>
                <p className="text-sm text-stone-700 whitespace-pre-wrap">
                  {lead.remarks}
                </p>
              </div>
            )}
          </div>

          {/* Linked Company Contacts */}
          <LinkedCompanyContacts
            companyName={lead.company_name}
            excludeLeadId={lead.id}
          />

          {/* Activity Timeline */}
          <LeadActivityTimeline leadId={lead.id} inputId="drawer-timeline-note" />
        </div>
      </div>
    </div>
  );
}
