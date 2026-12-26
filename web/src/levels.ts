// Colours and names for levels, the same everywhere: easy to hard is green, blue, coral, and
// gold is for the master exam. The name is always written too, so colour is never the only clue.
export const TONES = ["", "lime", "cyan", "coral"] as const;
export const toneOf = (level: number) => TONES[level] ?? "";
