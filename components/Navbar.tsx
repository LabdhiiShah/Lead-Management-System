"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Calendar, Loader2, LogOut, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  FollowUpNotification,
  NotificationsResponse,
  Profile,
} from "@/lib/types";

interface NavbarProps {
  initialProfile?: Profile | null;
}

export default function Navbar({ initialProfile = null }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [fetchedProfile, setFetchedProfile] = useState<Profile | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [notifications, setNotifications] = useState<FollowUpNotification[]>(
    []
  );
  const [notificationCount, setNotificationCount] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const profile = initialProfile ?? fetchedProfile;
  const isEmployee = profile?.role === "employee";

  useEffect(() => {
    if (initialProfile) {
      return;
    }

    let isMounted = true;
    const supabase = createClient();

    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !isMounted) return;

      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, role, created_at")
        .eq("id", user.id)
        .single();

      if (data && isMounted) {
        setFetchedProfile(data as Profile);
      }
    }

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [initialProfile]);

  const loadNotifications = useCallback(async () => {
    if (!isEmployee) return;

    try {
      const todayIso = new Date().toLocaleDateString("en-CA");
      const response = await fetch(`/api/notifications?today=${todayIso}`);
      if (!response.ok) return;

      const data = (await response.json()) as NotificationsResponse;
      setNotificationCount(data.count ?? 0);
      setNotifications(data.notifications ?? []);
    } catch {
      // Ignore transient notification fetch failures in navbar
    }
  }, [isEmployee]);

  useEffect(() => {
    if (!isEmployee) return;

    const timer = setTimeout(() => {
      void loadNotifications();
    }, 0);

    const handleRefreshEvent = () => {
      void loadNotifications();
    };

    window.addEventListener(
      "leadflow:notifications-updated",
      handleRefreshEvent
    );

    return () => {
      clearTimeout(timer);
      window.removeEventListener(
        "leadflow:notifications-updated",
        handleRefreshEvent
      );
    };
  }, [isEmployee, pathname, loadNotifications]);

  useEffect(() => {
    if (!dropdownOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const avatarInitial =
    profile?.full_name?.trim().charAt(0).toUpperCase() || "•";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Left: Brand */}
          <div className="flex items-center">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 group focus:outline-none"
            >
              <svg
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="w-7 h-7 shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <path
                  d="M7 22L16 10L25 22"
                  stroke="#511919"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M11.5 22L16 15.5L20.5 22"
                  stroke="#C08552"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-serif text-base font-semibold tracking-[0.18em] text-mahogany uppercase">
                LeadFlow
              </span>
            </Link>
          </div>

          {/* Right: Employee Bell + Avatar + Name & Role + Subtle Logout */}
          <div className="flex items-center gap-3 sm:gap-4">
            {isEmployee && (
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((open) => !open)}
                  aria-label="Follow-up notifications"
                  aria-expanded={dropdownOpen}
                  className="relative inline-flex items-center justify-center rounded-lg p-2 text-coffee hover:text-espresso hover:bg-cream/70 focus:outline-none focus:ring-2 focus:ring-caramel/40 transition-colors cursor-pointer"
                >
                  <Bell className="w-5 h-5" strokeWidth={1.75} />
                  {notificationCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
                      {notificationCount > 99 ? "99+" : notificationCount}
                    </span>
                  )}
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white border border-stone-200 shadow-xl overflow-hidden z-40">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 bg-[#FAF6F0]/80">
                      <div>
                        <p className="font-serif text-sm font-semibold text-espresso">
                          Follow-up Reminders
                        </p>
                        <p className="text-[11px] text-coffee">
                          Leads scheduled for today or overdue
                        </p>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-cream border border-cream-border px-2 py-0.5 text-xs font-semibold text-brownie tabular-nums">
                        {notificationCount}
                      </span>
                    </div>

                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <p className="text-sm font-medium text-espresso">
                          All caught up!
                        </p>
                        <p className="mt-1 text-xs text-coffee">
                          No overdue or today&apos;s follow-ups remaining.
                        </p>
                      </div>
                    ) : (
                      <ul className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                        {notifications.map((item) => (
                          <li
                            key={item.id}
                            className="px-4 py-3 hover:bg-[#FAF6F0]/70 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-espresso truncate">
                                  {item.full_name}
                                </p>
                                <p className="text-xs text-coffee truncate">
                                  {item.company_name || "No company"}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  item.urgency === "overdue"
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                }`}
                              >
                                {item.urgency === "overdue"
                                  ? "Overdue"
                                  : "Upcoming Today"}
                              </span>
                            </div>

                            <div className="mt-1.5 flex items-center gap-3 text-[11px] text-stone-500">
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Calendar className="w-3 h-3 text-coffee/70" />
                                {item.follow_up_date}
                              </span>
                              {item.contact_number && (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Phone className="w-3 h-3 text-coffee/70" />
                                  {item.contact_number}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="border-t border-stone-200 bg-[#FAF6F0]/60 px-4 py-2.5 text-right">
                      <Link
                        href="/leads"
                        onClick={() => setDropdownOpen(false)}
                        className="text-xs font-semibold text-brownie hover:text-chestnut transition-colors"
                      >
                        Go to Leads Workspace →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brownie text-xs font-semibold text-[#FAF9F6] ring-2 ring-cream"
              >
                {avatarInitial}
              </div>

              <div className="hidden sm:flex flex-row items-center gap-2">
                <span className="text-sm font-medium text-espresso truncate max-w-[160px]">
                  {profile?.full_name ?? "Loading..."}
                </span>
                {profile?.role && (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize border ${
                      profile.role === "admin"
                        ? "bg-chestnut/10 text-chestnut border-chestnut/25"
                        : "bg-cream text-coffee border-cream-border"
                    }`}
                  >
                    {profile.role}
                  </span>
                )}
              </div>
            </div>

            <div className="h-5 w-px bg-stone-200 hidden sm:block" />

            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              title="Log out"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-500 hover:text-red-700 hover:bg-red-50/80 focus:outline-none focus:ring-2 focus:ring-red-200 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {signingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              )}
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
