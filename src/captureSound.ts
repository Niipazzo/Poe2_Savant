export const tones = ["Tap", "Drop", "Chime", "Off"] as const;
export type Cue = { tone: (typeof tones)[number]; volume: number };
export const defaultCue: Cue = { tone: "Tap", volume: 25 };
export function readCue(value: unknown): Cue {
  if (
    value &&
    typeof value === "object" &&
    "tone" in value &&
    "volume" in value
  ) {
    const tone = tones.find((t) => t === value.tone);
    if (
      tone &&
      typeof value.volume === "number" &&
      Number.isInteger(value.volume) &&
      value.volume >= 0 &&
      value.volume <= 100
    )
      return { tone, volume: value.volume };
  }
  return defaultCue;
}
let audio: AudioContext | undefined;
export async function playCue({ tone, volume }: Cue) {
  if (!volume || tone === "Off") return;
  const ctx = (audio ??= new AudioContext({ latencyHint: "interactive" }));
  if (ctx.state !== "running") await ctx.resume();
  const [hz, end, length] = (
    {
      Tap: [830, 480, 0.065],
      Drop: [520, 900, 0.095],
      Chime: [1175, 1175, 0.18],
    } as const
  )[tone];
  const wave = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime;
  wave.frequency.setValueAtTime(hz, now);
  wave.frequency.exponentialRampToValueAtTime(end, now + length);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume * 0.0012, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.00001, now + length);
  wave.connect(gain).connect(ctx.destination);
  wave.start(now);
  wave.stop(now + length);
}
