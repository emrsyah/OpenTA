# OpenTA: notes for coding agents

OpenTA helps Telkom University students research their thesis (TA): ask questions over the
alumni catalog, run literature reviews, find supervisors, keep collections.
Next.js 16 (app router) · React 19 · Tailwind v4 · Bun · Biome · Drizzle/Postgres · better-auth.

## Before you say "done"

```sh
bun run verify   # tsc + Biome on every file changed vs main: must exit 0
```

- `bun run lint` checks the whole repo and still has warnings from legacy pages. Files you touch must be clean.
- Look at UI work in the browser, in **both themes**. `/dev/ui` (dev only) shows every base component.

## Design: read `DESIGN.md` first

`DESIGN.md` is the source of truth (tokens, components, screens, never-ship list). The short version:

- **Build from `src/components/ui/*`.** Don't restyle a primitive in place; extend the component.
- **Icons:** import from `@/components/icons` only (Phosphor, bold by default). Missing icon? Add it there. No sparkles, magic-wand or robot icons, no "AI" labels.
- **Tokens only.** Use `bg-ground/panel/raised/well/control`, `text-ink-9…12`, `brand`/`brand-ink` (amber = accent only: active nav, links), `success|warning|danger-tint/ink`, `viz-*` for charts. Tailwind's default palette is switched off (`--color-*: initial`).
- **One weight:** Inter 400/500. Hierarchy = a size step + an ink step, never bold or colour.
- **Type scale:** `text-display/page/section/card-title/row/read/body/meta/tag`.
- **Buttons:** at most one `primary` (ink-12) per surface. Destructive is never the primary; solid `danger` appears only inside a confirm dialog.
- **Radius:** 6 for controls (`rounded-md`), 8 for surfaces (`rounded-lg`), 12 only for the composer and message bubbles.
- **Elevation:** `shadow-raised/card/menu/modal/panel/primary`. No gradients, glows or ornaments.
- **States:** focus = the `focus-ring` utility; fields = the `field` utility (wells).
- **Menus:** the chosen item is well + 500 with no tick.
- **Motion:** `ease-snappy`, 150–300ms, transform/opacity/colour only, never `transition-all`. Every animation needs a reduced-motion path.
- **Never fake data.** Empty and failed states use `EmptyState` (failed adds one secondary "Coba lagi").
- **Copy:** Bahasa Indonesia, sentence case, plain words. Use "…" (not "..."), no em dashes in UI text, no mono uppercase eyebrows, no invented IDs, no keyboard-letter chips.
- **Phones (<768px):** 44px targets, dialogs become bottom sheets, nothing that works only on hover.

## App structure

- Shell: `src/components/shell/*`. Each page renders its own `<TopBar>` (title or breadcrumb + actions).
  Pages not rebuilt yet use `LegacyTopBar`.
- Nav and IA: `src/lib/nav.ts`. A section is hidden until `ready: true`.
  Routes: `/` Beranda (+ `/[id]` chats), `/literatur-review`, `/jelajah`, `/dosen`, `/koleksi`, `/integrasi-mcp`.
  Old `/browse`, `/cari-dosen`, `/saved` redirect (`next.config.ts`).
- Plans and progress: `docs/plans/2026-12-06-implementation-todos.md`.

## Lint rules you will hit

Biome runs custom GritQL rules from `biome-plugins/*.grit`. Each one names the replacement in its message.

| Rule | Level |
| --- | --- |
| `no-bold-weight`, `no-serif-mono`, `no-transition-all`, `no-gradient`, `no-raw-colour`, `no-default-shadow` | error |
| `no-legacy-tokens` (old shadcn aliases such as `text-muted-foreground`, `bg-primary`) | warning: replace when you touch the file |
| `noRestrictedImports`: `lucide-react`, direct `@phosphor-icons/*`, `geist` | error |

Writing a new rule: regex groups must be non-capturing `(?:…)`, because GritQL binds capture groups as variables. Use one rule per file, since Biome reports one diagnostic per node per plugin.

## Working agreements

- Commit only when asked. Branch off `main`.
- Keep the user's personal data out of designs and fixtures. Use `emir@student.telkomuniversity.ac.id` as a placeholder.
- Check current library docs (Context7) before relying on an API you are unsure of.
