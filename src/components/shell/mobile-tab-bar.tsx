"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isNavActive, isTabRoot, primaryNav } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Phone navigation (<768px): the primary sections as a bottom tab bar, in thumb reach.
 * The drawer behind the top bar's menu keeps recent chats, MCP and the account. Hidden
 * while the student types, so the keyboard and the composer get the whole screen.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const typing = useTyping();
  if (!isTabRoot(pathname) || typing) return null;
  const items = primaryNav.filter((i) => i.ready);
  return (
    <nav
      aria-label="Navigasi bagian"
      className="shrink-0 border-t-[0.5px] border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex h-16 items-stretch px-2">
        {items.map((item) => {
          const active = isNavActive(item, pathname);
          return (
            <li key={item.href} className="flex min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="focus-ring group/tab flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg"
              >
                <span
                  className={cn(
                    "grid h-7 w-14 place-content-center rounded-full transition-[background-color,scale] duration-150 ease-snappy motion-safe:group-active/tab:scale-95",
                    active && "bg-nav-active",
                  )}
                >
                  <item.icon
                    weight={active ? "fill" : "bold"}
                    className={cn(
                      "size-5",
                      active ? "text-brand" : "text-ink-10",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "max-w-full truncate text-tag",
                    active ? "font-medium text-brand-ink" : "text-ink-10",
                  )}
                >
                  {item.short ?? item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** True while a text field has focus (the on-screen keyboard is up on a phone). */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const editable = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.isContentEditable ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement &&
          !["checkbox", "radio", "button", "submit", "range"].includes(
            el.type,
          )));
    const update = () => setTyping(editable(document.activeElement));
    // Focus moves after focusout: read where it landed on the next frame.
    const later = () => requestAnimationFrame(update);
    window.addEventListener("focusin", update);
    window.addEventListener("focusout", later);
    return () => {
      window.removeEventListener("focusin", update);
      window.removeEventListener("focusout", later);
    };
  }, []);
  return typing;
}
