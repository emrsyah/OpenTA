/**
 * OpenUI's react-lang mounts its Inspect widget in development, loaded from a CDN. Opt in
 * with NEXT_PUBLIC_OPENUI_DEVTOOLS=1; otherwise mark it as mounted before react-lang loads
 * (it reads this flag; imported first in library.tsx).
 */
if (process.env.NEXT_PUBLIC_OPENUI_DEVTOOLS !== "1") {
  (globalThis as Record<symbol, unknown>)[
    Symbol.for("openui.devtools.autoMount")
  ] = true;
}

export {};
