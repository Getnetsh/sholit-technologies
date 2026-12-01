import type { ReactNode } from "react";

const glyphs: Record<string, ReactNode> = {
  code: <><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16" /></>,
  chip: <><rect x="5" y="5" width="14" height="14" rx="2" /><rect x="9" y="9" width="6" height="6" rx=".5" /><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3" /></>,
  cloud: <path d="M7 18a5 5 0 0 1-.7-10A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5H7Z" />,
  shield: <><path d="M12 22s8-3 8-11V5l-8-3-8 3v6c0 8 8 11 8 11Z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>,
  data: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
  layers: <><path d="m12 2 10 6-10 6L2 8l10-6Zm-10 10 10 6 10-6M2 16l10 6 10-6" /></>,
  support: <><path d="M4 14v-3a8 8 0 1 1 16 0v3m0 4c0 3-3 4-7 4" /><rect x="2" y="11" width="5" height="7" rx="2" /><rect x="17" y="11" width="5" height="7" rx="2" /></>,
  pen: <><path d="m14 5 5 5M3 21l4-1 13-13a2.1 2.1 0 0 0-3-3L4 17l-1 4Z" /><path d="m4 17 3 3" /></>,
  vision: <><circle cx="11" cy="13" r="9" /><circle cx="11" cy="13" r="5" /><path d="m11 13 9-9m-2 0 2 0V2m0 2h2" /></>,
  rocket: <><path d="M8 16 4 12l4-2c2-5 7-8 13-8 0 6-3 11-8 13l-2 4-3-3Z" /><circle cx="15" cy="8" r="2" /><path d="M7 17c-2 0-4 1-5 5 4-1 5-3 5-5Z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
  moon: <path d="M20.9 13.2A8.7 8.7 0 0 1 10.8 3.1 9 9 0 1 0 20.9 13.2Z" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  team: <><circle cx="12" cy="7" r="3" /><path d="M6 21v-3a6 6 0 0 1 12 0v3H6ZM4 5a3 3 0 0 0 0 6m16-6a3 3 0 0 1 0 6M4 14a3 3 0 0 0-2 3v2m18-5a3 3 0 0 1 2 3v2" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  bulb: <><path d="M9 18v-2a6 6 0 1 1 6 0v2H9Zm1 3h4m-2-3v-5m-2-1 2 1 2-1" /></>,
  lock: <><path d="M12 22s8-3 8-11V5l-8-3-8 3v6c0 8 8 11 8 11Z" /><rect x="9" y="11" width="6" height="5" rx="1" /><path d="M10 11V9a2 2 0 1 1 4 0v2" /></>,
  growth: <><path d="M3 21h19M5 18v-4m5 4v-6m5 6v-8m5 8V7M4 10l5-5 4 2 7-5m-4 0h4v4" /></>,
  home: <><path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10" /></>,
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  message: <><path d="M20 16H9l-5 4V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2Z" /><path d="M8 9h8m-8 3h5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  pin: <><path d="M19 10c0 5.5-7 11-7 11S5 15.5 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.4" /></>,
  phone: <path d="m7 3 3 5-2 2c1.5 3 3 4.5 6 6l2-2 5 3v2a2 2 0 0 1-2 2C11 21 3 13 3 5a2 2 0 0 1 2-2h2Z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" /></>,
  send: <><path d="m3 11 18-8-5 18-4-7-9-3Zm9 3 9-11" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>,
  screen: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-14 4h2m2 0h2m2 0h2m-10 3h2m2 0h2" /></>,
  bus: <><rect x="4" y="3" width="16" height="16" rx="3" /><path d="M4 12h16M7 19v2m10-2v2M8 15h1m6 0h1" /></>,
  heart: <path d="M12 21S3 16 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 7-9 12-9 12Z" />,
  cart: <><path d="M2 3h3l3 12h10l3-8H6" /><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
  book: <path d="M12 6c-2-2-6-3-10-2v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-4-1-8 0-10 2Zm0 0v15" />,
};

export function HomeIcon({ name }: { name: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>;
}
