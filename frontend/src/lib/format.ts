import type { PlayStatus } from "@/types";

const pluralRules = new Intl.PluralRules("en-US");

export function formatPlayStatus(status: PlayStatus): string {
  switch (status) {
    case "want_to_play":
      return "Want to play";
    case "playing":
      return "Playing";
    case "completed":
      return "Completed";
  }
}

export function shortPlatformLabel(platform: string): string {
  if (platform === "All") return "All";
  if (platform === "PlayStation") return "PS";
  if (platform === "Nintendo Switch") return "Switch";
  if (platform === "Web Browser") return "Web";
  return platform;
}

export function formatTitleCount(count: number, singular = "title", plural = "titles"): string {
  const word = pluralRules.select(count) === "one" ? singular : plural;
  return `${count.toLocaleString("en-US")} ${word}`;
}
