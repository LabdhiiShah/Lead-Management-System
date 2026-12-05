"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import LeadActivityTimeline from "@/components/LeadActivityTimeline";
import { isValidGmail, isValidTenDigitPhone } from "@/lib/validation";
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  type Lead,
  type LeadStatus,
  type Profile,
  type UserRole,
} from "@/lib/types";

interface LeadFormProps {
  initialLead?: Lead | null;
  userRole?: UserRole;
  currentUserId?: string;
  inModal?: boolean;
  onSuccess?: (lead: Lead) => void;
  onCancel?: () => void;
}

export default function LeadForm({
  initialLead = null,
  userRole: propUserRole,
  currentUserId: propUserId,
  inModal = false,
  onSuccess,
  onCancel,
}: LeadFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialLead);

  const [fullName, setFullName] = useState(initialLead?.full_name ?? "");
  const [email, setEmail] = useState(initialLead?.email ?? "");
  const [contactNumber, setContactNumber] = useState(
    initialLead?.contact_number ?? ""
  );
  const [secondaryPhone, setSecondaryPhone] = useState(
    initialLead?.secondary_phone ?? ""
  );
  const [companyName, setCompanyName] = useState(
    initialLead?.company_name ?? ""
  );
  const [leadSource, setLeadSource] = useState(
    initialLead?.lead_source ?? LEAD_SOURCES[0]
  );
  const [status, setStatus] = useState<LeadStatus>(
    initialLead?.status ?? "New"
  );
  const [followUpDate, setFollowUpDate] = useState(
    initialLead?.follow_up_date ?? ""
  );
  const [remarks, setRemarks] = useState(initialLead?.remarks ?? "");
  const [assignedTo, setAssignedTo] = useState(
    initialLead?.assigned_to ?? ""
  );

  const [role, setRole] = useState<UserRole | null>(propUserRole ?? null);
  const [userId, setUserId] = useState<string | null>(propUserId ?? null);
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    companyLabel: string | null;
  } | null>(null);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const supabase = createClient();

    async function initializeRoleAndEmployees() {
      let resolvedUserId = propUserId ?? null;
      let resolvedRole = propUserRole ?? null;

      if (!resolvedUserId || !resolvedRole) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user || !isMounted) return;
        resolvedUserId = user.id;

        if (!resolvedRole) {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .single();

          resolvedRole =
            (profileData?.role as UserRole | undefined) ?? "employee";
        }
      }

      if (!isMounted) return;
      setUserId(resolvedUserId);
      setRole(resolvedRole);

      if (resolvedRole === "admin") {
        setLoadingEmployees(true);
        const { data: employeeList, error: empError } = await supabase
          .from("profiles")
          .select("id, full_name, role, created_at")
          .eq("role", "employee")
          .order("full_name", { ascending: true });

        if (isMounted) {
          if (!empError && employeeList) {
            setEmployees(employeeList as Profile[]);
          }
          setLoadingEmployees(false);
        }
      }
    }

    initializeRoleAndEmployees();

    return () => {
      isMounted = false;
    };
  }, [propUserId, propUserRole]);

  async function submitLead(
    skipDuplicateCheck: boolean,
    appendRemark?: string,
    statusOverride?: LeadStatus
  ) {
    setError(null);
    setSuccessMessage(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("Full Name is required.");
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail && !isValidGmail(trimmedEmail)) {
      setError("Email must be a valid @gmail.com address.");
      return;
    }

    const trimmedContact = contactNumber.trim();
    if (!trimmedContact) {
      setError("Contact Number is required.");
      return;
    }

    if (!isValidTenDigitPhone(trimmedContact)) {
      setError("Contact Number must be exactly 10 digits.");
      return;
    }

    const trimmedFollowUpDate = followUpDate.trim();
    if (!trimmedFollowUpDate) {
      setError("Follow-up Date is required.");
      return;
    }

    if (!userId) {
      setError("Unable to identify the current user. Please refresh the page.");
      return;
    }

    const effectiveAssignedTo =
      role === "admin" ? assignedTo || null : userId;
    const effectiveStatus = statusOverride ?? status;
    if (statusOverride) {
      setStatus(statusOverride);
    }

    const baseRemarks = remarks.trim();
    const combinedRemarks = appendRemark
      ? baseRemarks
        ? `${baseRemarks}\n${appendRemark}`
        : appendRemark
      : baseRemarks;

    const payload = {
      full_name: trimmedName,
      email: trimmedEmail || null,
      contact_number: trimmedContact,
      secondary_phone: secondaryPhone.trim() || null,
      company_name: companyName.trim() || null,
      lead_source: leadSource || null,
      status: effectiveStatus,
      follow_up_date: trimmedFollowUpDate,
      remarks: combinedRemarks || null,
      assigned_to: effectiveAssignedTo,
    };

    setSubmitting(true);

    try {
      // Duplicate check when adding a new lead
      if (
        !skipDuplicateCheck &&
        !isEditing &&
        (payload.email || payload.company_name)
      ) {
        const dupParams = new URLSearchParams({ checkDuplicate: "true" });
        if (payload.email) dupParams.set("email", payload.email);
        if (payload.company_name) {
          dupParams.set("company", payload.company_name);
        }

        const dupResponse = await fetch(`/api/leads?${dupParams.toString()}`);
        if (dupResponse.ok) {
          const dupResult = (await dupResponse.json()) as {
            exists?: boolean;
            match?: {
              id: string;
              full_name: string;
              company_name: string | null;
              email: string | null;
            } | null;
          };

          if (dupResult.exists && dupResult.match) {
            const {
              full_name: matchName,
              company_name: matchCompany,
              email: matchEmail,
            } = dupResult.match;

            const companyLabel = matchCompany || payload.company_name || null;
            const companyMatched =
              Boolean(payload.company_name && matchCompany) &&
              matchCompany!.toLowerCase() ===
                payload.company_name!.toLowerCase();

            const message = companyMatched || companyLabel
              ? `A lead for '${companyLabel}' already exists (Contact: ${matchName}). How would you like to proceed?`
              : `A lead with email '${matchEmail}' already exists (Contact: ${matchName}). How would you like to proceed?`;

            setDuplicateWarning({ message, companyLabel });
            return;
          }
        }
      }

      setDuplicateWarning(null);

      const endpoint =
        isEditing && initialLead
          ? `/api/leads/${initialLead.id}`
          : "/api/leads";
      const method = isEditing && initialLead ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as {
        lead?: Lead;
        error?: string;
      };

      if (!response.ok || !result.lead) {
        setError(result.error ?? "Failed to save lead.");
        return;
      }

      if (isEditing) {
        setSuccessMessage("Lead updated successfully.");
        setActivityRefreshKey((k) => k + 1);
      } else {
        setSuccessMessage("Lead created successfully.");
        setFullName("");
        setEmail("");
        setContactNumber("");
        setSecondaryPhone("");
        setCompanyName("");
        setLeadSource(LEAD_SOURCES[0]);
        setStatus("New");
        setFollowUpDate("");
        setRemarks("");
        setAssignedTo("");
      }

      router.refresh();
      onSuccess?.(result.lead);
    } catch {
      setError("An unexpected error occurred while saving the lead.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitLead(false);
  }

  const inputClassName =
    "w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-espresso placeholder:text-stone-400 focus:border-brownie focus:bg-white focus:outline-none focus:ring-2 focus:ring-caramel/30 transition";

  return (
    <div
      className={
        inModal
          ? "p-6 sm:p-7 space-y-6"
          : "rounded-xl bg-white border border-stone-200 p-6 sm:p-8 space-y-6 hover:shadow-lg transition-all duration-200"
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-espresso">
            {isEditing ? "Edit Lead" : "Add New Lead"}
          </h2>
          <p className="mt-1 text-sm text-coffee">
            {isEditing
              ? "Update prospect information, follow-up schedule, and status."
              : "Enter prospect details to add a new lead to the pipeline."}
          </p>
        </div>

        {inModal && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-400 hover:text-espresso hover:bg-cream transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Full Name */}
        <div>
          <label
            htmlFor="lead-full-name"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Full Name <span className="text-chestnut">*</span>
          </label>
          <input
            id="lead-full-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Morgan"
            className={inputClassName}
          />
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="lead-email"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Email
          </label>
          <input
            id="lead-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            placeholder="alex@gmail.com"
            className={inputClassName}
          />
        </div>

        {/* Contact Number */}
        <div>
          <label
            htmlFor="lead-contact-number"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Contact Number <span className="text-chestnut">*</span>
          </label>
          <input
            id="lead-contact-number"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            required
            value={contactNumber}
            onChange={(e) => setContactNumber(e.target.value)}
            placeholder="9876543210"
            className={inputClassName}
          />
        </div>

        {/* Secondary Phone */}
        <div>
          <label
            htmlFor="lead-secondary-phone"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Secondary Phone <span className="text-xs text-coffee">(Optional)</span>
          </label>
          <input
            id="lead-secondary-phone"
            type="tel"
            value={secondaryPhone}
            onChange={(e) => setSecondaryPhone(e.target.value)}
            placeholder="+1 (555) 987-6543"
            className={inputClassName}
          />
        </div>

        {/* Company Name */}
        <div>
          <label
            htmlFor="lead-company-name"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Company Name
          </label>
          <input
            id="lead-company-name"
            type="text"
            value={companyName}
            onChange={(e) => {
              setCompanyName(e.target.value);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            placeholder="Acme Corp"
            className={inputClassName}
          />
        </div>

        {/* Lead Source */}
        <div>
          <label
            htmlFor="lead-source"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Lead Source
          </label>
          <select
            id="lead-source"
            value={leadSource}
            onChange={(e) => setLeadSource(e.target.value)}
            className={inputClassName}
          >
            {LEAD_SOURCES.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
        </div>

        {/* Status */}
        <div>
          <label
            htmlFor="lead-status"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Status
          </label>
          <select
            id="lead-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus)}
            className={inputClassName}
          >
            {LEAD_STATUSES.map((leadStatus) => (
              <option key={leadStatus} value={leadStatus}>
                {leadStatus === "Converted"
                  ? "Converted (Secured)"
                  : leadStatus}
              </option>
            ))}
          </select>
        </div>

        {/* Follow-up Date */}
        <div>
          <label
            htmlFor="lead-follow-up-date"
            className="block text-sm font-medium text-espresso mb-1.5"
          >
            Follow-up Date <span className="text-chestnut">*</span>
          </label>
          <input
            id="lead-follow-up-date"
            type="date"
            required
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className={inputClassName}
          />
        </div>

        {/* Assign To (Admin only) */}
        {role === "admin" && (
          <div>
            <label
              htmlFor="lead-assigned-to"
              className="block text-sm font-medium text-espresso mb-1.5"
            >
              Assign To
            </label>
            <select
              id="lead-assigned-to"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              disabled={loadingEmployees}
              className={inputClassName}
            >
              <option value="">
                {loadingEmployees
                  ? "Loading employees..."
                  : "-- Select an employee --"}
              </option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Remarks */}
      <div>
        <label
          htmlFor="lead-remarks"
          className="block text-sm font-medium text-espresso mb-1.5"
        >
          Remarks
        </label>
        <textarea
          id="lead-remarks"
          rows={4}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Notes from discovery call, requirements, next steps..."
          className={inputClassName}
        />
      </div>

      {/* Inline Duplicate Lead Warning (3 Choices) */}
      {duplicateWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-4 text-sm text-espresso space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
            <p className="text-sm font-medium text-espresso leading-snug">
              {duplicateWarning.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDuplicateWarning(null)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-brownie hover:bg-stone-50 transition cursor-pointer"
            >
              Cancel &amp; Review
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setDuplicateWarning(null);
                void submitLead(true);
              }}
              className="rounded-lg border border-amber-400/70 bg-cream hover:bg-cream-border/50 px-3 py-1.5 text-xs font-medium text-espresso disabled:opacity-60 transition cursor-pointer"
            >
              Create as separate lead
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                const companyText =
                  duplicateWarning.companyLabel ?? "existing account";
                setDuplicateWarning(null);
                void submitLead(
                  true,
                  `Added as linked contact for ${companyText}`
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-espresso hover:bg-mahogany px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60 transition cursor-pointer"
            >
              {duplicateWarning.companyLabel
                ? `Add as linked contact for ${duplicateWarning.companyLabel}`
                : "Add as linked contact"}
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-stone-100">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-brownie hover:bg-cream transition cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-espresso px-5 py-2.5 text-sm font-medium text-white hover:bg-mahogany focus:outline-none focus:ring-2 focus:ring-caramel focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {isEditing ? "Saving..." : "Creating..."}
            </>
          ) : isEditing ? (
            <>
              <Save className="w-4 h-4" />
              Save Changes
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" />
              Create Lead
            </>
          )}
        </button>

        {isEditing && initialLead && (
          initialLead.status === "Converted" ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitLead(true, undefined, "Contacted")}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-400/70 bg-cream hover:bg-cream-border/50 px-4 py-2.5 text-sm font-medium text-espresso disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reopen Lead
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitLead(true, undefined, "Converted")}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2d4a3e] hover:bg-[#233b31] px-4 py-2.5 text-sm font-semibold text-white shadow-xs disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark as Secured (Won)
            </button>
          )
        )}
      </div>
      </form>

      {isEditing && initialLead && (
        <div className="pt-2 border-t border-stone-200">
          <LeadActivityTimeline
            leadId={initialLead.id}
            refreshTrigger={activityRefreshKey}
            inputId="edit-modal-timeline-note"
          />
        </div>
      )}
    </div>
  );
}
