import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PUBLIC_SECTIONS, SITE } from "@/lib/site";

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Dark theme tokens (globals.css), so the preview looks like the app.
const C = {
  ground: "#09090b",
  raised: "#19191c",
  line: "#26262b",
  ink12: "#ededef",
  ink10: "#9494a0",
};

const logo = `data:image/png;base64,${await readFile(
  join(process.cwd(), "public/favicon/android-chrome-512x512.png"),
  "base64",
)}`;

const sections = PUBLIC_SECTIONS.filter((s) => s.path !== "/").map(
  (s) => s.title,
);
const headline = SITE.tagline;
const body =
  "Jawaban bersitasi dari katalog TA alumni, literatur review, dan dosen pembimbing yang cocok.";

/** Inter 500 subset to the text on the card; the image falls back to the default font. */
async function inter(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(
        `https://fonts.googleapis.com/css2?family=Inter:wght@500&text=${encodeURIComponent(text)}`,
      )
    ).text();
    const url = css.match(
      /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/,
    )?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image() {
  const font = await inter(
    [SITE.name, headline, body, ...sections, "openta"].join(""),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: C.ground,
        color: C.ink12,
        fontFamily: font ? "Inter" : undefined,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* biome-ignore lint/performance/noImgElement: ImageResponse renders plain img */}
        <img src={logo} width={72} height={72} alt="" />
        <span style={{ fontSize: 40, letterSpacing: -0.5 }}>{SITE.name}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <span
          style={{
            fontSize: 64,
            lineHeight: 1.1,
            letterSpacing: -1.5,
            maxWidth: 900,
          }}
        >
          {headline}
        </span>
        <span
          style={{
            fontSize: 28,
            lineHeight: 1.4,
            color: C.ink10,
            maxWidth: 900,
          }}
        >
          {body}
        </span>
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {sections.map((s) => (
          <span
            key={s}
            style={{
              display: "flex",
              padding: "10px 18px",
              borderRadius: 8,
              background: C.raised,
              border: `1px solid ${C.line}`,
              fontSize: 22,
              color: C.ink10,
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts: font ? [{ name: "Inter", data: font, weight: 500 }] : undefined,
    },
  );
}
