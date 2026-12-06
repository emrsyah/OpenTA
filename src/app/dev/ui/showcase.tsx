"use client";

import { useTheme } from "next-themes";
import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowsClockwiseIcon,
  AtIcon,
  BookmarkSimpleIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  ExportIcon,
  FolderSimpleIcon,
  FunnelIcon,
  KeyIcon,
  ListIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  TableIcon,
  TrashIcon,
} from "@/components/icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ContextChip, FilterChip, TagChip } from "@/components/ui/chip";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
} from "@/components/ui/field";
import { Figure } from "@/components/ui/figure";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Pagination } from "@/components/ui/pagination";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress, StageSegments } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StepBars } from "@/components/ui/step-bars";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-meta font-medium text-ink-11">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </section>
  );
}

export function UiShowcase() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mode, setMode] = useState("cepat");
  const [segment, setSegment] = useState("semua");
  const [view, setView] = useState("tabel");
  const [sources, setSources] = useState({
    katalog: true,
    koleksi: true,
    pdf: false,
  });
  const [page, setPage] = useState(2);
  const [commandOpen, setCommandOpen] = useState(false);

  return (
    <div className="min-h-full bg-panel">
      <div className="mx-auto flex max-w-300 flex-col gap-10 p-8">
        <header className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-page font-medium">Direktori komponen</h1>
            <p className="text-body text-ink-10">
              Cek visual terhadap board pen 05a–05e, di kedua tema.
            </p>
          </div>
          <Segmented
            value={resolvedTheme ?? "light"}
            onValueChange={setTheme}
            aria-label="Tema"
          >
            <SegmentedItem value="light">Terang</SegmentedItem>
            <SegmentedItem value="dark">Gelap</SegmentedItem>
          </Segmented>
        </header>

        <Section title="Tombol · varian">
          <Button>
            <PlusIcon />
            Buat proyek
          </Button>
          <Button variant="secondary">
            <ExportIcon />
            Ekspor
          </Button>
          <Button variant="ghost">Batal</Button>
          <Button variant="destructive">
            <TrashIcon />
            Hapus proyek
          </Button>
          <Button variant="secondary" size="icon" aria-label="Lainnya">
            <DotsThreeIcon />
          </Button>
          <Button variant="link">Ubah kriteria</Button>
        </Section>

        <Section title="Tombol · ukuran 36 / 32 / 28 / 24">
          {(["default", "sm", "xs", "2xs"] as const).map((size) => (
            <Button key={size} variant="secondary" size={size}>
              <FunnelIcon />
              Saring
            </Button>
          ))}
          {(["icon", "icon-sm", "icon-xs", "icon-2xs"] as const).map((size) => (
            <Button
              key={size}
              variant="secondary"
              size={size}
              aria-label="Simpan"
            >
              <BookmarkSimpleIcon />
            </Button>
          ))}
        </Section>

        <Section title="Tombol · state">
          <Button disabled>Simpan</Button>
          <Button>
            <Spinner />
            Menyimpan…
          </Button>
          <Button variant="secondary" disabled>
            <FunnelIcon />
            Saring
          </Button>
          <Button variant="secondary">
            <Spinner />
            Memuat…
          </Button>
        </Section>

        <Section title="Kolom">
          <div className="grid w-full grid-cols-2 gap-4 md:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="f1">Default</FieldLabel>
              <Input id="f1" placeholder="Nama proyek" />
            </Field>
            <Field>
              <FieldLabel htmlFor="f2">Error</FieldLabel>
              <Input
                id="f2"
                aria-invalid
                placeholder="Contoh: memakai IndoBERT"
              />
              <FieldError>Tulis minimal satu kriteria wajib.</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="f3" optional>
                Catatan untuk pembimbing
              </FieldLabel>
              <Input id="f3" placeholder="Tambahkan catatan" />
              <FieldHint>
                Hanya terlihat olehmu dan pembimbing yang kamu undang
              </FieldHint>
            </Field>
            <Field>
              <FieldLabel htmlFor="f4">Disabled</FieldLabel>
              <Input id="f4" disabled defaultValue="S1 Informatika" />
            </Field>
            <InputGroup>
              <InputGroupAddon>
                <MagnifyingGlassIcon />
              </InputGroupAddon>
              <InputGroupInput placeholder="Cari paper, dosen, atau topik" />
              <InputGroupAddon align="inline-end">
                <InputGroupText>di Katalog TA</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <InputGroup>
              <InputGroupAddon>
                <KeyIcon />
              </InputGroupAddon>
              <InputGroupInput readOnly value="ota_live_•••••••••••• 9f2c" />
              <InputGroupAddon align="inline-end">
                <InputGroupButton>
                  <CopyIcon />
                  Salin
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <Textarea
              className="col-span-full"
              placeholder="Fokus pada model transformer untuk teks berbahasa Indonesia…"
            />
          </div>
        </Section>

        <Section title="Select, menu, command">
          <Select defaultValue="proposal">
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="topik">Mencari topik</SelectItem>
              <SelectItem value="proposal">Menyusun proposal</SelectItem>
              <SelectItem value="bab2">Sedang mengerjakan BAB 2</SelectItem>
              <SelectItem value="bab45">Menulis BAB 4–5</SelectItem>
              <SelectItem value="revisi">Revisi setelah sidang</SelectItem>
            </SelectContent>
          </Select>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label="Aksi proyek"
              >
                <DotsThreeIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>
                <PencilSimpleIcon />
                Ubah nama
              </DropdownMenuItem>
              <DropdownMenuItem>
                <CopyIcon />
                Duplikat proyek
              </DropdownMenuItem>
              <DropdownMenuItem>
                <DownloadSimpleIcon />
                Ekspor CSV
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <TrashIcon />
                Hapus proyek
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                Mode: {mode === "cepat" ? "Cepat" : "Mendalam"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Mode</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={mode} onValueChange={setMode}>
                <DropdownMenuRadioItem value="cepat">
                  Cepat
                  <DropdownMenuShortcut>±10 dtk</DropdownMenuShortcut>
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="mendalam">
                  Mendalam
                  <DropdownMenuShortcut>±1 mnt</DropdownMenuShortcut>
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Sumber</DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={sources.katalog}
                onCheckedChange={(v) =>
                  setSources((s) => ({ ...s, katalog: !!v }))
                }
                onSelect={(e) => e.preventDefault()}
              >
                Katalog TA Tel-U
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={sources.koleksi}
                onCheckedChange={(v) =>
                  setSources((s) => ({ ...s, koleksi: !!v }))
                }
                onSelect={(e) => e.preventDefault()}
              >
                Koleksi saya
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={sources.pdf}
                onCheckedChange={(v) => setSources((s) => ({ ...s, pdf: !!v }))}
                onSelect={(e) => e.preventDefault()}
              >
                PDF yang diunggah
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandOpen(true)}
          >
            <MagnifyingGlassIcon />
            Cari cepat
          </Button>
          <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
            <CommandInput
              placeholder="Cari paper, dosen, atau perintah"
              trailing={
                <span className="text-meta font-medium text-ink-11">Esc</span>
              }
            />
            <CommandList>
              <CommandEmpty>Tidak ada yang cocok.</CommandEmpty>
              <CommandGroup heading="Perintah">
                <CommandItem>
                  <PlusIcon />
                  Proyek baru
                  <CommandShortcut>Ctrl N</CommandShortcut>
                </CommandItem>
                <CommandItem>
                  <FolderSimpleIcon />
                  Buka koleksi
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </CommandDialog>
        </Section>

        <Section title="Chip dan badge">
          <FilterChip selected count={28}>
            Skripsi
          </FilterChip>
          <FilterChip count={2}>Disertasi</FilterChip>
          <FilterChip caret>Tahun: 2019–2024</FilterChip>
          <ContextChip icon={<FolderSimpleIcon />} onRemove={() => {}}>
            Koleksi: Skripsi NLP · 12
          </ContextChip>
          <ContextChip icon={<AtIcon />} onRemove={() => {}}>
            Pratama 2023
          </ContextChip>
          <TagChip onRemove={() => {}}>IndoBERT</TagChip>
          <Badge variant="success">Sangat cocok</Badge>
          <Badge variant="warning">Sebagian</Badge>
          <Badge variant="neutral">Kurang cocok</Badge>
          <Badge variant="danger">Kunci kedaluwarsa</Badge>
          <Badge>Skripsi</Badge>
        </Section>

        <Section title="Pilihan dan toggle">
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-2.5 text-body">
              <Checkbox checked="indeterminate" /> Semua sumber
            </label>
            <label className="flex items-center gap-2.5 text-body">
              <Checkbox defaultChecked /> Katalog TA Tel-U
            </label>
            <label className="flex items-center gap-2.5 text-body">
              <Checkbox /> PDF yang diunggah
            </label>
          </div>
          <RadioGroup defaultValue="apa">
            {["APA 7", "IEEE", "BibTeX"].map((v) => (
              <label key={v} className="flex items-center gap-2.5 text-body">
                <RadioGroupItem value={v.toLowerCase().split(" ")[0]} /> {v}
              </label>
            ))}
          </RadioGroup>
          <Card className="w-90 gap-0 px-4 py-0">
            {[
              [
                "Kabari kalau ada TA baru",
                "Topik di proyek aktif",
                true,
                false,
              ],
              [
                "Hanya yang punya file PDF",
                "Saring hasil katalog",
                false,
                false,
              ],
              [
                "Izinkan tool tulis lewat MCP",
                "Diatur oleh admin kampus",
                false,
                true,
              ],
            ].map(([title, desc, on, disabled]) => (
              <div
                key={String(title)}
                className="flex h-14 items-center gap-3 border-b-[0.5px] border-line last:border-0"
              >
                <div className="flex flex-1 flex-col gap-0.5">
                  <span className="text-body">{title}</span>
                  <span className="text-tag text-ink-10">{desc}</span>
                </div>
                <Switch
                  defaultChecked={Boolean(on)}
                  disabled={Boolean(disabled)}
                />
              </div>
            ))}
          </Card>
          <div className="flex flex-col gap-3">
            <Segmented value={segment} onValueChange={setSegment}>
              <SegmentedItem value="semua" count={42}>
                Semua
              </SegmentedItem>
              <SegmentedItem value="skripsi" count={28}>
                Skripsi
              </SegmentedItem>
              <SegmentedItem value="tesis" count={9}>
                Tesis
              </SegmentedItem>
            </Segmented>
            <Segmented value={view} onValueChange={setView}>
              <SegmentedItem value="kartu" aria-label="Kartu">
                <ListIcon />
              </SegmentedItem>
              <SegmentedItem value="tabel" aria-label="Tabel">
                <TableIcon />
              </SegmentedItem>
            </Segmented>
            <StepBars total={3} current={2} />
          </div>
        </Section>

        <Section title="Tab">
          <Tabs defaultValue="saring" className="w-full">
            <TabsList>
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="saring" count={14}>
                Saring
              </TabsTrigger>
              <TabsTrigger value="matriks">Matriks</TabsTrigger>
              <TabsTrigger value="sintesis">Sintesis</TabsTrigger>
              <TabsTrigger value="tulis">Tulis</TabsTrigger>
            </TabsList>
          </Tabs>
        </Section>

        <Section title="Overlay">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="icon-sm"
                aria-label="Simpan ke koleksi"
              >
                <BookmarkSimpleIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Simpan ke koleksi</TooltipContent>
          </Tooltip>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                Pratama 2023
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <div className="flex items-baseline justify-between">
                <span className="text-body font-medium">
                  F1 0,94 pada data uji
                </span>
                <span className="text-tag text-ink-10">dari abstrak</span>
              </div>
              <p className="border-l-2 border-edge pl-2.5 text-meta text-ink-11">
                "…model IndoBERT-base mencapai F1 0,94 pada 8.420 artikel
                berita…"
              </p>
              <div className="flex items-baseline justify-between">
                <span className="text-tag text-ink-9">
                  Rizky Aditya Pratama · 2023
                </span>
                <Button variant="link" className="text-meta">
                  Buka PDF
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm">
                Modal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Simpan 3 paper ke koleksi</DialogTitle>
                <DialogDescription>
                  Paper bisa ada di lebih dari satu koleksi.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <InputGroup>
                  <InputGroupAddon>
                    <MagnifyingGlassIcon />
                  </InputGroupAddon>
                  <InputGroupInput placeholder="Cari atau buat koleksi" />
                </InputGroup>
              </DialogBody>
              <DialogFooter>
                <Button variant="ghost">Batal</Button>
                <div className="flex items-center gap-3">
                  <span className="text-meta text-ink-10">
                    2 koleksi dipilih
                  </span>
                  <Button>Simpan</Button>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <TrashIcon />
                Hapus proyek
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Hapus proyek “Deteksi hoaks berbahasa Indonesia”?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  42 paper yang sudah disaring, isi matriks, dan draf sintesis
                  ikut terhapus. Paper di Koleksi tetap aman.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction>Hapus proyek</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="secondary" size="sm">
                Sheet samping
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <div className="flex gap-1.5">
                  <Badge>Skripsi</Badge>
                </div>
              </SheetHeader>
              <SheetBody>
                <SheetTitle className="text-lg">
                  Deteksi Berita Hoaks Berbahasa Indonesia Menggunakan
                  Fine-Tuning IndoBERT
                </SheetTitle>
                <p className="text-meta text-ink-10">
                  Rizky Aditya Pratama · 2023 · S1 Informatika
                </p>
              </SheetBody>
              <SheetFooter>
                <Button variant="secondary">
                  <BookmarkSimpleIcon />
                  Simpan
                </Button>
                <Button>Baca online</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              toast.success("3 paper disimpan ke Skripsi NLP", {
                action: { label: "Lihat", onClick: () => {} },
              })
            }
          >
            Toast sukses
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              toast("Kriteria dihapus", {
                action: { label: "Urungkan", onClick: () => {} },
              })
            }
          >
            Toast netral
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast.error("Ekspor gagal, coba lagi")}
          >
            Toast gagal
          </Button>
        </Section>

        <Section title="Umpan balik">
          <div className="flex w-full flex-col gap-3">
            <Alert>
              <AlertTitle>Hasil dari abstrak saja</AlertTitle>
              <AlertDescription>
                Angka kunci dan kecocokan dibaca dari abstrak. Buka PDF untuk
                memastikan sebelum dikutip di BAB 2.
              </AlertDescription>
            </Alert>
            <Alert
              variant="warning"
              action={
                <Button variant="secondary" size="xs">
                  Tampilkan
                </Button>
              }
            >
              <AlertTitle>14 sel matriks perlu dicek</AlertTitle>
              <AlertDescription>
                Isi otomatis yakin di bawah 70%. Cek sebelum menyusun sintesis.
              </AlertDescription>
            </Alert>
            <Alert
              variant="danger"
              action={
                <Button variant="secondary" size="xs">
                  Buat kunci baru
                </Button>
              }
            >
              <AlertTitle>Kunci MCP untuk Cursor kedaluwarsa</AlertTitle>
              <AlertDescription>
                Buat kunci baru lalu tempel di pengaturan Cursor.
              </AlertDescription>
            </Alert>
          </div>
          <div className="flex w-90 flex-col gap-4">
            <Progress
              value={31}
              max={42}
              label="Membaca abstrak dan mengecek kriteria"
            />
            <div className="flex items-center gap-2 text-meta text-ink-10">
              <Spinner className="text-ink-9" /> Mengisi…
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-meta text-ink-11">Sedang di Sintesis</span>
              <StageSegments
                stages={["Saring", "Matriks", "Sintesis", "Tulis"]}
                current={2}
              />
            </div>
          </div>
          <Card className="w-90 gap-2 p-4">
            <Skeleton className="h-4 w-13" />
            <Skeleton className="h-3 w-75" />
            <Skeleton className="h-2.5 w-40" />
          </Card>
          <EmptyState
            className="w-90"
            icon={<MagnifyingGlassIcon />}
            title="Belum ada paper yang cocok"
            description="Coba longgarkan satu kriteria atau ubah rentang tahun."
          />
          <EmptyState
            className="w-90"
            icon={<ArrowsClockwiseIcon />}
            title="Daftar dosen tidak termuat"
            description="Koneksi terputus. Isian filtermu tetap tersimpan."
            action={
              <Button variant="secondary" size="xs">
                <ArrowsClockwiseIcon />
                Coba lagi
              </Button>
            }
          />
        </Section>

        <Section title="Navigasi, avatar, angka">
          <div className="flex w-full flex-col gap-4">
            <Breadcrumb
              items={[
                { label: "Literatur review", href: "#" },
                { label: "Deteksi hoaks berbahasa Indonesia" },
              ]}
            />
            <Pagination
              page={page}
              pageSize={20}
              total={128}
              onPageChange={setPage}
            />
          </div>
          <Card className="w-full flex-row flex-wrap items-center gap-8">
            <Avatar size="sm">
              <AvatarFallback>HW</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>RA</AvatarFallback>
            </Avatar>
            <Avatar size="lg">
              <AvatarFallback>EM</AvatarFallback>
            </Avatar>
            <AvatarGroup>
              {["HW", "SN", "DP"].map((i) => (
                <Avatar key={i} size="sm">
                  <AvatarFallback>{i}</AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
            <Figure value="252" label="TA deteksi hoaks" />
            <Figure value="0,94" label="F1 tertinggi" />
            <Figure value="2019–2024" label="rentang tahun" />
          </Card>
          <Card className="w-90">
            <CardHeader>
              <CardTitle>Kartu</CardTitle>
              <CardDescription>
                Raised + ring + drop, radius 8, padding 20.
              </CardDescription>
            </CardHeader>
          </Card>
        </Section>
      </div>
    </div>
  );
}
