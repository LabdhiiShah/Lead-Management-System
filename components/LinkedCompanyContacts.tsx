"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2, Mail, Phone, Users } from "lucide-react";
import type { LeadStatus, LinkedContact } from "@/lib/types";

interface LinkedCompanyContactsProps {
  companyName: string | null;
  excludeLeadId: string;
}

const STATUS_BADGE_STYLES: Record<LeadStatus, string> = {
  New: "bg-chestnut/10 text-chestnut border-chestnut/25",
  Contacted: "bg-coffee/10 text-coffee border-coffee/25",
  "Follow-up": "bg-amber-50 text-amber-800 border-amber-200",
  Converted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Lost: "bg-stone-100 text-stone-600 border-stone-200",
};

export default function LinkedCompanyContacts({
  companyName,
  excludeLeadId,
}: LinkedCompanyContactsProps) {
  const [contacts, setContacts] = useState<LinkedContact[]>([]);
  const [loading, setLoading] = useState(Boolean(companyName?.trim()));
  const [error, setError] = useState<string | null>(null);

  const trimmedCompany = companyName?.trim() ?? "";

  useEffect(() => {
    if (!trimmedCompany) return;

    const controller = new AbortController();

    async function fetchCompanyContacts() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          companyContacts: "true",
          company: trimmedCompany,
          excludeId: excludeLeadId,
        });

        const response = await fetch(`/api/leads?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          contacts?: LinkedContact[];
          error?: string;
        };

        if (!response.ok) {
          setError(data.error ?? "Unable to load linked contacts.");
          return;
        }

        setContacts(data.contacts ?? []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load linked contacts.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchCompanyContacts();

    return () => controller.abort();
  }, [trimmedCompany, excludeLeadId]);

  if (!trimmedCompany) {
    return null;
  }

  return (
    <div className="rounded-xl bg-[#FAF6F0]/70 border border-stone-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-stone-200 bg-cream/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-4 h-4 text-brownie shrink-0" />
          <h4 className="font-serif text-sm font-semibold text-espresso truncate">
            Other Contacts at {trimmedCompany}
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white border border-cream-border px-2 py-0.5 text-[11px] font-medium text-coffee tabular-nums shrink-0">
          <Users className="w-3 h-3" />
          {contacts.length}
        </span>
      </div>

      <div className="p-3.5">
        {loading ? (
          <div className="py-3 flex items-center justify-center gap-2 text-xs text-coffee">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-brownie" />
            <span>Finding contacts at {trimmedCompany}...</span>
          </div>
        ) : error ? (
          <p className="text-xs text-mahogany py-1">{error}</p>
        ) : contacts.length === 0 ? (
          <p className="text-xs text-coffee py-1">
            No other contacts recorded at {trimmedCompany}.
          </p>
        ) : (
          <ul className="divide-y divide-stone-200/80 max-h-40 overflow-y-auto">
            {contacts.map((contact) => (
              <li
                key={contact.id}
                className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-espresso truncate">
                    {contact.full_name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-stone-600">
                    {contact.email && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3 text-coffee/70 shrink-0" />
                        {contact.email}
                      </span>
                    )}
                    {!contact.email && contact.contact_number && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3 h-3 text-coffee/70 shrink-0" />
                        {contact.contact_number}
                      </span>
                    )}
                    {!contact.email && !contact.contact_number && (
                      <span className="text-stone-400">No contact info</span>
                    )}
                  </div>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE_STYLES[contact.status]}`}
                >
                  {contact.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
