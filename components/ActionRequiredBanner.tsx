"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  Loader2,
  Phone,
} from "lucide-react";

export interface UrgentFollowUpItem {
  id: string;
  full_name: string;
  company_name: string | null;
  contact_number: string | null;
  follow_up_date: string;
}

interface ActionRequiredBannerProps {
  initialFollowUps: UrgentFollowUpItem[];
  todayIso: string;
}

export default function ActionRequiredBanner({
  initialFollowUps,
  todayIso,
}: ActionRequiredBannerProps) {
  const router = useRouter();
  const [items, setItems] = useState<UrgentFollowUpItem[]>(initialFollowUps);
  const [completingId, setCompletingId] = useState<string | null>(null);

  if (items.length === 0) {
    return null;
  }

  async function handleMarkAsDone(leadId: string) {
    setCompletingId(leadId);
    try {
      const response = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completeFollowUp: true }),
      });

      if (!response.ok) {
        return;
      }

      setItems((prev) => prev.filter((item) => item.id !== leadId));
      window.dispatchEvent(new Event("leadflow:notifications-updated"));
      router.refresh();
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <section
      aria-label="Action Required: Follow-ups"
      className="rounded-xl border border-caramel/60 bg-gradient-to-r from-[#FAF3E8] to-[#F3E9DC] p-5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-chestnut text-white shrink-0">
            <BellRing className="w-4 h-4" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-serif text-base font-semibold text-espresso">
              Action Required: Follow-ups ({items.length})
            </h2>
            <p className="text-xs text-coffee">
              Leads requiring a follow-up call today or past due
            </p>
          </div>
        </div>

        <Link
          href="/leads"
          className="group inline-flex items-center gap-1 text-xs font-semibold text-brownie hover:text-chestnut transition-colors"
        >
          <span>Open Leads</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((lead) => {
          const isOverdue = lead.follow_up_date < todayIso;
          const isCompleting = completingId === lead.id;

          return (
            <div
              key={lead.id}
              className="rounded-lg bg-white border border-stone-200 px-4 py-3 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-espresso truncate">
                    {lead.full_name}
                  </p>
                  <p className="text-xs text-coffee truncate">
                    {lead.company_name || "No company"}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 pt-0.5">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3 h-3 text-coffee/70" />
                      {lead.follow_up_date}
                    </span>
                    {lead.contact_number && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3 h-3 text-coffee/70" />
                        {lead.contact_number}
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    isOverdue
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {isOverdue ? "Overdue" : "Upcoming Today"}
                </span>
              </div>

              <div className="pt-2 border-t border-stone-100 flex justify-end">
                <button
                  type="button"
                  disabled={isCompleting}
                  onClick={() => handleMarkAsDone(lead.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 px-2.5 py-1 text-xs font-medium text-brownie disabled:opacity-60 transition cursor-pointer"
                >
                  {isCompleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  )}
                  <span>Mark as Done</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
