export type ViewKind =
  | "dashboard"
  | "track-map"
  | "standings"
  | "weather"
  | "stint"
  | "review"
  | "replay"
  | "raw"
  | "schedule"
  | "help"
  | "session";

export type NavItem = { kind: ViewKind; label: string; path: string; icon: string };
export type Section = { id: string; label: string; icon: string; items: NavItem[] };

export const SECTIONS: Section[] = [
  {
    id: "timing",
    label: "Timing",
    icon: "M4 12h16M12 4v16M5 5l14 14",
    items: [
      { kind: "dashboard", label: "Dashboard", path: "/dashboard", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
      { kind: "track-map", label: "Track Map", path: "/dashboard/track-map", icon: "M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3V7zM9 4v13M15 7v13" },
      { kind: "standings", label: "Standings", path: "/dashboard/standings", icon: "M4 14h4v6H4zM10 8h4v12h-4zM16 11h4v9h-4z" },
      { kind: "weather", label: "Weather", path: "/dashboard/weather", icon: "M7 16a4 4 0 1 1 1.2-7.8A5 5 0 0 1 18 11a3.5 3.5 0 0 1-.2 7H7z" },
      { kind: "session", label: "Session settings", path: "/dashboard/settings", icon: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 3v2.2M12 18.8V21M4.9 6.5l1.6 1.6M17.5 15.9l1.6 1.6M3 12h2.2M18.8 12H21M4.9 17.5l1.6-1.6M17.5 8.1l1.6-1.6" },
    ],
  },
  {
    id: "analysis",
    label: "Analysis",
    icon: "M4 19V10M10 19V5M16 19v-7M4 19h16",
    items: [
      { kind: "stint", label: "Stint graph", path: "/dashboard/stint-graph", icon: "M4 18V10M10 18V6M16 18v-5M4 18h16" },
      { kind: "review", label: "Review", path: "/dashboard/review", icon: "M4 5h16v14H4zM8 9h8M8 13h5" },
      { kind: "replay", label: "Replay", path: "/dashboard/replay", icon: "M8 6l10 6-10 6V6z" },
    ],
  },
  {
    id: "data",
    label: "Data",
    icon: "M4 6h16M4 12h16M4 18h10",
    items: [
      { kind: "raw", label: "Raw", path: "/dashboard/raw", icon: "M8 6L4 12l4 6M16 6l4 6-4 6" },
      { kind: "schedule", label: "Schedule", path: "/schedule", icon: "M6 5h12v14H6zM6 9h12M10 3v4M14 3v4" },
      { kind: "help", label: "Help", path: "/help", icon: "M12 17.5v.01M9.1 9a2.9 2.9 0 1 1 4.4 2.5c-.9.6-1.5 1.2-1.5 2.2V14.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
    ],
  },
];

export const SETTINGS_ICON = "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 3v2.2M12 18.8V21M4.9 6.5l1.6 1.6M17.5 15.9l1.6 1.6M3 12h2.2M18.8 12H21M4.9 17.5l1.6-1.6M17.5 8.1l1.6-1.6";

export function findItem(kind: ViewKind): NavItem | undefined {
  for (const section of SECTIONS) {
    const item = section.items.find((entry) => entry.kind === kind);
    if (item) return item;
  }
  return undefined;
}

export function findSection(kind: ViewKind): Section | undefined {
  return SECTIONS.find((section) => section.items.some((entry) => entry.kind === kind));
}

export function kindForPath(href: string): ViewKind | undefined {
  const path = href.split("?")[0].replace(/\/$/, "") || "/";
  for (const section of SECTIONS) {
    const item = section.items.find((entry) => entry.path === path);
    if (item) return item.kind;
  }
  return undefined;
}
