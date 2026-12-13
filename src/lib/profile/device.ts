/**
 * A readable name for a signed-in session from its user agent ("Chrome di Windows").
 * Enough to tell devices apart in Akun; not a full parser.
 */
export interface Device {
  label: string;
  mobile: boolean;
}

const BROWSERS: Array<[RegExp, string]> = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: Array<[RegExp, string]> = [
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

export function deviceOf(userAgent: string | null | undefined): Device {
  const ua = userAgent ?? "";
  const browser = BROWSERS.find(([re]) => re.test(ua))?.[1];
  const system = SYSTEMS.find(([re]) => re.test(ua))?.[1];
  const mobile = /Mobile|Android|iPhone|iPad|iPod/.test(ua);
  const label =
    browser && system
      ? `${browser} di ${system}`
      : (browser ?? system ?? "Perangkat tidak dikenal");
  return { label, mobile };
}
