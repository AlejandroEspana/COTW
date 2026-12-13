export const TV_GIRL_PALETTE = {
  pinkIntense: '#E85B9E',
  pinkPastel: '#F49AC2',
  blueElectric: '#3454D1',
  blueDark: '#172554',
  black: '#08080C',
} as const;

export type RgbColor = readonly [number, number, number];

export const PALETTE_RGB = {
  pinkIntense: [232 / 255, 91 / 255, 158 / 255] as RgbColor,
  pinkPastel: [244 / 255, 154 / 255, 194 / 255] as RgbColor,
  blueElectric: [52 / 255, 84 / 255, 209 / 255] as RgbColor,
  blueDark: [23 / 255, 37 / 255, 84 / 255] as RgbColor,
  blueBright: [138 / 255, 174 / 255, 255 / 255] as RgbColor,
  emberHot: [1.0, 0.9, 0.95] as RgbColor,
  black: [8 / 255, 8 / 255, 12 / 255] as RgbColor,
} as const;

export interface AudioFeatures {
  bass: number;
  mids: number;
  highs: number;
  amplitude: number;
  volume: number;
  beatPulse: number;
  isBeat: boolean;
  intensityDelta: number;
  sectionTransition: number;
  energy: number;
}

export type DialogueVoice = 'pink' | 'blue';
export type DialogueKind = 'conversation' | 'lyric';

export type DialogueCue =
  | 'moon_formation'
  | 'moon_luminance_waves'
  | 'moon_decay_particles'
  | 'starfield_time_cycle'
  | 'lake_roses'
  | 'city_window'
  | 'moon_river_return'
  | 'hands_near_collision';

export interface DialogueIntervention {
  id: string;
  kind: DialogueKind;
  voice: DialogueVoice;
  speaker: string;
  text: string;
  startTime: number;
  duration: number;
  charsPerSecond: number;
  cue: DialogueCue;
}

export interface DialogueConfig {
  title: string;
  autoScaleToAudio: boolean;
  referenceDurationSeconds: number;
  interventions: DialogueIntervention[];
}

export interface ActiveDialogueState {
  intervention: DialogueIntervention | null;
  visibleText: string;
  isTyping: boolean;
  justTypedChar: boolean;
  progress: number;
  opacity: number;
}

export type ParticleRole =
  | 'lake'
  | 'rose_pink'
  | 'rose_blue'
  | 'moon'
  | 'star'
  | 'saturn_planet'
  | 'saturn_ring'
  | 'city'
  | 'window'
  | 'hand_pink'
  | 'hand_blue'
  | 'smoke'
  | 'ambient';

export interface NumericTarget {
  nx: number;
  ny: number;
  digit: number;
  r: number;
  g: number;
  b: number;
  luminance: number;
  edgeWeight: number;
  scale: number;
  role: ParticleRole;
}

export interface TextGlyphPoint {
  nx: number;
  ny: number;
  digit: number;
  r: number;
  g: number;
  b: number;
  luminance: number;
  scale: number;
  revealOrder: number; // 0..1 left-to-right assembly progress
}

export interface LightWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: RgbColor;
  speed: number;
}

export interface ConstellationLink {
  indexA: number;
  indexB: number;
  alpha: number;
  color: RgbColor;
}

export interface SceneContext {
  time: number;
  duration: number;
  dt: number;
  globalProgress: number;
  audio: AudioFeatures;
  dialogue: ActiveDialogueState;
  width: number;
  height: number;
}

export interface EffectsState {
  enabled: boolean;
  grainIntensity: number;
  vhsIntensity: number;
  bloomIntensity: number;
  aberrationIntensity: number;
  distortionIntensity: number;
  fadeBlack: number;
  colorShift: number;
}

export interface SceneVisualOutput {
  fadeBlack: number;
  colorShift: number;
  bloomBoost: number;
  vhsBoost: number;
  distortionPulse: number;
  textAnchorY: number;
  lightWaves: readonly LightWave[];
  constellationLinks: readonly ConstellationLink[];
}
