import { describe, expect, it } from 'vitest';
import { LakeAndRosesGenerator } from '../src/art/LakeAndRosesGenerator';
import { MoonAndStarsGenerator } from '../src/art/MoonAndStarsGenerator';
import { DialogueManager } from '../src/dialogue/DialogueManager';
import { ParticleSystem } from '../src/particles/ParticleSystem';
import type { AudioFeatures } from '../src/types';

const SILENT_AUDIO: AudioFeatures = {
  bass: 0.2,
  mids: 0.2,
  highs: 0.2,
  amplitude: 0.2,
  volume: 0.2,
  beatPulse: 0,
  isBeat: false,
  intensityDelta: 0,
  sectionTransition: 0,
  energy: 0.2,
};

describe('LakeAndRosesGenerator', () => {
  it('generates full-screen lake horizon, lower pink rose, and upper blue mirror rose almost colliding', () => {
    const gen = new LakeAndRosesGenerator();
    const targets = gen.createLakeAndRoses();

    const lake = targets.filter((t) => t.role === 'lake');
    const pinkRose = targets.filter((t) => t.role === 'rose_pink');
    const blueRose = targets.filter((t) => t.role === 'rose_blue');

    expect(lake.length).toBeGreaterThan(2000);
    expect(pinkRose.length).toBeGreaterThan(2500);
    expect(blueRose.length).toBeGreaterThan(2500);

    const maxPinkY = Math.max(...pinkRose.map((t) => t.ny));
    expect(maxPinkY).toBeLessThan(0);
    expect(maxPinkY).toBeGreaterThan(-0.08);

    const minBlueY = Math.min(...blueRose.map((t) => t.ny));
    expect(minBlueY).toBeGreaterThan(0);
    expect(minBlueY).toBeLessThan(0.08);
  });
});

describe('DialogueManager', () => {
  it('syncs the 4-line Moon & Stars conversation at 0-21.5s followed by Whisper-timed lyrics', () => {
    const dm = new DialogueManager();
    const cfg = dm.getConfig();
    expect(cfg.interventions.length).toBeGreaterThan(10);

    const l1 = dm.update(1.5, 216.71);
    expect(l1.intervention?.kind).toBe('conversation');
    expect(l1.intervention?.text).toBe('If I was the moon, would you still look for the stars?');

    const l2 = dm.update(4.5, 216.71);
    expect(l2.intervention?.text).toBe('Only if you will promise me to shine forever.');

    const l3 = dm.update(7.5, 216.71);
    expect(l3.intervention?.text).toBe("But what if I can't shine forever?");

    const l4 = dm.update(13.0, 216.71);
    expect(l4.intervention?.text).toBe(
      'Does it matter? Our lives are temporary. So are those stars. They will burn out, and yet people like you still look for them in the night sky.'
    );

    expect(dm.update(32, 216.71).intervention).toBeNull();

    const v1 = dm.update(47.0, 216.71);
    expect(v1.intervention?.kind).toBe('lyric');
    expect(v1.intervention?.text).toContain('My girl Liddy');
  });
});

describe('ParticleSystem & MoonAndStarsGenerator', () => {
  it('supports high-density 24,000-particle pool with constellations and lake/roses targets', () => {
    const roseGen = new LakeAndRosesGenerator();
    const moonGen = new MoonAndStarsGenerator();
    const ps = new ParticleSystem(24000);

    const lakeRoses = roseGen.createLakeAndRoses();
    const saturn = moonGen.createSaturnAndConstellations(2000, 3000, 2000);
    const cityWindow = moonGen.createMidnightWindowAndCity();

    expect(saturn.stars.some((t) => t.role === 'saturn_planet')).toBe(true);
    expect(saturn.stars.some((t) => t.role === 'saturn_ring')).toBe(true);
    expect(saturn.constellationLinks.length).toBeGreaterThan(50);
    expect(cityWindow.some((t) => t.role === 'city')).toBe(true);
    expect(cityWindow.some((t) => t.role === 'window')).toBe(true);

    ps.assignTargets(lakeRoses, 1, 1, 0, 500);
    expect(ps.activeCount).toBe(lakeRoses.length + 500);

    ps.update({
      dt: 0.016,
      time: 1.5,
      audio: SILENT_AUDIO,
      attraction: 0.85,
      turbulence: 0.05,
      audioBreath: 0.1,
      paletteShift: 0.5,
      moonDetachFraction: 0.8,
      starTimeCycle: false,
      globalAlpha: 1,
      smokeIntensity: 0.7,
      convergence: 0.9,
    });
  });
});
