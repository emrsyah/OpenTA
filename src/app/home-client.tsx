"use client";

import { nanoid } from "nanoid";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Composer } from "@/components/beranda/composer";
import { StarterExamples } from "@/components/beranda/starter-examples";
import type { ChatFilters } from "@/components/chat";
import {
  ChartBarIcon,
  GraduationCapIcon,
  type IconComponent,
  MagnifyingGlassIcon,
  PencilSimpleLineIcon,
  QuotesIcon,
  TargetIcon,
} from "@/components/icons";
import { TopBar } from "@/components/shell/top-bar";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useProfile } from "@/hooks/use-profile";
import { authClient, signInGoogle } from "@/lib/auth/client";
import { stageLabel } from "@/lib/profile/options";
import { starterExamples } from "@/lib/profile/suggestions";
import {
  type AnswerDepth,
  type AnswerFormat,
  type AskOptions,
  DEFAULT_ASK,
} from "@/lib/research/answer-options";
import { cn } from "@/lib/utils";

type Task = {
  title: string;
  description: string;
  icon: IconComponent;
} & (
  | { href: string }
  | { format: AnswerFormat; depth: AnswerDepth; starter?: string }
);

/** DESIGN.md "Tugas awal": picking a task sets the Format (and Mode) of the composer. */
const TASKS: Task[] = [
  {
    title: "Cari literatur",
    description: "Jawaban bersitasi dari katalog TA",
    icon: MagnifyingGlassIcon,
    format: "otomatis",
    depth: "cepat",
  },
  {
    title: "Bandingkan metode",
    description: "Tabel hasil per metode",
    icon: ChartBarIcon,
    format: "tabel",
    depth: "mendalam",
    starter: "Bandingkan metode yang dipakai untuk ",
  },
  {
    title: "Cari dosen pembimbing",
    description: "Dosen yang cocok untuk topikmu",
    icon: GraduationCapIcon,
    href: "/dosen",
  },
  {
    title: "Temukan celah riset",
    description: "Topik yang masih jarang digarap",
    icon: TargetIcon,
    format: "otomatis",
    depth: "mendalam",
    starter: "Apa yang masih jarang diteliti tentang ",
  },
  {
    title: "Tinjauan pustaka",
    description: "Dikelompokkan per tema, bersitasi",
    icon: PencilSimpleLineIcon,
    format: "bab2",
    depth: "mendalam",
    starter: "Tinjauan pustaka tentang ",
  },
  {
    title: "Rapikan sitasi",
    description: "Daftar pustaka APA dan IEEE",
    icon: QuotesIcon,
    format: "sitasi",
    depth: "cepat",
    starter: "Daftar pustaka untuk topik ",
  },
];

export function HomePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, isPending } = authClient.useSession();
  const { profile } = useProfile();
  // From the student's own interests and stage; the general examples until there are any.
  const examples = starterExamples(profile);
  const personal = !!profile?.interests.length;
  const studyContext = [profile?.programLabel, stageLabel(profile?.stage)]
    .filter(Boolean)
    .join(" · ");
  // Phones dock the composer at the bottom, in thumb reach, like the thread's.
  const phone = useMediaQuery("(max-width: 767px)");
  const [text, setText] = useState("");
  const [options, setOptions] = useState<AskOptions>(DEFAULT_ASK);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const queued = useRef(false);

  useEffect(() => {
    if (searchParams.get("error") === "conversation_not_found") {
      toast.error("Percakapan tidak ditemukan", {
        description: "Mungkin sudah dihapus atau tautannya salah.",
        id: "conversation-not-found",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [searchParams]);

  const focusInput = (value?: string) => {
    if (value !== undefined) setText(value);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const submit = () => {
    const q = text.trim();
    if (!q) return;
    if (isPending) {
      // Sent by the effect below once the session check settles; it used to be dropped.
      queued.current = true;
      toast.loading("Memeriksa akun…", { id: "auth-check" });
      return;
    }
    queued.current = false;
    toast.dismiss("auth-check");
    if (!session?.user) {
      toast.error("Masuk dulu untuk bertanya", {
        id: "auth-required",
        action: {
          label: "Masuk",
          onClick: () => {
            toast.dismiss("auth-required");
            signInGoogle();
          },
        },
      });
      return;
    }
    setSending(true);
    const filters: ChatFilters = {
      scope: options.filters,
      depth: options.depth,
      format: options.format,
    };
    const params = new URLSearchParams({
      q,
      mode: "ai",
      filters: JSON.stringify(filters),
    });
    router.push(`/${nanoid()}?${params.toString()}`);
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    if (!isPending && queued.current) submitRef.current();
  }, [isPending]);

  return (
    <>
      <TopBar />
      <div className="flex flex-1 flex-col px-5 pt-6 md:px-8 md:pt-16 md:pb-8">
        <div className="mx-auto flex w-full max-w-190 flex-1 flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-page text-ink-12 md:text-display">
              Mau cari referensi apa hari ini?
            </h1>
            <p className="text-row text-ink-10">
              Tanya pakai bahasa sehari-hari. Setiap klaim di jawaban bisa
              dibuka sampai kutipan abstraknya.
            </p>
          </div>

          {/* Phone: last, pinned to the bottom of the screen; wider screens: under the title. */}
          <div className="max-md:sticky max-md:bottom-0 max-md:z-10 max-md:order-last max-md:-mx-5 max-md:mt-auto max-md:bg-panel max-md:px-5 max-md:pt-2 max-md:pb-3">
            <Composer
              ref={inputRef}
              text={text}
              onTextChange={setText}
              options={options}
              onOptionsChange={setOptions}
              onSubmit={submit}
              busy={sending}
              variant={phone ? "dock" : "page"}
              placeholder={phone ? "Tanya soal topik TA kamu…" : undefined}
            />
          </div>

          <Section title="Atau mulai dari tugas" className="md:pt-3">
            {/* Phone: one swipeable row, so the examples stay on the first screen. */}
            <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
              {TASKS.map((task) =>
                "href" in task ? (
                  <TaskCard key={task.title} task={task} href={task.href} />
                ) : (
                  <TaskCard
                    key={task.title}
                    task={task}
                    onClick={() => {
                      setOptions((o) => ({
                        ...o,
                        format: task.format,
                        depth: task.depth,
                      }));
                      focusInput(
                        text.trim() ? undefined : (task.starter ?? ""),
                      );
                    }}
                  />
                ),
              )}
            </div>
          </Section>

          <Section
            title={
              personal ? "Contoh pertanyaan untuk topikmu" : "Contoh pertanyaan"
            }
            aside={
              personal ? (
                <span className="flex min-w-0 items-center gap-1.5 text-tag text-ink-10">
                  {studyContext && (
                    <span className="truncate">{studyContext}</span>
                  )}
                  {studyContext && <span aria-hidden>·</span>}
                  <Link
                    href="/akun#studi"
                    className="focus-ring relative shrink-0 rounded-sm text-brand-ink underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 pointer-fine:hover:underline"
                  >
                    Ubah
                  </Link>
                </span>
              ) : null
            }
            className="gap-1 pb-4 md:pt-2 md:pb-0"
          >
            <StarterExamples
              examples={examples}
              onPick={(ex) => {
                setOptions((o) => ({ ...o, depth: ex.depth }));
                focusInput(ex.text);
              }}
            />
          </Section>
        </div>
      </div>
    </>
  );
}

function Section({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  /** Quiet meta on the right of the heading. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      {aside ? (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="shrink-0 text-meta font-medium text-ink-10">
            {title}
          </h2>
          {aside}
        </div>
      ) : (
        <h2 className="text-meta font-medium text-ink-10">{title}</h2>
      )}
      {children}
    </section>
  );
}

function TaskCard({
  task,
  href,
  onClick,
}: {
  task: Task;
  href?: string;
  onClick?: () => void;
}) {
  const Icon = task.icon;
  const body = (
    <>
      <span className="grid size-8 place-content-center rounded-lg bg-well">
        <Icon className="size-[17px] text-ink-11" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-row font-medium text-ink-12">{task.title}</span>
        <span className="line-clamp-2 text-meta text-ink-10 sm:truncate">
          {task.description}
        </span>
      </span>
    </>
  );
  const className =
    "focus-ring flex w-40 shrink-0 snap-start flex-col items-start gap-2.5 rounded-lg bg-raised p-3.5 text-left shadow-card transition-[background-color,scale] duration-150 ease-snappy pointer-fine:hover:bg-control-hover motion-safe:active:scale-[0.99] sm:w-auto";
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}
