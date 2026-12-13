import type { IntelligentTextSwarm } from '../dialogue/IntelligentTextSwarm';
import type { ParticleSystem } from '../particles/ParticleSystem';
import type { ConstellationLink, EffectsState, LightWave } from '../types';

const PARTICLE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec2 aUv;

layout(location = 2) in vec4 aPosScaleAlpha; // x, y, scale, alpha
layout(location = 3) in vec4 aColorDigit;    // r, g, b, digit

uniform vec2 uResolution;
uniform float uBaseGlyphSize;

out vec2 vUv;
out vec3 vColor;
out float vAlpha;

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  float pixelSize = uBaseGlyphSize * aPosScaleAlpha.z;
  vec2 ndcSize = vec2(pixelSize / uResolution.x, pixelSize / uResolution.y) * 2.0;

  vec2 stagePos = aPosScaleAlpha.xy;
  // Background & text span full screen cleanly regardless of aspect ratio
  if (aspect < 1.0) {
    stagePos.y *= aspect;
  }

  vec2 pos = stagePos + aQuad * ndcSize;
  gl_Position = vec4(pos, 0.0, 1.0);

  float digitIndex = floor(aColorDigit.w + 0.5);
  float uStart = digitIndex / 10.0;
  vUv = vec2(uStart + aUv.x * 0.1, aUv.y);
  vColor = aColorDigit.rgb;
  vAlpha = aPosScaleAlpha.w;
}
`;

const PARTICLE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vColor;
in float vAlpha;

uniform sampler2D uGlyphAtlas;
uniform float uBloomBoost;

out vec4 outColor;

void main() {
  float glyph = texture(uGlyphAtlas, vUv).a;
  float alpha = glyph * vAlpha;
  if (alpha < 0.01) discard;

  vec3 hdrColor = vColor * (1.1 + uBloomBoost * 0.42);
  outColor = vec4(hdrColor * alpha, alpha);
}
`;

const LINE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aColor;

uniform vec2 uResolution;

out vec4 vColor;

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = aPos;
  if (aspect < 1.0) {
    p.y *= aspect;
  }
  gl_Position = vec4(p, 0.0, 1.0);
  vColor = aColor;
}
`;

const LINE_FRAG = `#version 300 es
precision highp float;

in vec4 vColor;
out vec4 outColor;

void main() {
  outColor = vec4(vColor.rgb * vColor.a, vColor.a);
}
`;

const TEXT_OVERLAY_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
out vec2 vUv;

void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 1.0 - (aPos.y * 0.5 + 0.5));
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const TEXT_OVERLAY_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uTextTex;
out vec4 outColor;

void main() {
  vec4 tex = texture(uTextTex, vUv);
  if (tex.a < 0.004) discard;
  outColor = tex;
}
`;

const FULLSCREEN_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPos;
out vec2 vUv;

void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BLUR_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDirection;
uniform float uThreshold;

out vec4 outColor;

void main() {
  float weights[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec4 center = texture(uTex, vUv);
  if (uThreshold > 0.0) {
    float lum = dot(center.rgb, vec3(0.2126, 0.7152, 0.0722));
    center.rgb *= smoothstep(uThreshold * 0.5, uThreshold + 0.35, lum);
  }
  vec3 result = center.rgb * weights[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDirection * float(i);
    vec3 s1 = texture(uTex, clamp(vUv + off, 0.0, 1.0)).rgb;
    vec3 s2 = texture(uTex, clamp(vUv - off, 0.0, 1.0)).rgb;
    if (uThreshold > 0.0) {
      float l1 = dot(s1, vec3(0.2126, 0.7152, 0.0722));
      float l2 = dot(s2, vec3(0.2126, 0.7152, 0.0722));
      s1 *= smoothstep(uThreshold * 0.5, uThreshold + 0.35, l1);
      s2 *= smoothstep(uThreshold * 0.5, uThreshold + 0.35, l2);
    }
    result += (s1 + s2) * weights[i];
  }
  outColor = vec4(result, 1.0);
}
`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform float uTime;
uniform vec2 uResolution;
uniform float uEffectsEnabled;
uniform float uGrain;
uniform float uVhs;
uniform float uBloom;
uniform float uAberration;
uniform float uDistortion;
uniform float uFadeBlack;
uniform float uColorShift;

out vec4 outColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = vUv;

  if (uEffectsEnabled > 0.5) {
    float wave = sin(uv.y * 18.0 + uTime * 2.4) * 0.0007 * uVhs;
    float bandNoise = step(0.968, hash12(vec2(floor(uv.y * 85.0), floor(uTime * 8.0))));
    float glitchOffset = (hash12(vec2(floor(uTime * 16.0), floor(uv.y * 40.0))) - 0.5) * 0.01 * bandNoise * uDistortion;
    uv.x = clamp(uv.x + wave + glitchOffset, 0.0, 1.0);
  }

  vec2 dir = (uv - 0.5) * (uAberration * 0.009 * uEffectsEnabled);
  float r = texture(uSceneTex, clamp(uv + dir, 0.0, 1.0)).r;
  float g = texture(uSceneTex, uv).g;
  float b = texture(uSceneTex, clamp(uv - dir, 0.0, 1.0)).b;
  vec3 scene = vec3(r, g, b);

  vec3 bloom = texture(uBloomTex, uv).rgb * (uEffectsEnabled > 0.5 ? uBloom : 0.25);
  vec3 color = scene + bloom;

  vec3 pinkWash = vec3(0.065, 0.016, 0.045);
  vec3 blueWash = vec3(0.016, 0.028, 0.088);
  vec3 ambientTint = mix(pinkWash, blueWash, uColorShift);
  float radial = 1.0 - smoothstep(0.15, 0.95, length(uv - 0.5));
  color += ambientTint * radial * 0.45;

  if (uEffectsEnabled > 0.5) {
    float scan = sin(uv.y * uResolution.y * 1.15) * 0.026 * uVhs;
    color *= (1.0 - scan);

    float grain = (hash12(uv * uResolution + fract(uTime * 17.3) * 100.0) - 0.5) * 0.055 * uGrain;
    color += grain;

    float vig = smoothstep(0.99, 0.34, length((uv - 0.5) * vec2(1.06, 1.0)));
    color *= mix(0.66, 1.0, vig);
  }

  vec3 bgBlack = vec3(0.031, 0.031, 0.047);
  color = mix(color, bgBlack, clamp(uFadeBlack, 0.0, 1.0));

  outColor = vec4(color, 1.0);
}
`;

/**
 * High-capacity WebGL2 instanced renderer supporting up to 34,000 live 0-9 digits
 * (24,000 full-screen background art digits + 10,000 intelligent centered text digits),
 * multi-pass bloom, VHS scanlines, chromatic aberration, and film grain.
 */
export class EffectsManager {
  private readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;

  private particleProgram: WebGLProgram | null = null;
  private lineProgram: WebGLProgram | null = null;
  private textProgram: WebGLProgram | null = null;
  private blurProgram: WebGLProgram | null = null;
  private compositeProgram: WebGLProgram | null = null;

  private particleVao: WebGLVertexArrayObject | null = null;
  private instanceBuffer: WebGLBuffer | null = null;
  private instanceData: Float32Array;

  private lineVao: WebGLVertexArrayObject | null = null;
  private lineBuffer: WebGLBuffer | null = null;
  private lineVertices = new Float32Array(32000);

  private quadVao: WebGLVertexArrayObject | null = null;
  private glyphAtlas: WebGLTexture | null = null;
  private textTex: WebGLTexture | null = null;

  private sceneFbo: WebGLFramebuffer | null = null;
  private sceneTex: WebGLTexture | null = null;
  private bloomFboA: WebGLFramebuffer | null = null;
  private bloomTexA: WebGLTexture | null = null;
  private bloomFboB: WebGLFramebuffer | null = null;
  private bloomTexB: WebGLTexture | null = null;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private effectsEnabled = true;

  constructor(canvas: HTMLCanvasElement, maxTotalParticles = 34000) {
    this.canvas = canvas;
    this.instanceData = new Float32Array(maxTotalParticles * 8);

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });

    if (gl) {
      this.gl = gl;
      this.initWebGL2();
    } else {
      this.fallbackCtx = canvas.getContext('2d');
    }

    this.resize();
  }

  public isEffectsEnabled(): boolean {
    return this.effectsEnabled;
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);

    this.width = Math.round(cssW * this.dpr);
    this.height = Math.round(cssH * this.dpr);

    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      if (this.gl) {
        this.rebuildFramebuffers();
      }
    }
  }

  public uploadTextCanvas(textCanvas: HTMLCanvasElement): void {
    if (!this.gl || !this.textTex) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.textTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
  }

  public render(
    particles: ParticleSystem,
    textSwarm: IntelligentTextSwarm,
    waves: readonly LightWave[],
    links: readonly ConstellationLink[],
    haloCanvas: HTMLCanvasElement,
    effects: EffectsState,
    time: number,
    bloomBoost: number
  ): void {
    if (!this.gl) {
      this.renderFallback2D(particles, textSwarm, waves, links, haloCanvas, effects);
      return;
    }

    const gl = this.gl;
    const maxCap = Math.floor(this.instanceData.length / 8);
    const bgCount = Math.min(particles.activeCount, maxCap);
    const textCount = Math.min(textSwarm.activeCount, maxCap - bgCount);

    // Pack background artwork digits first
    for (let i = 0; i < bgCount; i++) {
      const base = i * 8;
      this.instanceData[base] = particles.x[i];
      this.instanceData[base + 1] = particles.y[i];
      this.instanceData[base + 2] = particles.scale[i];
      this.instanceData[base + 3] = particles.alpha[i];
      this.instanceData[base + 4] = particles.r[i];
      this.instanceData[base + 5] = particles.g[i];
      this.instanceData[base + 6] = particles.b[i];
      this.instanceData[base + 7] = particles.digit[i];
    }

    // Pack intelligent text digits cleanly into the trailing range
    for (let i = 0; i < textCount; i++) {
      const base = (bgCount + i) * 8;
      this.instanceData[base] = textSwarm.x[i];
      this.instanceData[base + 1] = textSwarm.y[i];
      this.instanceData[base + 2] = textSwarm.scale[i] * 1.18;
      this.instanceData[base + 3] = textSwarm.alpha[i];
      this.instanceData[base + 4] = textSwarm.r[i];
      this.instanceData[base + 5] = textSwarm.g[i];
      this.instanceData[base + 6] = textSwarm.b[i];
      this.instanceData[base + 7] = textSwarm.digit[i];
    }

    const minDim = Math.min(this.width, this.height);
    const baseGlyphSize = Math.max(7.0, minDim * 0.0098);

    // 1. Render scene into offscreen FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0.031, 0.031, 0.047, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.drawWavesAndLinks(particles, waves, links);

    if (bgCount > 0 && this.particleProgram && this.particleVao && this.instanceBuffer) {
      gl.useProgram(this.particleProgram);
      gl.bindVertexArray(this.particleVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlas);

      gl.uniform2f(gl.getUniformLocation(this.particleProgram, 'uResolution'), this.width, this.height);
      gl.uniform1f(gl.getUniformLocation(this.particleProgram, 'uBaseGlyphSize'), baseGlyphSize);
      gl.uniform1i(gl.getUniformLocation(this.particleProgram, 'uGlyphAtlas'), 0);
      gl.uniform1f(gl.getUniformLocation(this.particleProgram, 'uBloomBoost'), bloomBoost);

      // Draw background artwork digits
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, bgCount * 8));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, bgCount);

      // Draw soft centered contrast halo behind the intelligent text swarm
      if (this.textProgram && this.quadVao && this.textTex) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(this.textProgram);
        gl.bindVertexArray(this.quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.textTex);
        gl.uniform1i(gl.getUniformLocation(this.textProgram, 'uTextTex'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }

      // Draw intelligent text digits on top of the soft contrast mist
      if (textCount > 0) {
        gl.useProgram(this.particleProgram);
        gl.bindVertexArray(this.particleVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        gl.bufferSubData(
          gl.ARRAY_BUFFER,
          0,
          this.instanceData.subarray(bgCount * 8, (bgCount + textCount) * 8)
        );
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlas);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, textCount);
      }

      gl.bindVertexArray(null);
    }

    // 2. Half-res Bloom passes
    const bw = Math.max(64, Math.floor(this.width / 2));
    const bh = Math.max(64, Math.floor(this.height / 2));
    gl.disable(gl.BLEND);

    if (this.blurProgram && this.quadVao) {
      gl.useProgram(this.blurProgram);
      gl.bindVertexArray(this.quadVao);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.viewport(0, 0, bw, bh);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.uniform1i(gl.getUniformLocation(this.blurProgram, 'uTex'), 0);
      gl.uniform2f(gl.getUniformLocation(this.blurProgram, 'uDirection'), 1.8 / bw, 0);
      gl.uniform1f(gl.getUniformLocation(this.blurProgram, 'uThreshold'), 0.24);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform2f(gl.getUniformLocation(this.blurProgram, 'uDirection'), 0, 1.8 / bh);
      gl.uniform1f(gl.getUniformLocation(this.blurProgram, 'uThreshold'), 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);
      gl.uniform2f(gl.getUniformLocation(this.blurProgram, 'uDirection'), 3.4 / bw, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform2f(gl.getUniformLocation(this.blurProgram, 'uDirection'), 0, 3.4 / bh);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // 3. Final Composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);

    if (this.compositeProgram && this.quadVao) {
      gl.useProgram(this.compositeProgram);
      gl.bindVertexArray(this.quadVao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);

      gl.uniform1i(gl.getUniformLocation(this.compositeProgram, 'uSceneTex'), 0);
      gl.uniform1i(gl.getUniformLocation(this.compositeProgram, 'uBloomTex'), 1);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uTime'), time);
      gl.uniform2f(gl.getUniformLocation(this.compositeProgram, 'uResolution'), this.width, this.height);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uEffectsEnabled'), this.effectsEnabled && effects.enabled ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uGrain'), effects.grainIntensity);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uVhs'), effects.vhsIntensity);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uBloom'), effects.bloomIntensity + bloomBoost * 0.45);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uAberration'), effects.aberrationIntensity);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uDistortion'), effects.distortionIntensity);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uFadeBlack'), effects.fadeBlack);
      gl.uniform1f(gl.getUniformLocation(this.compositeProgram, 'uColorShift'), effects.colorShift);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
    }
  }

  private drawWavesAndLinks(
    particles: ParticleSystem,
    waves: readonly LightWave[],
    links: readonly ConstellationLink[]
  ): void {
    const gl = this.gl;
    if (!gl || !this.lineProgram || !this.lineVao || !this.lineBuffer) return;

    let ptr = 0;
    const maxFloats = this.lineVertices.length;

    for (let i = 0; i < links.length; i++) {
      if (ptr + 12 >= maxFloats) break;
      const link = links[i];
      if (link.indexA >= particles.activeCount || link.indexB >= particles.activeCount) continue;

      const a = Math.min(particles.alpha[link.indexA], particles.alpha[link.indexB]) * link.alpha;
      if (a <= 0.01) continue;

      this.lineVertices[ptr++] = particles.x[link.indexA];
      this.lineVertices[ptr++] = particles.y[link.indexA];
      this.lineVertices[ptr++] = link.color[0];
      this.lineVertices[ptr++] = link.color[1];
      this.lineVertices[ptr++] = link.color[2];
      this.lineVertices[ptr++] = a;

      this.lineVertices[ptr++] = particles.x[link.indexB];
      this.lineVertices[ptr++] = particles.y[link.indexB];
      this.lineVertices[ptr++] = link.color[0];
      this.lineVertices[ptr++] = link.color[1];
      this.lineVertices[ptr++] = link.color[2];
      this.lineVertices[ptr++] = a;
    }

    const segments = 64;
    for (let wIdx = 0; wIdx < waves.length; wIdx++) {
      const w = waves[wIdx];
      if (w.alpha <= 0.01) continue;
      for (let s = 0; s < segments; s++) {
        if (ptr + 12 >= maxFloats) break;
        const t0 = (s / segments) * Math.PI * 2;
        const t1 = ((s + 1) / segments) * Math.PI * 2;

        this.lineVertices[ptr++] = w.x + Math.cos(t0) * w.radius;
        this.lineVertices[ptr++] = w.y + Math.sin(t0) * w.radius;
        this.lineVertices[ptr++] = w.color[0];
        this.lineVertices[ptr++] = w.color[1];
        this.lineVertices[ptr++] = w.color[2];
        this.lineVertices[ptr++] = w.alpha;

        this.lineVertices[ptr++] = w.x + Math.cos(t1) * w.radius;
        this.lineVertices[ptr++] = w.y + Math.sin(t1) * w.radius;
        this.lineVertices[ptr++] = w.color[0];
        this.lineVertices[ptr++] = w.color[1];
        this.lineVertices[ptr++] = w.color[2];
        this.lineVertices[ptr++] = w.alpha;
      }
    }

    if (ptr === 0) return;

    gl.useProgram(this.lineProgram);
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lineVertices.subarray(0, ptr));
    gl.uniform2f(gl.getUniformLocation(this.lineProgram, 'uResolution'), this.width, this.height);
    gl.drawArrays(gl.LINES, 0, ptr / 6);
    gl.bindVertexArray(null);
  }

  private initWebGL2(): void {
    const gl = this.gl!;
    this.particleProgram = this.createProgram(PARTICLE_VERT, PARTICLE_FRAG);
    this.lineProgram = this.createProgram(LINE_VERT, LINE_FRAG);
    this.textProgram = this.createProgram(TEXT_OVERLAY_VERT, TEXT_OVERLAY_FRAG);
    this.blurProgram = this.createProgram(FULLSCREEN_VERT, BLUR_FRAG);
    this.compositeProgram = this.createProgram(FULLSCREEN_VERT, COMPOSITE_FRAG);

    this.glyphAtlas = this.createGlyphAtlasTexture(gl);

    this.textTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.textTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.particleVao = gl.createVertexArray();
    gl.bindVertexArray(this.particleVao);

    const quadVerts = new Float32Array([
      -0.5, -0.5, 0, 1,
       0.5, -0.5, 1, 1,
       0.5,  0.5, 1, 0,
      -0.5, -0.5, 0, 1,
       0.5,  0.5, 1, 0,
      -0.5,  0.5, 0, 0,
    ]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

    this.instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);

    this.lineVao = gl.createVertexArray();
    gl.bindVertexArray(this.lineVao);
    this.lineBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineVertices.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    gl.bindVertexArray(null);

    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const fsBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fsBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
  }

  private rebuildFramebuffers(): void {
    const gl = this.gl;
    if (!gl) return;

    this.deleteFboPair(this.sceneFbo, this.sceneTex);
    this.deleteFboPair(this.bloomFboA, this.bloomTexA);
    this.deleteFboPair(this.bloomFboB, this.bloomTexB);

    const scene = this.createFbo(this.width, this.height);
    this.sceneFbo = scene.fbo;
    this.sceneTex = scene.tex;

    const bw = Math.max(64, Math.floor(this.width / 2));
    const bh = Math.max(64, Math.floor(this.height / 2));

    const bloomA = this.createFbo(bw, bh);
    this.bloomFboA = bloomA.fbo;
    this.bloomTexA = bloomA.tex;

    const bloomB = this.createFbo(bw, bh);
    this.bloomFboB = bloomB.fbo;
    this.bloomTexB = bloomB.tex;
  }

  private deleteFboPair(fbo: WebGLFramebuffer | null, tex: WebGLTexture | null): void {
    if (!this.gl) return;
    if (fbo) this.gl.deleteFramebuffer(fbo);
    if (tex) this.gl.deleteTexture(tex);
  }

  private createFbo(w: number, h: number): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
    const gl = this.gl!;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex };
  }

  private createGlyphAtlasTexture(gl: WebGL2RenderingContext): WebGLTexture {
    const cellW = 96;
    const cellH = 128;
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = cellW * 10;
    atlasCanvas.height = cellH;

    const ctx = atlasCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 94px "JetBrains Mono", "Fira Code", Consolas, monospace';

    for (let d = 0; d < 10; d++) {
      ctx.fillText(String(d), d * cellW + cellW * 0.5, cellH * 0.53);
    }

    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const gl = this.gl!;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSource);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 program link error: ${gl.getProgramInfoLog(prog)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl!;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`WebGL2 shader compile error: ${gl.getShaderInfoLog(shader)}`);
    }
    return shader;
  }

  private renderFallback2D(
    particles: ParticleSystem,
    textSwarm: IntelligentTextSwarm,
    waves: readonly LightWave[],
    links: readonly ConstellationLink[],
    haloCanvas: HTMLCanvasElement,
    effects: EffectsState
  ): void {
    const ctx = this.fallbackCtx;
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    const aspect = w / Math.max(1, h);

    ctx.fillStyle = '#08080C';
    ctx.fillRect(0, 0, w, h);

    const toScreenX = (nx: number) => (nx * 0.5 + 0.5) * w;
    const toScreenY = (ny: number) => {
      const sy = aspect < 1 ? ny * aspect : ny;
      return (-sy * 0.5 + 0.5) * h;
    };

    ctx.lineWidth = 1.0 * this.dpr;
    for (const link of links) {
      if (link.indexA >= particles.activeCount || link.indexB >= particles.activeCount) continue;
      const a = Math.min(particles.alpha[link.indexA], particles.alpha[link.indexB]) * link.alpha;
      if (a < 0.02) continue;
      ctx.strokeStyle = `rgba(${Math.round(link.color[0] * 255)}, ${Math.round(link.color[1] * 255)}, ${Math.round(link.color[2] * 255)}, ${a})`;
      ctx.beginPath();
      ctx.moveTo(toScreenX(particles.x[link.indexA]), toScreenY(particles.y[link.indexA]));
      ctx.lineTo(toScreenX(particles.x[link.indexB]), toScreenY(particles.y[link.indexB]));
      ctx.stroke();
    }

    for (const wave of waves) {
      if (wave.alpha < 0.02) continue;
      ctx.strokeStyle = `rgba(${Math.round(wave.color[0] * 255)}, ${Math.round(wave.color[1] * 255)}, ${Math.round(wave.color[2] * 255)}, ${wave.alpha})`;
      ctx.beginPath();
      ctx.arc(toScreenX(wave.x), toScreenY(wave.y), wave.radius * Math.min(w, h) * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const basePx = Math.max(7, Math.min(w, h) * 0.0098);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const drawPool = (x: Float32Array, y: Float32Array, r: Float32Array, g: Float32Array, b: Float32Array, a: Float32Array, s: Float32Array, d: Float32Array, count: number, mul: number) => {
      for (let i = 0; i < count; i++) {
        if (a[i] < 0.02) continue;
        ctx.fillStyle = `rgba(${Math.min(255, Math.round(r[i] * 255))}, ${Math.min(255, Math.round(g[i] * 255))}, ${Math.min(255, Math.round(b[i] * 255))}, ${a[i]})`;
        ctx.font = `700 ${Math.round(basePx * s[i] * mul)}px monospace`;
        ctx.fillText(String(Math.round(d[i])), toScreenX(x[i]), toScreenY(y[i]));
      }
    };

    drawPool(particles.x, particles.y, particles.r, particles.g, particles.b, particles.alpha, particles.scale, particles.digit, particles.activeCount, 1.0);
    ctx.drawImage(haloCanvas, 0, 0, w, h);
    drawPool(textSwarm.x, textSwarm.y, textSwarm.r, textSwarm.g, textSwarm.b, textSwarm.alpha, textSwarm.scale, textSwarm.digit, textSwarm.activeCount, 1.18);

    if (effects.fadeBlack > 0.01) {
      ctx.fillStyle = `rgba(8, 8, 12, ${Math.min(1, effects.fadeBlack)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
