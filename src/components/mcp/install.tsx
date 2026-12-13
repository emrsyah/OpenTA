"use client";

import { CheckIcon, PlugsConnectedIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyButton } from "./copy-button";

/** Placeholder, never a real key: keys are shown once, in the create dialog. */
export const KEY_PLACEHOLDER = "KUNCI_KAMU";

function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="relative rounded-md bg-well">
      <pre className="overflow-x-auto py-3 pr-12 pl-3 text-meta leading-5 text-ink-12">
        <code>{code}</code>
      </pre>
      <CopyButton
        value={code}
        label={`Salin ${label}`}
        className="absolute top-1.5 right-1.5"
      />
    </div>
  );
}

function Step({ children }: { children: React.ReactNode }) {
  return <p className="text-body text-pretty text-ink-11">{children}</p>;
}

/**
 * Real snippets with the real address. Claude Desktop reads stdio servers from its config
 * file, so it goes through `mcp-remote`; the header is passed via env without spaces in
 * `args` (Windows clients mangle spaces there, per the mcp-remote README).
 */
export function InstallCard({ serverUrl }: { serverUrl: string }) {
  const claudeCode = `claude mcp add --transport http openta ${serverUrl} \\\n  --header "Authorization: Bearer ${KEY_PLACEHOLDER}"`;
  const claudeDesktop = JSON.stringify(
    {
      mcpServers: {
        openta: {
          command: "npx",
          args: [
            "-y",
            "mcp-remote",
            serverUrl,
            "--header",
            // biome-ignore lint/suspicious/noTemplateCurlyInString: mcp-remote expands ${VAR} from env itself
            "Authorization:${OPENTA_AUTH}",
          ],
          env: { OPENTA_AUTH: `Bearer ${KEY_PLACEHOLDER}` },
        },
      },
    },
    null,
    2,
  );
  const cursor = JSON.stringify(
    {
      mcpServers: {
        openta: {
          url: serverUrl,
          headers: { Authorization: `Bearer ${KEY_PLACEHOLDER}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cara pasang</CardTitle>
        <CardDescription>
          Ganti <code className="text-ink-11">{KEY_PLACEHOLDER}</code> dengan
          kunci aplikasinya.
        </CardDescription>
      </CardHeader>
      <Tabs defaultValue="claude-code">
        <div className="-mx-5 overflow-x-auto px-5">
          <TabsList className="min-w-max">
            <TabsTrigger value="claude-code">Claude Code</TabsTrigger>
            <TabsTrigger value="claude-desktop">Claude Desktop</TabsTrigger>
            <TabsTrigger value="cursor">Cursor</TabsTrigger>
            <TabsTrigger value="lainnya">Lainnya</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="claude-code" className="flex flex-col gap-3 pt-4">
          <Step>
            Jalankan di terminal, lalu cek dengan /mcp di Claude Code.
          </Step>
          <CodeBlock code={claudeCode} label="perintah" />
        </TabsContent>
        <TabsContent
          value="claude-desktop"
          className="flex flex-col gap-3 pt-4"
        >
          <Step>
            Buka Settings, Developer, Edit Config, lalu tambahkan ini ke{" "}
            <code className="text-ink-12">claude_desktop_config.json</code>.
            Butuh Node.js. Mulai ulang Claude Desktop setelah menyimpan.
          </Step>
          <CodeBlock code={claudeDesktop} label="konfigurasi" />
        </TabsContent>
        <TabsContent value="cursor" className="flex flex-col gap-3 pt-4">
          <Step>
            Tambahkan ke <code className="text-ink-12">~/.cursor/mcp.json</code>{" "}
            (semua proyek) atau{" "}
            <code className="text-ink-12">.cursor/mcp.json</code> di proyekmu.
          </Step>
          <CodeBlock code={cursor} label="konfigurasi" />
        </TabsContent>
        <TabsContent value="lainnya" className="flex flex-col gap-3 pt-4">
          <Step>
            Aplikasi lain bisa terhubung kalau mendukung transport Streamable
            HTTP dan header khusus.
          </Step>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-meta">
            <dt className="text-ink-10">Alamat</dt>
            <dd className="min-w-0 break-all">
              <code className="text-ink-12">{serverUrl}</code>
            </dd>
            <dt className="text-ink-10">Transport</dt>
            <dd className="text-ink-12">Streamable HTTP</dd>
            <dt className="text-ink-10">Header</dt>
            <dd className="min-w-0 break-all">
              <code className="text-ink-12">
                Authorization: Bearer {KEY_PLACEHOLDER}
              </code>
            </dd>
          </dl>
        </TabsContent>
      </Tabs>
    </Card>
  );
}

const RESULT_PARTS = [
  "Judul, penulis, tahun, prodi, dan pembimbing",
  "Metode dan angka kunci yang dikutip dari abstrak",
  "Tautan ke Open Library Tel-U",
];

/** A static illustration of how a conversation goes; not the user's data. */
export function ExampleCard() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Contoh percakapan</CardTitle>
          <Badge>Ilustrasi</Badge>
        </div>
        <CardDescription>
          Jawaban sebenarnya tergantung aplikasimu dan isi katalog saat itu.
        </CardDescription>
      </CardHeader>
      <div className="flex flex-col gap-3">
        <p className="ml-auto max-w-110 rounded-xl bg-well px-3.5 py-2.5 text-row font-normal text-ink-12">
          Carikan skripsi Tel-U tentang deteksi hoaks, lalu bandingkan
          akurasinya.
        </p>
        <p className="flex items-center gap-1.5 text-meta text-ink-10">
          <PlugsConnectedIcon className="size-3.5" />
          Memakai OpenTA · <code className="text-ink-11">search_theses</code>
        </p>
        <div className="flex flex-col gap-2 rounded-lg bg-raised p-3 shadow-raised">
          <p className="text-meta font-medium text-ink-12">Tiap hasil berisi</p>
          <ul className="flex flex-col gap-1.5">
            {RESULT_PARTS.map((t) => (
              <li
                key={t}
                className="flex items-start gap-1.5 text-tag text-ink-11"
              >
                <CheckIcon className="mt-0.5 size-3 shrink-0 text-success-ink" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-body text-pretty text-ink-11">
          Ada beberapa skripsi yang memakai CNN, BERT, dan SVM. Akurasinya
          dilaporkan di abstrak masing-masing dengan data yang berbeda, jadi
          angkanya tidak bisa dibandingkan langsung. Kalau mau, aku bisa membuka
          detail tiap skripsi dan merangkum datasetnya.
        </p>
      </div>
    </Card>
  );
}
