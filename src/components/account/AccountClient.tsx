"use client";

import React, {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { dialog } from "@/components/ui/Dialog";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { AnimatedSelect } from "@/components/ui/AnimatedSelect";
import { useOptimisticPathname } from "@/components/ui/NavigationFeedback";
import {
  changePassword,
  changeUsername,
  deleteAccount,
  updateProfile,
  uploadAvatarPath,
} from "@/actions/account";
import { SignOutButton } from "@/components/layout/SignOutButton";
import type {
  AccountAttemptSummary,
  AccountPagePayload,
} from "@/lib/data/practice";
import { compressAndUpload } from "@/lib/images/compress";
import {
  clearPreviewProgress,
  emitProfileUpdated,
  exportPreviewDataJson,
  getPreviewAttempts,
  getPreviewProfileOverrides,
  savePreviewProfileOverrides,
} from "@/lib/preview-store";
import {
  normalizeCourseName,
  PSYCHOLOGY_COURSE_NAME,
} from "@/lib/course";

const YEAR_OPTIONS = [
  { value: "", label: "Not Specified" },
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
  { value: "5", label: "5th Year" },
];

function formatAttemptDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      // fixed zone: server (UTC) and browser must format identically for hydration
      timeZone: "Asia/Manila",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function formatAttemptMode(mode: AccountAttemptSummary["mode"]) {
  if (mode === "challenge") return "Timed challenge";
  if (mode === "weak_spots") return "Weak spots quiz";
  return "Practice quiz";
}

const noopSub = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noopSub,
    () => true,
    () => false,
  );
}

export function AccountClient({
  data,
  activeView = "overview",
}: {
  data: AccountPagePayload;
  activeView?: "overview" | "progress" | "security";
}) {
  const router = useRouter();
  const pathname = usePathname() || "/account";
  const { effectivePathname, pendingPath } = useOptimisticPathname(pathname);
  const hydrated = useHydrated();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [refreshTick, setRefreshTick] = useState(0);

  const previewOverrides = useMemo(() => {
    void refreshTick;
    if (!data.isPreviewMode || !hydrated) return {};
    return getPreviewProfileOverrides();
  }, [data.isPreviewMode, hydrated, refreshTick]);

  const effectiveProfile = useMemo(
    () => ({
      ...data.profile,
      ...previewOverrides,
    }),
    [data.profile, previewOverrides],
  );

  const initialCourse = normalizeCourseName(data.profile.course);
  const [displayName, setDisplayName] = useState(data.profile.display_name);
  const [username, setUsername] = useState(data.profile.username);
  const [course, setCourse] = useState(initialCourse);
  const [yearLevel, setYearLevel] = useState(
    data.profile.year_level ? String(data.profile.year_level) : "",
  );
  const [section, setSection] = useState(data.profile.section ?? "");
  // Last saved values: the unsaved-changes guard compares the form against these.
  const [savedProfile, setSavedProfile] = useState(() => ({
    displayName: data.profile.display_name,
    username: data.profile.username,
    course: initialCourse,
    yearLevel: data.profile.year_level ? String(data.profile.year_level) : "",
    section: data.profile.section ?? "",
  }));
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(
    data.profile.avatar_url,
  );

  const [profileStatus, setProfileStatus] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  // Security states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwStatus, setPwStatus] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const profileDirty =
    displayName !== savedProfile.displayName ||
    username !== savedProfile.username ||
    course !== savedProfile.course ||
    yearLevel !== savedProfile.yearLevel ||
    section !== savedProfile.section;
  useUnsavedChangesGuard(profileDirty || Boolean(currentPassword || newPassword), {
    message: profileDirty
      ? "Your profile has unsaved changes. Leave now and they will be lost."
      : "You started changing your password but haven't saved it. Leave anyway?",
  });
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dataNotice, setDataNotice] = useState<string | null>(null);

  // Combine server attempts with local preview attempts when in preview mode
  const effectiveAttempts: AccountAttemptSummary[] = useMemo(() => {
    void refreshTick;
    if (!data.isPreviewMode || !hydrated) return data.recentAttempts;
    const local = getPreviewAttempts()
      .filter((a) => a.status === "finished")
      .map((a) => ({
        id: a.id,
        mode: a.mode,
        status: a.status,
        started_at: a.started_at,
        finished_at: a.finished_at,
        correct_count: a.correct_count,
        question_count: a.question_count,
        score: a.score,
        challenge_id: a.challenge_id,
      }));
    return local.length > 0 ? local : data.recentAttempts;
  }, [data.isPreviewMode, data.recentAttempts, hydrated, refreshTick]);

  const effectiveBestPoints = useMemo(() => {
    if (!data.isPreviewMode || !hydrated) return data.bestChallengePoints;
    const localMax = effectiveAttempts
      .filter((a) => a.mode === "challenge")
      .reduce((m, a) => Math.max(m, a.score), 0);
    return Math.max(data.bestChallengePoints, localMax);
  }, [
    data.bestChallengePoints,
    data.isPreviewMode,
    effectiveAttempts,
    hydrated,
  ]);

  const effectiveQuizzesCount = useMemo(() => {
    if (!data.isPreviewMode || !hydrated) return data.quizzesCount;
    return effectiveAttempts.length;
  }, [data.isPreviewMode, data.quizzesCount, effectiveAttempts.length, hydrated]);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileStatus(null);

    startTransition(async () => {
      const parsedYear = yearLevel ? Number(yearLevel) : null;

      if (data.isPreviewMode) {
        savePreviewProfileOverrides({
          display_name: displayName.trim() || data.profile.display_name,
          username: username.trim().toLowerCase() || data.profile.username,
          course: course.trim() || null,
          year_level: parsedYear,
          section: section.trim() || null,
          avatar_url: avatarPreviewUrl,
        });
        setRefreshTick((t) => t + 1);
        setSavedProfile({ displayName, username, course, yearLevel, section });
        setProfileStatus({
          kind: "ok",
          text: "Profile saved to this preview session.",
        });
        return;
      }

      const profRes = await updateProfile({
        displayName: displayName.trim(),
        course: course.trim() || null,
        yearLevel: parsedYear,
        section: section.trim() || null,
      });
      if (!profRes.ok) {
        setProfileStatus({ kind: "error", text: profRes.message });
        return;
      }

      const normalizedUser = username.trim().toLowerCase();
      if (normalizedUser !== data.profile.username) {
        const uRes = await changeUsername(normalizedUser);
        if (!uRes.ok) {
          setProfileStatus({ kind: "error", text: uRes.message });
          return;
        }
      }

      emitProfileUpdated({
        display_name: displayName.trim() || data.profile.display_name,
        username: normalizedUser || data.profile.username,
      });
      setSavedProfile({ displayName, username, course, yearLevel, section });
      router.refresh();
      setProfileStatus({ kind: "ok", text: "Profile saved." });
    });
  }

  async function handleAvatarChange(file: File) {
    setProfileStatus(null);
    if (data.isPreviewMode) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : null;
        setAvatarPreviewUrl(dataUrl);
        savePreviewProfileOverrides({ avatar_url: dataUrl });
        setRefreshTick((t) => t + 1);
        setProfileStatus({ kind: "ok", text: "Profile picture updated." });
      };
      reader.readAsDataURL(file);
      return;
    }

    try {
      const uploaded = await compressAndUpload(file, "avatar", data.profile.id);
      const res = await uploadAvatarPath(uploaded.path);
      if (!res.ok) {
        setProfileStatus({ kind: "error", text: res.message });
        return;
      }
      setAvatarPreviewUrl(res.data.avatarUrl);
      emitProfileUpdated({ avatar_url: res.data.avatarUrl });
      router.refresh();
      setProfileStatus({ kind: "ok", text: "Profile picture updated." });
    } catch (err) {
      setProfileStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Upload failed.",
      });
    }
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwStatus(null);

    if (data.isPreviewMode) {
      setPwStatus({
        kind: "ok",
        text: "Password changes apply when connected to Supabase Auth.",
      });
      setCurrentPassword("");
      setNewPassword("");
      return;
    }

    startTransition(async () => {
      const res = await changePassword({
        currentPassword,
        newPassword,
      });
      if (!res.ok) {
        setPwStatus({ kind: "error", text: res.message });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPwStatus({ kind: "ok", text: "Password updated." });
    });
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteError(null);

    if (data.isPreviewMode) {
      setDeleteError(
        "Account deletion is disabled in sandbox preview mode.",
      );
      return;
    }

    const ok = await dialog.confirm({
      title: "Delete your account?",
      message:
        "This permanently deletes your account, profile picture, reading progress, flashcards and quiz history. You will be signed out, and this cannot be undone.",
      confirmLabel: "Delete My Account",
      cancelLabel: "Keep My Account",
      tone: "danger",
    });
    if (!ok) return;

    startTransition(async () => {
      const res = await deleteAccount({
        password: deletePassword,
        confirm: deleteConfirm,
      });
      if (res && !res.ok) {
        setDeleteError(res.message);
      }
    });
  }

  function handleExportJson() {
    const json = data.isPreviewMode
      ? exportPreviewDataJson(data.profile as unknown as Record<string, unknown>)
      : JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            profile: data.profile,
            stats: {
              finishedModules: data.finishedModulesCount,
              quizzes: data.quizzesCount,
              bestPoints: data.bestChallengePoints,
            },
            recentAttempts: data.recentAttempts,
          },
          null,
          2,
        );

    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `psy-e4-${effectiveProfile.username}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDataNotice("Backup JSON downloaded.");
  }

  async function handleClearLocalProgress() {
    const ok = await dialog.confirm({
      title: "Clear My Progress?",
      message: "Your quiz history and flashcard progress saved in this browser will be deleted. This can't be undone.",
      confirmLabel: "Clear Progress",
      tone: "danger",
    });
    if (!ok) return;
    clearPreviewProgress();
    setRefreshTick((t) => t + 1);
    setDataNotice("Local preview quiz & flashcard progress cleared.");
  }

  const initialLetter = (effectiveProfile.display_name || effectiveProfile.username || "S")
    .trim()
    .charAt(0)
    .toUpperCase();
  const displayAvatar = avatarPreviewUrl ?? effectiveProfile.avatar_url;

  return (
    <div className="w-full max-w-full overflow-x-clip">
      {/* ACCOUNT MANAGEMENT HERO (My Account.png + Pattern 6 Parallax) */}
      <section data-pq-page-header className="relative overflow-hidden bg-[#0F2E12] px-4 pb-12 pt-6 text-white sm:px-6 sm:pb-18 sm:pt-9 lg:px-8">
        <div
          aria-hidden="true"
          data-sr-parallax="0.24" suppressHydrationWarning
          className="pq-page-header-glow pointer-events-none absolute -inset-y-10 inset-x-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 24%, rgba(169,199,139,0.18) 0%, transparent 45%), linear-gradient(135deg, #0F2E12 0%, #173F1A 60%, #245A1F 100%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl" data-sr="up" suppressHydrationWarning>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CFE1B9] sm:text-xs">
            Account Management
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-white sm:text-4xl">
            My Account
          </h1>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#CFE1B9] sm:text-sm">
            Your profile, learning history and security settings.
          </p>

          {/* Sub-route Navigation Pills */}
          <nav
            aria-label="Account sections"
            className="pq-scroll-x mt-5 flex items-center gap-2"
          >
            {(
              [
                { id: "overview", label: "Profile & Overview", href: "/account" },
                { id: "progress", label: "My Progress", href: "/account/progress" },
                { id: "security", label: "Security & Session", href: "/account/security" },
              ] as const
            ).map((tab) => {
              const active =
                tab.href === "/account"
                  ? effectivePathname === "/account"
                  : effectivePathname === tab.href ||
                    effectivePathname.startsWith(`${tab.href}/`);
              const loadingThis = pendingPath === tab.href;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`cursor-pointer inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? "bg-[#E6F0DF] text-[#0F2E12] shadow-2xs"
                      : "border border-[#3F7A2E]/70 bg-[#163B19]/80 text-[#DCEBCA] hover:bg-[#245A1F]"
                  }`}
                >
                  {loadingThis && (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  )}
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      {/* ELEVATED WORKSPACE SHEET */}
      <div className="relative z-10 -mt-5 w-full max-w-full rounded-t-[26px] border-t border-[#ddead1] bg-[#FCFDFB] px-4 pb-12 pt-5 shadow-sheet sm:mx-auto sm:-mt-10 sm:max-w-7xl sm:rounded-[30px] sm:border-0 sm:bg-transparent sm:px-6 sm:pt-10 sm:shadow-none lg:px-8">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          {/* LEFT COLUMN: EDIT PROFILE & SECURITY */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            {(activeView === "overview" || activeView === "security") && (
              <>
                {activeView === "overview" && (
                  /* CARD 1: EDIT PROFILE (My Account.png top card) */
                  <section
                    data-sr="up" suppressHydrationWarning
                    aria-labelledby="edit-profile-heading"
                    className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
                  >
                    <div className="flex items-center gap-2.5">
                      <User
                        className="h-5 w-5 shrink-0 text-[#245A1F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <h2
                        id="edit-profile-heading"
                        className="text-lg font-bold text-[#0F2E12] sm:text-xl"
                      >
                        Edit Profile
                      </h2>
                    </div>

                    {/* Avatar + Change picture */}
                    <div className="mt-5 flex flex-wrap items-center gap-3.5">
                      {displayAvatar ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={displayAvatar}
                          alt={effectiveProfile.display_name}
                          className="h-14 w-14 shrink-0 rounded-full border border-[#c7ddb5] bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#A6B98B] text-lg font-bold text-[#0F2E12]">
                          {initialLetter}
                        </div>
                      )}

                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleAvatarChange(f);
                          e.target.value = "";
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="inline-flex min-h-10 items-center rounded-xl border border-[#4b6043] bg-white px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
                      >
                        Change Picture
                      </button>

                      {data.email && (
                        <span className="text-xs text-[#606F49]">
                          {data.email}
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                      <div>
                        <label
                          htmlFor="acc-display-name"
                          className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                        >
                          Display Name
                        </label>
                        <input
                          id="acc-display-name"
                          type="text"
                          required
                          maxLength={80}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="acc-username"
                          className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                        >
                          Username
                        </label>
                        <input
                          id="acc-username"
                          type="text"
                          required
                          maxLength={24}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                        />
                        <p className="mt-1 text-[11px] text-[#606F49]">
                          Lowercase letters, numbers, dots or underscores. Can be
                          changed once every 30 days.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="acc-course"
                          className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                        >
                          Course
                        </label>
                        <input
                          id="acc-course"
                          type="text"
                          maxLength={80}
                          placeholder={PSYCHOLOGY_COURSE_NAME}
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="acc-year-level"
                          className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                        >
                          Year Level
                        </label>
                        <div className="mt-1.5">
                          <AnimatedSelect
                            id="acc-year-level"
                            ariaLabel="Select year level"
                            value={yearLevel}
                            onChange={setYearLevel}
                            options={YEAR_OPTIONS}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="acc-section"
                          className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                        >
                          Section
                        </label>
                        <input
                          id="acc-section"
                          type="text"
                          maxLength={20}
                          placeholder="A"
                          value={section}
                          onChange={(e) => setSection(e.target.value)}
                          className="mt-1.5 min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white px-3.5 py-2.5 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none focus:ring-2 focus:ring-[#245A1F]/15"
                        />
                      </div>

                      {profileStatus && (
                        <div
                          role="status"
                          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                            profileStatus.kind === "ok"
                              ? "border-[#95bb72] bg-[#EEF3E9] text-[#0F2E12]"
                              : "border-red-200 bg-red-50 text-red-800"
                          }`}
                        >
                          {profileStatus.kind === "ok" ? (
                            <Check
                              className="h-4 w-4 shrink-0 text-[#245A1F]"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertCircle
                              className="h-4 w-4 shrink-0"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                          <span>{profileStatus.text}</span>
                        </div>
                      )}

                      <div className="pt-1">
                        <button
                          type="submit"
                          disabled={pending}
                          aria-busy={pending}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98] hover:bg-[#3F7A2E] disabled:opacity-50 cursor-pointer"
                        >
                          {pending && (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                          {!pending && profileStatus?.kind === "ok" && (
                            <Check
                              className="h-4 w-4"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          )}
                          <span>Save Profile</span>
                        </button>
                      </div>
                    </form>
                  </section>
                )}

                {/* SECURITY & SESSION CARD */}
                <section
                  data-sr="up" suppressHydrationWarning
                  aria-labelledby="security-card-heading"
                  className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Shield
                        className="h-5 w-5 shrink-0 text-[#245A1F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <h2
                        id="security-card-heading"
                        className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl"
                      >
                        Security &amp;{" "}
                        <span className="inline-block">Session</span>
                      </h2>
                    </div>
                    <SignOutButton
                      isPreviewMode={data.isPreviewMode}
                      variant="card"
                    />
                  </div>

                  <form
                    onSubmit={handleChangePassword}
                    className="mt-5 space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="sec-current-pw"
                        className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                      >
                        Current Password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="sec-current-pw"
                          type={showCurrentPw ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          placeholder="Enter your current password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white py-2.5 pl-3.5 pr-11 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            showCurrentPw ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowCurrentPw((v) => !v)}
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#606F49] hover:bg-[#F4F7F1] cursor-pointer"
                        >
                          {showCurrentPw ? (
                            <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="sec-new-pw"
                        className="block text-xs font-semibold text-[#4b6043] sm:text-sm"
                      >
                        New Password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="sec-new-pw"
                          type={showNewPw ? "text" : "password"}
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="At least 8 characters with letters & numbers"
                          className="min-h-11 w-full rounded-xl border border-[#c7ddb5] bg-white py-2.5 pl-3.5 pr-11 text-sm text-[#0F2E12] focus:border-[#245A1F] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            showNewPw ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowNewPw((v) => !v)}
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#606F49] hover:bg-[#F4F7F1] cursor-pointer"
                        >
                          {showNewPw ? (
                            <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {pwStatus && (
                      <p
                        role="status"
                        className={`text-xs font-medium ${
                          pwStatus.kind === "ok"
                            ? "text-[#245A1F]"
                            : "text-red-700"
                        }`}
                      >
                        {pwStatus.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={pending}
                      aria-busy={pending}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#245A1F] bg-[#EEF3E9] px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#E2F0DA] sm:text-sm cursor-pointer"
                    >
                      {pending && (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                      {!pending && pwStatus?.kind === "ok" && (
                        <Check
                          className="h-4 w-4"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      )}
                      Update Password
                    </button>
                  </form>

                  {activeView === "security" && (
                    <form
                      onSubmit={handleDeleteAccount}
                      className="mt-7 border-t border-[#EEF3E9] pt-6 space-y-3"
                    >
                      <h3 className="flex items-center gap-2 text-sm font-bold text-red-800">
                        <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Delete Account</span>
                      </h3>
                      <p className="text-xs leading-relaxed text-[#606F49]">
                        Permanently removes your account, reading progress, and
                        quiz attempts. Enter your password and type{" "}
                        <strong>DELETE</strong> to confirm.
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                          type="password"
                          required
                          placeholder="Your password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          className="min-h-10 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs text-[#0F2E12] sm:text-sm"
                        />
                        <input
                          type="text"
                          required
                          placeholder='Type "DELETE"'
                          value={deleteConfirm}
                          onChange={(e) => setDeleteConfirm(e.target.value)}
                          className="min-h-10 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs text-[#0F2E12] sm:text-sm"
                        />
                      </div>
                      {deleteError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {deleteError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={pending || deleteConfirm !== "DELETE"}
                        aria-busy={pending}
                        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-40 cursor-pointer"
                      >
                        {pending && (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        )}
                        Permanently Delete Account
                      </button>
                    </form>
                  )}
                </section>
              </>
            )}

            {activeView === "progress" && (
              /* FULL HISTORY VIEW ON /account/progress */
              <section
                data-sr="up" suppressHydrationWarning
                className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart3
                    className="h-5 w-5 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <h2 className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl">
                    Quiz &amp; Challenge History
                  </h2>
                </div>

                {effectiveAttempts.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#606F49] sm:text-sm">
                    No completed quizzes yet. Start a practice quiz or timed
                    challenge to build your history.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#EEF3E9]">
                    {effectiveAttempts.map((att) => {
                      const href =
                        att.mode === "challenge"
                          ? `/challenge/${att.id}/results`
                          : `/practice/${att.id}/results`;
                      return (
                        <li key={att.id} className="py-3.5">
                          <Link
                            href={href}
                            className="flex items-center justify-between gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-[#F8FAF6] cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0F2E12]">
                                {formatAttemptMode(att.mode)}
                              </p>
                              <p className="text-xs text-[#606F49]">
                                {formatAttemptDate(att.started_at)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <span className="text-sm font-bold text-[#0F2E12]">
                                {att.correct_count}/{att.question_count}
                                {att.mode === "challenge"
                                  ? ` · ${att.score} pts`
                                  : ""}
                              </span>
                              <ArrowRight
                                className="h-4 w-4 text-[#245A1F]"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
          </div>

          {/* RIGHT COLUMN: MY PROGRESS + YOUR LOCAL DATA (My Account.png middle & bottom cards) */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            {/* CARD 2: MY PROGRESS */}
            <section
              data-sr="up" suppressHydrationWarning
              aria-labelledby="my-progress-heading"
              className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <BarChart3
                    className="h-5 w-5 shrink-0 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <h2
                    id="my-progress-heading"
                    className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl"
                  >
                    My Progress
                  </h2>
                </div>
                {activeView !== "progress" && (
                  <Link
                    href="/account/progress"
                    className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#245A1F] hover:underline cursor-pointer"
                  >
                    Full History
                  </Link>
                )}
              </div>

              {/* 3 Stat Columns: Finished | Quizzes | Best points */}
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-2xl font-bold text-[#0F2E12]">
                    {data.finishedModulesCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#606F49]">Finished</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#0F2E12]">
                    {effectiveQuizzesCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#606F49]">Quizzes</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#0F2E12]">
                    {effectiveBestPoints}
                  </p>
                  <p className="mt-0.5 text-xs text-[#606F49]">Best Points</p>
                </div>
              </div>

              {/* Recent quizzes */}
              <div className="mt-6">
                <h3 className="text-sm font-bold text-[#0F2E12]">
                  Recent Quizzes
                </h3>
                {effectiveAttempts.length === 0 ? (
                  <p className="mt-2.5 text-xs text-[#606F49]">
                    No quiz attempts recorded yet.
                  </p>
                ) : (
                  <ul className="mt-2.5 divide-y divide-[#EEF3E9]">
                    {effectiveAttempts.slice(0, 5).map((att) => {
                      const href =
                        att.mode === "challenge"
                          ? `/challenge/${att.id}/results`
                          : `/practice/${att.id}/results`;
                      return (
                        <li key={att.id} className="py-2.5">
                          <Link
                            href={href}
                            className="flex items-center justify-between gap-3 transition-colors hover:text-[#245A1F] cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#0F2E12]">
                                {formatAttemptMode(att.mode)}
                              </p>
                              <p className="text-xs text-[#606F49]">
                                {formatAttemptDate(att.started_at)}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm font-bold text-[#0F2E12]">
                              {att.correct_count}/{att.question_count}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>

            {/* CARD 3: YOUR LOCAL DATA / STUDY DATA EXPORT (My Account.png bottom card) */}
            <section
              data-sr="up" suppressHydrationWarning
              aria-labelledby="local-data-heading"
              className="rounded-3xl border border-[#ddead1] bg-white p-5 shadow-card sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <Download
                  className="h-5 w-5 shrink-0 text-[#245A1F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2
                  id="local-data-heading"
                  className="text-lg font-bold leading-snug text-[#0F2E12] sm:text-xl"
                >
                  {data.isPreviewMode ? "Your Local Data" : "Your Study Data"}
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#606F49] sm:text-sm">
                {data.isPreviewMode
                  ? "Your edits and progress are saved in this browser. Export a backup before clearing browser storage."
                  : "Download a portable JSON snapshot of your profile and recent assessment history anytime."}
              </p>

              {dataNotice && (
                <p
                  role="status"
                  className="mt-3 text-xs font-semibold text-[#245A1F]"
                >
                  {dataNotice}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
                >
                  <Download
                    className="h-4 w-4 text-[#245A1F]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Export JSON</span>
                </button>

                {data.isPreviewMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleClearLocalProgress()}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#E6F0DF] px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#d7e7cc] sm:text-sm cursor-pointer"
                    >
                      Clear My Progress
                    </button>

                    {data.profile.role === "admin" ? (
                      <button
                        type="button"
                        onClick={() => {
                          document.cookie =
                            "pq_preview_role=; path=/; max-age=0";
                          router.push("/account");
                          router.refresh();
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
                      >
                        <Shield
                          className="h-4 w-4 text-[#245A1F]"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Switch Back to Student Preview</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          document.cookie =
                            "pq_preview_role=admin; path=/; max-age=86400";
                          router.push("/admin/modules");
                          router.refresh();
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#c7ddb5] bg-white px-4 py-2 text-xs font-semibold text-[#0F2E12] transition-colors hover:bg-[#EEF3E9] sm:text-sm cursor-pointer"
                      >
                        <Shield
                          className="h-4 w-4 text-[#245A1F]"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Preview Admin Workspace</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
