"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, MessageSquarePlus, Send } from "lucide-react";
import type { LeadActivity } from "@/lib/types";

interface LeadActivityTimelineProps {
  leadId: string;
  refreshTrigger?: number;
  inputId?: string;
  hideHeader?: boolean;
  listMaxHeightClass?: string;
}

function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return "";

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "just now";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? "minute" : "minutes"} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
  }

  return new Date(isoDate).toLocaleDateString("en-CA");
}

export default function LeadActivityTimeline({
  leadId,
  refreshTrigger = 0,
  inputId = "timeline-note",
  hideHeader = false,
  listMaxHeightClass = "max-h-60",
}: LeadActivityTimelineProps) {
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadActivities() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/leads/${leadId}/activities`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          activities?: LeadActivity[];
          error?: string;
        };

        if (!response.ok) {
          setError(data.error ?? "Unable to load activity timeline.");
          return;
        }

        setActivities(data.activities ?? []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load activity timeline.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadActivities();

    return () => controller.abort();
  }, [leadId, refreshTrigger]);

  async function handleAddNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) return;

    setSavingNote(true);
    setError(null);

    try {
      const response = await fetch(`/api/leads/${leadId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "Note", details: trimmed }),
      });

      const result = (await response.json()) as {
        activity?: LeadActivity;
        error?: string;
      };

      if (!response.ok || !result.activity) {
        setError(result.error ?? "Failed to add note.");
        return;
      }

      setActivities((prev) => [result.activity as LeadActivity, ...prev]);
      setNoteText("");
    } catch {
      setError("Unable to save note. Please try again.");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div
      className={
        hideHeader
          ? "bg-white overflow-hidden"
          : "rounded-xl bg-white border border-stone-200 overflow-hidden"
      }
    >
      {!hideHeader && (
        <div className="px-5 py-3.5 border-b border-stone-200 bg-[#FAF6F0]/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-brownie" />
            <h3 className="font-serif text-base font-semibold text-espresso">
              Activity Timeline
            </h3>
          </div>
          <span className="text-xs text-coffee tabular-nums">
            {activities.length} {activities.length === 1 ? "entry" : "entries"}
          </span>
        </div>
      )}

      <div className="p-5 space-y-5">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-chestnut/30 bg-chestnut/10 px-3 py-2.5 text-xs text-mahogany">
            <AlertCircle className="w-4 h-4 shrink-0 text-chestnut" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-coffee">
            <Loader2 className="w-4 h-4 animate-spin text-brownie" />
            <span>Loading activity timeline...</span>
          </div>
        ) : activities.length === 0 ? (
          <p className="py-3 text-center text-xs text-coffee">
            No activity recorded yet. Add a note below to start the
            communication log.
          </p>
        ) : (
          <ol
            className={`relative border-l border-cream-border ml-2 space-y-4 ${listMaxHeightClass} overflow-y-auto pr-1`}
          >
            {activities.map((activity) => (
              <li key={activity.id} className="pl-5 relative">
                <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-caramel ring-4 ring-white" />
                <div className="space-y-0.5">
                  <p className="text-sm text-espresso leading-snug">
                    {activity.details ||
                      `${activity.user_name ?? "Team Member"} performed ${activity.action}`}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {activity.action} •{" "}
                    {formatRelativeTime(activity.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* Add Note Form */}
        <form
          onSubmit={handleAddNote}
          className="pt-4 border-t border-stone-100 space-y-2"
        >
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-espresso"
          >
            Add a Note
          </label>
          <div className="flex items-start gap-2">
            <input
              id={inputId}
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g., Client requested a demo next Tuesday"
              className="flex-1 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm text-espresso placeholder:text-stone-400 focus:border-brownie focus:bg-white focus:outline-none focus:ring-2 focus:ring-caramel/30 transition"
            />
            <button
              type="submit"
              disabled={savingNote || !noteText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-espresso hover:bg-mahogany px-3.5 py-2 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
            >
              {savingNote ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Add Note</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
