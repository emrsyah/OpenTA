"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import { GoogleSsoButton } from "@/components/auth/google-sso-button";
import { CheckIcon, UserCircleIcon } from "@/components/icons";
import { OnboardingDialog } from "@/components/onboarding/onboarding-dialog";
import {
  CohortSelect,
  FacultySelect,
  InterestInput,
  ProgramCombobox,
  StageSelect,
} from "@/components/profile/profile-controls";
import { QuotaList } from "@/components/quota/quota";
import { TopBar } from "@/components/shell/top-bar";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  initials,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAccountStats, useProfile } from "@/hooks/use-profile";
import { authClient } from "@/lib/auth/client";
import {
  fieldsOf,
  type ProfileFields,
  sameFields,
} from "@/lib/profile/options";
import { starterExamples } from "@/lib/profile/suggestions";
import { cn } from "@/lib/utils";
import { SessionsSection } from "./sessions-section";

const SECTIONS = [
  { id: "profil", label: "Profil" },
  { id: "studi", label: "Studi" },
  { id: "kuota", label: "Kuota AI" },
  { id: "tampilan", label: "Tampilan" },
  { id: "sesi", label: "Sesi" },
] as const;

const nf = new Intl.NumberFormat("id-ID");

/**
 * DESIGN.md "Akun": nav 216 on the left; Profil (avatar, name, email, three real counts),
 * Studi (48px rows, label 160 + control) with the "Dari isian Studi" card, Tampilan and Sesi.
 * Studi edits wait in a bottom save bar (status + Batalkan + Simpan); the theme applies at once.
 */
export function AkunPage() {
  const { data: session, isPending } = authClient.useSession();
  const { profile, isLoading, loaded, error, retry, save } = useProfile();
  const user = session?.user;

  if (isPending)
    return (
      <Frame>
        <AkunSkeleton />
      </Frame>
    );

  if (!user) {
    return (
      <Frame>
        <EmptyState
          icon={<UserCircleIcon />}
          title="Masuk untuk melihat akunmu"
          description="Profil studi, perangkat yang masuk dan tema tersimpan di akunmu."
          action={<GoogleSsoButton />}
          className="max-w-md"
        />
      </Frame>
    );
  }

  return (
    <Frame>
      <div className="grid gap-10 md:grid-cols-[216px_minmax(0,1fr)]">
        <SectionNav />
        <div className="flex max-w-170 min-w-0 flex-col gap-12">
          <ProfileHeader
            name={user.name}
            email={user.email}
            image={user.image ?? null}
          />
          {error && !loaded ? (
            <Section id="studi" title="Studi">
              <EmptyState
                title="Isian Studi belum bisa dimuat"
                description="Periksa koneksimu lalu coba lagi."
                action={
                  <Button variant="secondary" size="xs" onClick={retry}>
                    Coba lagi
                  </Button>
                }
              />
            </Section>
          ) : isLoading || !loaded ? (
            <Section id="studi" title="Studi">
              <RowsSkeleton />
            </Section>
          ) : (
            <StudySection
              // Remount from the saved profile after each save, so the draft starts clean.
              key={JSON.stringify(fieldsOf(profile))}
              initial={fieldsOf(profile)}
              programLabel={profile?.programLabel ?? null}
              save={async (fields) => {
                await save({ fields });
              }}
              reopen={(onDone) => (
                <OnboardingAgain
                  profile={profile}
                  save={save}
                  onDone={onDone}
                />
              )}
            />
          )}
          <Section
            id="kuota"
            title="Kuota AI"
            description="Batas harian supaya OpenTA tetap bisa dipakai gratis oleh semua. Terisi penuh lagi setiap pukul 00.00 WIB. Jelajah, Dosen dan Koleksi tidak memakai kuota."
          >
            <QuotaList />
          </Section>
          <Section
            id="tampilan"
            title="Tampilan"
            description="Berlaku langsung di perangkat ini."
          >
            <ThemeRow />
          </Section>
          <Section
            id="sesi"
            title="Sesi"
            description="Perangkat yang sedang masuk ke akunmu."
          >
            <SessionsSection currentToken={session?.session.token} />
          </Section>
        </div>
      </div>
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <TopBar>
        <h1 className="truncate text-row font-medium text-ink-12">Akun</h1>
      </TopBar>
      <div className="flex-1 px-5 pt-4 pb-10 md:px-8 md:pt-6">
        <div className="mx-auto w-full max-w-232">{children}</div>
      </div>
    </>
  );
}

// ── Nav ──────────────────────────────────────────────────────────────

/** Section links; the one in view is marked (nav-active + brand ink, as in the sidebar). */
function SectionNav() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);

  useEffect(() => {
    const root = document.getElementById("panel-scroll");
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = SECTIONS.find((s) => seen.get(s.id));
        if (first) setActive(first.id);
      },
      { root, rootMargin: "-64px 0px -55% 0px" },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    }
    // A link such as /akun#studi lands after the section has rendered.
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
    return () => io.disconnect();
  }, []);

  return (
    <nav aria-label="Bagian akun" className="hidden md:block">
      <ul className="sticky top-20 flex flex-col gap-0.5">
        {SECTIONS.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "location" : undefined}
              className={cn(
                "focus-ring flex h-9 items-center rounded-md px-3 text-body font-medium transition-colors duration-150 ease-snappy",
                active === s.id
                  ? "bg-nav-active text-brand-ink"
                  : "text-ink-11 pointer-fine:hover:bg-nav-active/60 pointer-fine:hover:text-ink-12",
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-20 flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-section text-ink-12">
          {title}
        </h2>
        {description && (
          <p className="text-body text-pretty text-ink-10">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

// ── Profil ───────────────────────────────────────────────────────────

function ProfileHeader({
  name,
  email,
  image,
}: {
  name: string;
  email: string;
  image: string | null;
}) {
  const stats = useAccountStats(true);
  const s = stats.data?.stats;
  const cells: Array<{ label: string; value: number | null; href: string }> = s
    ? [
        { label: "Percakapan", value: s.conversations, href: "/" },
        { label: "Paper tersimpan", value: s.saved, href: "/koleksi" },
        ...(s.reviews === null
          ? []
          : [
              {
                label: "Proyek review",
                value: s.reviews,
                href: "/literatur-review",
              },
            ]),
      ]
    : [];

  return (
    <Section id="profil" title="Profil">
      <div className="flex flex-col rounded-lg bg-raised shadow-card">
        <div className="flex items-center gap-4 p-5">
          <Avatar size="lg">
            {image && <AvatarImage src={image} alt="" />}
            <AvatarFallback className="text-[18px]">
              {initials(name || email)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <p className="truncate text-card-title font-medium text-ink-12">
              {name || "Tanpa nama"}
            </p>
            <p className="truncate text-body text-ink-11">{email}</p>
            <p className="text-meta text-ink-10">
              Nama dan foto mengikuti akun Google-mu
            </p>
          </div>
        </div>
        <div
          className={cn(
            "grid border-t-[0.5px] border-line",
            cells.length === 2 ? "grid-cols-2" : "grid-cols-3",
          )}
        >
          {stats.isLoading ? (
            [0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex flex-col gap-2 border-line px-5 py-4 not-first:border-l-[0.5px]"
              >
                <Skeleton className="h-6 w-10" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))
          ) : stats.error ? (
            <div className="col-span-3 flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <p className="text-meta text-ink-10">
                Angka akun belum bisa dimuat.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="pointer-coarse:h-11"
                onClick={() => stats.mutate()}
              >
                Coba lagi
              </Button>
            </div>
          ) : (
            cells.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                className="focus-ring flex min-h-11 flex-col gap-0.5 border-line px-5 py-4 transition-colors duration-150 ease-snappy not-first:border-l-[0.5px] pointer-fine:hover:bg-control-hover"
              >
                <span className="text-section text-ink-12 tabular-nums">
                  {nf.format(c.value ?? 0)}
                </span>
                <span className="text-meta text-ink-10">{c.label}</span>
              </Link>
            ))
          )}
        </div>
      </div>
    </Section>
  );
}

// ── Studi ────────────────────────────────────────────────────────────

function StudySection({
  initial,
  programLabel: savedProgramLabel,
  save,
  reopen,
}: {
  initial: ProfileFields;
  programLabel: string | null;
  save: (fields: ProfileFields) => Promise<void>;
  reopen: (onDone: () => void) => ReactNode;
}) {
  const [draft, setDraft] = useState(initial);
  const [programLabel, setProgramLabel] = useState(savedProgramLabel);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(false);
  const dirty = !sameFields(draft, initial);
  const set = (patch: Partial<ProfileFields>) => {
    setFailed(false);
    setDraft((d) => ({ ...d, ...patch }));
  };

  // Leaving with unsaved edits asks first (the browser's own prompt).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const submit = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await save(draft);
      toast.success("Isian Studi tersimpan");
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section
      id="studi"
      title="Studi"
      description="Dipakai untuk contoh pertanyaan dan cara jawaban ditulis. Semua boleh kosong."
    >
      <div className="flex flex-col rounded-lg bg-raised shadow-card">
        <Row
          label="Fakultas"
          htmlFor="akun-faculty"
          onClear={draft.faculty ? () => set({ faculty: null }) : undefined}
        >
          <FacultySelect
            id="akun-faculty"
            value={draft.faculty}
            onChange={(faculty) => set({ faculty })}
          />
        </Row>
        <Row
          label="Program studi"
          htmlFor="akun-program"
          onClear={
            draft.program
              ? () => {
                  set({ program: null });
                  setProgramLabel(null);
                }
              : undefined
          }
        >
          <ProgramCombobox
            id="akun-program"
            value={draft.program}
            label={programLabel}
            onChange={(p) => {
              set({ program: p.value });
              setProgramLabel(p.label);
            }}
          />
        </Row>
        <Row
          label="Angkatan"
          htmlFor="akun-cohort"
          onClear={
            draft.cohortYear ? () => set({ cohortYear: null }) : undefined
          }
        >
          <CohortSelect
            id="akun-cohort"
            value={draft.cohortYear}
            onChange={(cohortYear) => set({ cohortYear })}
          />
        </Row>
        <Row
          label="Tahap TA"
          htmlFor="akun-stage"
          onClear={draft.stage ? () => set({ stage: null }) : undefined}
        >
          <StageSelect
            id="akun-stage"
            value={draft.stage}
            onChange={(stage) => set({ stage })}
          />
        </Row>
        <Row label="Minat" htmlFor="akun-interests" top>
          <InterestInput
            id="akun-interests"
            value={draft.interests}
            onChange={(interests) => set({ interests })}
            showIdeas={false}
          />
        </Row>
      </div>

      {/* The intro starts from the saved answers, so unsaved edits block it. */}
      <FromStudy
        fields={draft}
        onAgain={dirty || saving ? undefined : () => setAgain(true)}
      />
      {again && reopen(() => setAgain(false))}

      {(dirty || saving) && (
        <div className="sticky bottom-4 z-10 flex items-center gap-2 rounded-lg bg-raised py-2 pr-2 pl-4 shadow-menu animate-in fade-in-0 duration-200 ease-snappy motion-safe:slide-in-from-bottom-2 max-md:bottom-[max(1rem,env(safe-area-inset-bottom))]">
          <p
            role="status"
            className={cn(
              "min-w-0 flex-1 truncate text-body",
              failed ? "text-danger-ink" : "text-ink-11",
            )}
          >
            {failed
              ? "Belum tersimpan, coba lagi"
              : "Ada perubahan yang belum disimpan"}
          </p>
          <Button
            variant="ghost"
            size="sm"
            disabled={saving}
            className="pointer-coarse:h-11"
            onClick={() => {
              setDraft(initial);
              setProgramLabel(savedProgramLabel);
              setFailed(false);
            }}
          >
            Batalkan
          </Button>
          <Button
            size="sm"
            disabled={saving}
            className="min-w-20 pointer-coarse:h-11"
            onClick={submit}
          >
            {saving ? (
              <>
                <Spinner /> Menyimpan…
              </>
            ) : (
              "Simpan"
            )}
          </Button>
        </div>
      )}
    </Section>
  );
}

/** Settings row: 48px, label 160 + control; stacks on a phone. */
function Row({
  label,
  htmlFor,
  top,
  onClear,
  children,
}: {
  label: string;
  htmlFor: string;
  top?: boolean;
  /** Shown while the field has a value: every Studi field may be left empty. */
  onClear?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-h-12 gap-1.5 border-line px-4 py-2.5 not-last:border-b-[0.5px] md:grid-cols-[160px_minmax(0,1fr)] md:gap-4",
        top ? "md:items-start" : "md:items-center",
      )}
    >
      <label
        htmlFor={htmlFor}
        className={cn("text-body font-medium text-ink-11", top && "md:pt-2")}
      >
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1 md:max-w-90">{children}</div>
        {onClear && (
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0 pointer-coarse:h-11"
            onClick={onClear}
          >
            Kosongkan
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * "Dari isian Studi": what the answers above change today, stated plainly. Each line says
 * what happens with the current draft, including what is not used, so nothing is implied.
 */
function FromStudy({
  fields,
  onAgain,
}: {
  fields: ProfileFields;
  /** Absent while there are unsaved edits. */
  onAgain?: () => void;
}) {
  const first = starterExamples(fields)[0];
  const lines: Array<{ done: boolean; text: ReactNode }> = [
    fields.interests.length
      ? {
          done: true,
          text: (
            <>
              Contoh pertanyaan di Beranda memakai minatmu, misalnya “
              {first.text}”
            </>
          ),
        }
      : {
          done: false,
          text: "Isi minat supaya contoh pertanyaan di Beranda sesuai topikmu",
        },
    fields.stage || fields.program || fields.interests.length
      ? {
          done: true,
          text: "Jawaban menyesuaikan prodi, tahap dan minatmu. Paper yang dicari tidak berubah",
        }
      : {
          done: false,
          text: "Isi prodi atau tahap supaya jawaban menyesuaikan kebutuhanmu",
        },
    {
      done: false,
      text: "Pencarian tidak dibatasi ke prodimu. Pakai Filter di Beranda untuk menyaring",
    },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-raised p-4 shadow-card">
      <p className="text-card-title font-medium text-ink-12">
        Dari isian Studi
      </p>
      <ul className="flex flex-col gap-2">
        {lines.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed three lines
          <li key={i} className="flex items-start gap-2 text-meta text-ink-11">
            <CheckIcon
              className={cn(
                "mt-[3px] size-3 shrink-0",
                l.done ? "text-success-ink" : "text-ink-9",
              )}
            />
            <span className="text-pretty">{l.text}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-2">
        <Button
          variant="ghost"
          size="xs"
          className="-ml-2.5 pointer-coarse:h-11"
          disabled={!onAgain}
          onClick={onAgain}
        >
          Ulangi pengenalan
        </Button>
        {!onAgain && (
          <span className="text-meta text-ink-10">
            Simpan atau batalkan perubahan dulu
          </span>
        )}
      </div>
    </div>
  );
}

function OnboardingAgain({
  profile,
  save,
  onDone,
}: {
  profile: Parameters<typeof OnboardingDialog>[0]["profile"];
  save: Parameters<typeof OnboardingDialog>[0]["save"];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <OnboardingDialog
      again
      open={open}
      profile={profile}
      save={save}
      onClose={() => {
        setOpen(false);
        // Let the exit animation play before unmounting.
        setTimeout(onDone, 220);
      }}
    />
  );
}

// ── Tampilan ─────────────────────────────────────────────────────────

function ThemeRow() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded-lg bg-raised px-4 py-2.5 shadow-card">
      <span className="text-body font-medium text-ink-11">Tema</span>
      {mounted ? (
        <Segmented
          value={theme ?? "system"}
          onValueChange={setTheme}
          aria-label="Tema"
        >
          <SegmentedItem value="light">Terang</SegmentedItem>
          <SegmentedItem value="dark">Gelap</SegmentedItem>
          <SegmentedItem value="system">Ikuti sistem</SegmentedItem>
        </Segmented>
      ) : (
        <Skeleton className="h-8 w-56 rounded-full" />
      )}
    </div>
  );
}

// ── Skeletons ────────────────────────────────────────────────────────

function RowsSkeleton() {
  return (
    <div className="flex flex-col rounded-lg bg-raised shadow-card">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="grid min-h-12 items-center gap-4 border-line px-4 py-2.5 not-last:border-b-[0.5px] md:grid-cols-[160px_minmax(0,1fr)]"
        >
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-9 w-full md:max-w-90" />
        </div>
      ))}
    </div>
  );
}

function AkunSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-[216px_minmax(0,1fr)]">
      <div className="hidden flex-col gap-2 md:flex">
        {SECTIONS.map((s) => (
          <Skeleton key={s.id} className="h-9 w-full" />
        ))}
      </div>
      <div className="flex max-w-170 flex-col gap-4">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    </div>
  );
}
