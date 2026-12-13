"use client";

import Image from "next/image";
import { type ReactNode, useRef, useState } from "react";
import { StarterExamples } from "@/components/beranda/starter-examples";
import {
  CohortSelect,
  FacultySelect,
  InterestInput,
  ProgramCombobox,
  StagePicker,
} from "@/components/profile/profile-controls";
import { ProgramInsight } from "@/components/profile/program-insight";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { StepBars } from "@/components/ui/step-bars";
import {
  fieldsOf,
  type ProfileFields,
  type ProfileUpdate,
  type StudentProfile,
  sameFields,
  stageLabel,
} from "@/lib/profile/options";
import { starterExamples } from "@/lib/profile/suggestions";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Topik apa yang ingin kamu dalami?",
    description:
      "Tulis dengan kata-katamu sendiri. Contoh pertanyaan di Beranda akan memakai topik ini.",
  },
  {
    title: "Kamu kuliah di mana?",
    description:
      "Supaya jawaban bisa menyebut TA dari prodimu. Semua prodi tetap dicari.",
  },
  {
    title: "Sampai mana TA-mu sekarang?",
    description:
      "Jawaban dan langkah yang disarankan menyesuaikan tahapmu. Bisa diubah kapan saja di Akun.",
  },
] as const;

/**
 * DESIGN.md "Onboarding": a 900px modal, radius 12, over the backdrop. Form 540 on the left
 * (logo, three bars, title 20/500, fields, Lewati / Kembali + Lanjut), and on the right a live
 * preview on `ground` that follows the answers. Phone: full screen, no preview.
 *
 * Every step is optional. Finishing saves the fields and stamps `onboarded_at`; any other way
 * out (Lewati, Esc, the backdrop) saves what was filled and stamps `skipped_at`, so it never
 * comes back on its own.
 */
export function OnboardingDialog({
  open,
  profile,
  save,
  onClose,
  again = false,
}: {
  open: boolean;
  /** Reopened from Akun: closing it early cancels instead of recording a skip. */
  again?: boolean;
  profile: StudentProfile | null;
  save: (update: ProfileUpdate) => Promise<StudentProfile>;
  /** After it closes; `finished` is true when the student pressed Selesai. */
  onClose: (finished: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [draft, setDraft] = useState<ProfileFields>(() => fieldsOf(profile));
  const [programLabel, setProgramLabel] = useState<string | null>(
    profile?.programLabel ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  // State starts from the saved profile when the dialog mounts: the gate and Akun mount it
  // fresh for each showing, so there is nothing to reset on reopen.

  const set = (patch: Partial<ProfileFields>) =>
    setDraft((d) => ({ ...d, ...patch }));

  const go = (next: number) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const changed = !sameFields(draft, fieldsOf(profile));

  const finish = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await save({ fields: draft, onboarding: "done" });
      onClose(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const skip = () => {
    onClose(false);
    // Opened again from Akun: leaving is a plain cancel, nothing is written.
    if (again) return;
    // First time: close at once and save the stamp behind it. If that fails the flow returns
    // next visit, the right fallback for something that must never block.
    save({
      ...(changed ? { fields: draft } : {}),
      onboarding: "skipped",
    }).catch(() => {});
  };

  const last = step === STEPS.length - 1;
  const current = STEPS[step];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !saving) skip();
      }}
    >
      <DialogContent
        size="wide"
        showCloseButton={false}
        className="overflow-hidden md:h-[min(640px,calc(100dvh-4rem))] md:flex-row"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="flex min-h-0 w-full flex-col max-md:flex-1 md:w-135 md:shrink-0">
          <div
            ref={bodyRef}
            className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pt-6 pb-6 md:px-8 md:pt-8"
          >
            <div className="flex items-center justify-between gap-4">
              <Image
                src="/brand/owl-logo-provisional.png"
                alt="OpenTA"
                width={30}
                height={30}
                className="size-7.5 rounded-lg shadow-[0_0_0_0.5px_var(--ota-logo-edge)]"
              />
              <StepBars
                total={STEPS.length}
                current={step + 1}
                className="w-28"
              />
            </div>

            <div
              key={step}
              className={cn(
                "flex flex-col gap-6 animate-in fade-in-0 duration-200 ease-snappy",
                dir === 1
                  ? "motion-safe:slide-in-from-right-2"
                  : "motion-safe:slide-in-from-left-2",
              )}
            >
              <div className="flex flex-col gap-1.5">
                <DialogTitle className="text-section text-balance">
                  {current.title}
                </DialogTitle>
                <DialogDescription className="text-body text-pretty text-ink-10">
                  {current.description}
                </DialogDescription>
              </div>

              {step === 0 && (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="onb-interests" optional>
                    Topik minat
                  </FieldLabel>
                  <InterestInput
                    id="onb-interests"
                    value={draft.interests}
                    onChange={(interests) => set({ interests })}
                  />
                </div>
              )}

              {step === 1 && (
                <div className="flex flex-col gap-4">
                  <Row label="Fakultas" htmlFor="onb-faculty">
                    <FacultySelect
                      id="onb-faculty"
                      value={draft.faculty}
                      onChange={(faculty) => set({ faculty })}
                    />
                  </Row>
                  <Row label="Program studi" htmlFor="onb-program">
                    <ProgramCombobox
                      id="onb-program"
                      value={draft.program}
                      label={programLabel}
                      onChange={(p) => {
                        set({ program: p.value });
                        setProgramLabel(p.label);
                      }}
                    />
                  </Row>
                  <Row label="Angkatan" htmlFor="onb-cohort">
                    <CohortSelect
                      id="onb-cohort"
                      value={draft.cohortYear}
                      onChange={(cohortYear) => set({ cohortYear })}
                    />
                  </Row>
                </div>
              )}

              {step === 2 && (
                <StagePicker
                  value={draft.stage}
                  onChange={(stage) => set({ stage })}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 border-t-[0.5px] border-line px-6 py-3 md:px-8 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              variant="ghost"
              onClick={skip}
              disabled={saving}
              className="-ml-2 pointer-coarse:h-11"
            >
              {again ? "Tutup" : "Lewati"}
            </Button>
            <p
              role="status"
              className="min-w-0 flex-1 truncate text-right text-meta text-danger-ink"
            >
              {failed ? "Belum tersimpan, coba lagi" : ""}
            </p>
            {step > 0 && (
              <Button
                variant="ghost"
                onClick={() => go(step - 1)}
                disabled={saving}
                className="pointer-coarse:h-11"
              >
                Kembali
              </Button>
            )}
            <Button
              onClick={last ? finish : () => go(step + 1)}
              disabled={saving}
              className="min-w-22 pointer-coarse:h-11"
            >
              {saving ? (
                <>
                  <Spinner /> Menyimpan…
                </>
              ) : last ? (
                "Selesai"
              ) : (
                "Lanjut"
              )}
            </Button>
          </div>
        </div>

        <aside
          aria-label="Pratinjau"
          className="hidden min-w-0 flex-1 flex-col gap-4 overflow-y-auto border-l-[0.5px] border-line bg-ground p-6 md:flex"
        >
          <Preview step={step} draft={draft} programLabel={programLabel} />
        </aside>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={htmlFor} optional>
        {label}
      </FieldLabel>
      {children}
    </div>
  );
}

/** The right column: what the answers change, drawn from the real data they select. */
function Preview({
  step,
  draft,
  programLabel,
}: {
  step: number;
  draft: ProfileFields;
  programLabel: string | null;
}) {
  const examples = starterExamples(draft);
  const personal = draft.interests.length > 0;

  if (step === 1) {
    return (
      <>
        <PreviewCaption>Program studimu di katalog</PreviewCaption>
        {draft.program ? (
          <ProgramInsight program={draft.program} />
        ) : (
          <p className="text-body text-ink-10">
            Pilih program studi untuk melihat berapa TA-nya di katalog dan
            sebarannya per tahun.
          </p>
        )}
      </>
    );
  }

  const context = [programLabel, stageLabel(draft.stage)].filter(Boolean);

  return (
    <>
      <PreviewCaption>
        {step === 0 ? "Di Beranda" : "Beranda nanti"}
      </PreviewCaption>
      <div className="flex flex-col gap-4 rounded-lg bg-panel p-4 shadow-card">
        {step === 2 && (
          <div className="flex flex-col gap-3">
            <p className="text-card-title font-medium text-balance text-ink-12">
              Mau cari referensi apa hari ini?
            </p>
            <div className="rounded-xl bg-raised px-3.5 py-3 text-body text-ink-10 shadow-raised">
              Tanya pakai bahasa sehari-hari…
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-meta font-medium text-ink-10">
            {personal ? "Contoh pertanyaan untuk topikmu" : "Contoh pertanyaan"}
          </p>
          {step === 2 && personal && context.length > 0 && (
            <p className="text-tag text-ink-10">{context.join(" · ")}</p>
          )}
          <StarterExamples examples={examples} compact />
        </div>
      </div>
      {!personal && (
        <p className="text-meta text-ink-10">
          Tambahkan topik dan contohnya berubah mengikuti topikmu.
        </p>
      )}
    </>
  );
}

function PreviewCaption({ children }: { children: ReactNode }) {
  return <p className="text-meta font-medium text-ink-10">{children}</p>;
}
