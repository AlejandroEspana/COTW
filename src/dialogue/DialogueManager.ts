import type { ActiveDialogueState, DialogueConfig, DialogueIntervention } from '../types';

export const DEFAULT_DIALOGUE_CONFIG: DialogueConfig = {
  title: 'Cigarettes Out the Window & If I Was The Moon Would You Still Look For The Stars',
  autoScaleToAudio: false,
  referenceDurationSeconds: 216.71,
  interventions: [
    {
      id: 'moon-stars-1',
      kind: 'conversation',
      voice: 'pink',
      speaker: 'moon',
      text: 'If I was the moon, would you still look for the stars?',
      startTime: 0.0,
      duration: 3.2,
      charsPerSecond: 24,
      cue: 'moon_formation',
    },
    {
      id: 'moon-stars-2',
      kind: 'conversation',
      voice: 'blue',
      speaker: 'stars',
      text: 'Only if you will promise me to shine forever.',
      startTime: 3.2,
      duration: 3.22,
      charsPerSecond: 24,
      cue: 'moon_luminance_waves',
    },
    {
      id: 'moon-stars-3',
      kind: 'conversation',
      voice: 'pink',
      speaker: 'moon',
      text: "But what if I can't shine forever?",
      startTime: 6.42,
      duration: 3.3,
      charsPerSecond: 24,
      cue: 'moon_decay_particles',
    },
    {
      id: 'moon-stars-4',
      kind: 'conversation',
      voice: 'blue',
      speaker: 'stars',
      text: 'Does it matter? Our lives are temporary. So are those stars. They will burn out, and yet people like you still look for them in the night sky.',
      startTime: 9.72,
      duration: 11.8,
      charsPerSecond: 24,
      cue: 'starfield_time_cycle',
    },
    {
      id: 'lyric-1',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'verse',
      text: "My girl Liddy used to always smoke cigarettes when she couldn't sleep",
      startTime: 45.3,
      duration: 8.6,
      charsPerSecond: 22,
      cue: 'lake_roses',
    },
    {
      id: 'lyric-2',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'verse',
      text: "She'd disappear for an hour and a half, and when she'd come back she'd brush her teeth",
      startTime: 53.95,
      duration: 8.4,
      charsPerSecond: 22,
      cue: 'lake_roses',
    },
    {
      id: 'lyric-3',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'verse',
      text: 'But I could still smell it on her raggedy tee, and I could taste it on her lips when we kissed',
      startTime: 62.38,
      duration: 8.6,
      charsPerSecond: 22,
      cue: 'lake_roses',
    },
    {
      id: 'lyric-4',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'verse',
      text: "Poor little Liddy used to always quit, but she never really quits, she'd just say she did",
      startTime: 71.18,
      duration: 8.8,
      charsPerSecond: 22,
      cue: 'lake_roses',
    },
    {
      id: 'lyric-5',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'chorus',
      text: "Poor little Liddy used to always smoke, when she'd come back she'd brush her teeth",
      startTime: 98.1,
      duration: 5.1,
      charsPerSecond: 24,
      cue: 'moon_river_return',
    },
    {
      id: 'lyric-6',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'refrain',
      text: 'Ooh, ooh, ooh...',
      startTime: 103.32,
      duration: 10.0,
      charsPerSecond: 14,
      cue: 'moon_river_return',
    },
    {
      id: 'lyric-7',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'verse',
      text: "My girl who used to always smoke cigarettes when she couldn't sleep",
      startTime: 113.52,
      duration: 8.3,
      charsPerSecond: 22,
      cue: 'starfield_time_cycle',
    },
    {
      id: 'lyric-8',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'verse',
      text: "I wonder what she did when she got done—can't you just flick them out on the street?",
      startTime: 121.96,
      duration: 8.4,
      charsPerSecond: 22,
      cue: 'starfield_time_cycle',
    },
    {
      id: 'lyric-9',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'verse',
      text: "Poor little lady, she wishes it was dark, but it's never really dark in L.A.",
      startTime: 130.68,
      duration: 7.4,
      charsPerSecond: 22,
      cue: 'starfield_time_cycle',
    },
    {
      id: 'lyric-10',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'verse',
      text: 'The light from the billboard always shines, but it changed twelve times since you went away',
      startTime: 138.36,
      duration: 9.2,
      charsPerSecond: 22,
      cue: 'starfield_time_cycle',
    },
    {
      id: 'lyric-11',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'outro',
      text: 'Ooh, ooh, yeah...',
      startTime: 155.84,
      duration: 24.5,
      charsPerSecond: 14,
      cue: 'hands_near_collision',
    },
    {
      id: 'lyric-12',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'outro',
      text: "We'll find moonlit nights strangely empty, because when you call my name through them, there will be no answer",
      startTime: 181.08,
      duration: 9.0,
      charsPerSecond: 22,
      cue: 'hands_near_collision',
    },
    {
      id: 'lyric-13',
      kind: 'lyric',
      voice: 'pink',
      speaker: 'outro',
      text: "We'll find moonlit nights strangely empty, when you call my name through them, there will be no answer",
      startTime: 190.32,
      duration: 8.7,
      charsPerSecond: 22,
      cue: 'hands_near_collision',
    },
    {
      id: 'lyric-14',
      kind: 'lyric',
      voice: 'blue',
      speaker: 'outro',
      text: "We'll find moonlit nights strangely empty...",
      startTime: 199.06,
      duration: 14.0,
      charsPerSecond: 16,
      cue: 'hands_near_collision',
    },
  ],
};

/**
 * Evaluates the Whisper-synchronized Moon & Stars dialogue (0-21.5s) and song lyrics
 * (45.3-213s) to drive the centered IntelligentTextSwarm.
 */
export class DialogueManager {
  private config: DialogueConfig = structuredClone(DEFAULT_DIALOGUE_CONFIG);
  private prevVisibleCount = 0;
  private prevInterventionId = '';

  public async loadFromUrl(url = './config/dialogue.json'): Promise<DialogueConfig> {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const parsed = (await res.json()) as DialogueConfig;
        if (parsed && Array.isArray(parsed.interventions)) {
          this.config = parsed;
        }
      }
    } catch {
      // Keep embedded default config if unavailable
    }
    return this.getConfig();
  }

  public getConfig(): DialogueConfig {
    return structuredClone(this.config);
  }

  public update(currentTime: number, audioDuration: number): ActiveDialogueState {
    const safeDur = Math.max(10, audioDuration || this.config.referenceDurationSeconds);
    const scale = this.config.autoScaleToAudio
      ? safeDur / Math.max(1, this.config.referenceDurationSeconds)
      : 1;

    let active: DialogueIntervention | null = null;
    let activeStart = 0;
    let activeDuration = 1;

    for (let i = 0; i < this.config.interventions.length; i++) {
      const item = this.config.interventions[i];
      const start = item.startTime * scale;
      const dur = Math.max(2, item.duration * scale);
      if (currentTime >= start && currentTime < start + dur) {
        active = item;
        activeStart = start;
        activeDuration = dur;
        break;
      }
    }

    if (!active) {
      this.prevVisibleCount = 0;
      this.prevInterventionId = '';
      return {
        intervention: null,
        visibleText: '',
        isTyping: false,
        justTypedChar: false,
        progress: 0,
        opacity: 0,
      };
    }

    const elapsed = currentTime - activeStart;
    const progress = Math.max(0, Math.min(1, elapsed / activeDuration));
    const maxTypingWindow = activeDuration * 0.54;
    const effectiveRate = Math.max(
      active.charsPerSecond * 1.45,
      active.text.length / Math.max(0.5, maxTypingWindow)
    );
    const charCount = Math.min(active.text.length, Math.floor(elapsed * effectiveRate));
    const visibleText = active.text.slice(0, charCount);
    const isTyping = charCount < active.text.length;

    const justTypedChar =
      active.id === this.prevInterventionId
        ? charCount > this.prevVisibleCount
        : charCount > 0;

    this.prevInterventionId = active.id;
    this.prevVisibleCount = charCount;

    const fadeIn = Math.min(1, elapsed / 0.35);
    const fadeOut = Math.min(1, (activeDuration - elapsed) / 0.75);
    const opacity = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));

    return {
      intervention: active,
      visibleText,
      isTyping,
      justTypedChar,
      progress,
      opacity,
    };
  }
}
