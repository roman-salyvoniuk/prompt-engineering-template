export interface VibePreset {
  label: string;
  prompt: string;
}

export const VIBE_PRESETS: readonly VibePreset[] = [
  {
    label: "Rainy neon noir",
    prompt:
      "Rainy neon noir city at midnight: atmospheric detective intrigue, moody soundtrack, and meaningful choices.",
  },
  {
    label: "2-hour unwind after work",
    prompt:
      "A focused 2-hour evening unwind after a long day: absorbing world, crisp pacing, and low friction.",
  },
  {
    label: "Loved Dune / sci-fi epic",
    prompt:
      "I loved Dune and dense sci-fi epics: sweeping factions, strange frontiers, and deep worldbuilding.",
  },
  {
    label: "Cozy tactical focus",
    prompt:
      "Cozy tactical strategy I can play slowly with tea, clever systems, and zero twitch pressure.",
  },
  {
    label: "Chaotic arcade adrenaline",
    prompt:
      "High-velocity arcade adrenaline: snappy combat loop, kinetic movement, and instant replays.",
  },
];
