import * as twgl from 'twgl.js';
import type { ColormapId } from '../design/tokens';

export interface GpuWaveParams {
  modeLabel: string;
  wavelength: number;
  hasRefractionStep: boolean;
  colormap: ColormapId;
  time: number;
  /** Optional relative phase offset (rad) for second coherent source */
  phaseRad?: number;
  /** Optional medium damping factor 0..10 */
  damping?: number;
  /** Optional explicit mode override */
  modeOverride?: 'doubleSlit' | 'parabolic';
  /** Optional user click-splash pulse in normalized coordinates [0..1] */
  splash?: { x: number; y: number } | null;
}

const VERT_SRC = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FDTD_STEP_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uState; // .r = u(t), .g = u(t-dt)
uniform vec2 uTexel;
uniform float uTime;
uniform float uFreq;
uniform int uMode; // 0=double-source, 1=single-slit, 2=double-slit, 3=refraction, 4=single-source, 5=parabolic
uniform float uPhase;
uniform float uDampMul;
uniform vec3 uSplash; // xy = norm pos, z = strength

bool isBarrier(vec2 uv, int mode) {
  if (mode == 1) {
    // Single slit barrier at x = 0.42
    if (abs(uv.x - 0.42) < 0.012 && abs(uv.y - 0.5) > 0.065) return true;
  } else if (mode == 2) {
    // Double slit barrier at x = 0.42
    if (abs(uv.x - 0.42) < 0.012) {
      bool slit1 = abs(uv.y - 0.38) < 0.036;
      bool slit2 = abs(uv.y - 0.62) < 0.036;
      if (!slit1 && !slit2) return true;
    }
  } else if (mode == 5) {
    // Parabolic reflector on the right focusing incoming plane waves
    float dy = uv.y - 0.5;
    float paraX = 0.82 - 1.15 * dy * dy;
    if (abs(uv.x - paraX) < 0.014 && abs(dy) < 0.38) return true;
  }
  return false;
}

void main() {
  if (isBarrier(vUv, uMode)) {
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  vec2 cur = texture(uState, vUv).rg;
  float uC = cur.r;
  float uPrev = cur.g;

  float uL = texture(uState, vUv - vec2(uTexel.x, 0.0)).r;
  float uR = texture(uState, vUv + vec2(uTexel.x, 0.0)).r;
  float uB = texture(uState, vUv - vec2(0.0, uTexel.y)).r;
  float uT = texture(uState, vUv + vec2(0.0, uTexel.y)).r;
  float lap = (uL + uR + uB + uT - 4.0 * uC);

  // Shallow-water refraction step: c^2 drops to 0.42x on right half -> genuine Snell's Law bending!
  float c2 = (uMode == 3 && vUv.x > 0.52) ? 0.14 : 0.34;

  // Absorbing PML sponge border so waves never artificially echo off walls
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float damp = mix(0.86, 0.996, smoothstep(0.0, 0.08, edge));

  float uNext = (2.0 * uC - uPrev + c2 * lap) * damp * uDampMul;

  // Coherent wave exciters
  float drive = sin(uTime * uFreq);
  if (uMode == 0) {
    float d1 = length((vUv - vec2(0.28, 0.36)) * vec2(1.33, 1.0));
    float d2 = length((vUv - vec2(0.28, 0.64)) * vec2(1.33, 1.0));
    if (d1 < 0.018) uNext = drive * 0.85;
    if (d2 < 0.018) uNext = sin(uTime * uFreq + uPhase) * 0.85;
  } else if (uMode == 1 || uMode == 2 || uMode == 3 || uMode == 5) {
    // Plane-wave bar generator on the left
    if (vUv.x > 0.09 && vUv.x < 0.115 && vUv.y > 0.1 && vUv.y < 0.9) {
      uNext = drive * 0.72;
    }
  } else {
    float d0 = length((vUv - vec2(0.5, 0.5)) * vec2(1.33, 1.0));
    if (d0 < 0.02) uNext = drive * 0.9;
  }

  if (uSplash.z > 0.01) {
    float ds = length((vUv - uSplash.xy) * vec2(1.33, 1.0));
    uNext += uSplash.z * exp(-ds * ds * 1800.0);
  }

  uNext = clamp(uNext, -1.5, 1.5);
  outColor = vec4(uNext, uC, 0.0, 1.0);
}`;

const WAVE_DISPLAY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform int uCmap; // 0=rdbu, 1=viridis, 2=inferno
uniform int uMode;

vec3 colormap(float t, int id) {
  t = clamp(t, 0.0, 1.0);
  if (id == 1) {
    // Viridis polynomial approximation
    vec3 c0 = vec3(0.267, 0.005, 0.329);
    vec3 c1 = vec3(0.191, 0.407, 0.556);
    vec3 c2 = vec3(0.208, 0.718, 0.472);
    vec3 c3 = vec3(0.993, 0.906, 0.144);
    if (t < 0.33) return mix(c0, c1, t / 0.33);
    if (t < 0.66) return mix(c1, c2, (t - 0.33) / 0.33);
    return mix(c2, c3, (t - 0.66) / 0.34);
  }
  if (id == 2) {
    // Inferno
    vec3 c0 = vec3(0.001, 0.000, 0.014);
    vec3 c1 = vec3(0.420, 0.094, 0.431);
    vec3 c2 = vec3(0.898, 0.361, 0.188);
    vec3 c3 = vec3(0.988, 0.998, 0.645);
    if (t < 0.33) return mix(c0, c1, t / 0.33);
    if (t < 0.66) return mix(c1, c2, (t - 0.33) / 0.33);
    return mix(c2, c3, (t - 0.66) / 0.34);
  }
  // Calibrated diverging RdBu
  vec3 neg = vec3(0.129, 0.400, 0.675);
  vec3 mid = vec3(0.085, 0.105, 0.135);
  vec3 pos = vec3(0.898, 0.627, 0.141);
  return t < 0.5 ? mix(neg, mid, t * 2.0) : mix(mid, pos, (t - 0.5) * 2.0);
}

void main() {
  // Draw solid metallic slit barrier cleanly
  if (uMode == 1 && abs(vUv.x - 0.42) < 0.012 && abs(vUv.y - 0.5) > 0.065) {
    outColor = vec4(0.32, 0.36, 0.42, 1.0);
    return;
  }
  if (uMode == 2 && abs(vUv.x - 0.42) < 0.012 && abs(vUv.y - 0.38) >= 0.036 && abs(vUv.y - 0.62) >= 0.036) {
    outColor = vec4(0.32, 0.36, 0.42, 1.0);
    return;
  }

  float hC = texture(uState, vUv).r;
  float hL = texture(uState, vUv - vec2(uTexel.x, 0.0)).r;
  float hR = texture(uState, vUv + vec2(uTexel.x, 0.0)).r;
  float hB = texture(uState, vUv - vec2(0.0, uTexel.y)).r;
  float hT = texture(uState, vUv + vec2(0.0, uTexel.y)).r;

  // Optical shadowgraph caustic illumination from water surface curvature
  vec3 normal = normalize(vec3((hL - hR) * 3.8, (hB - hT) * 3.8, 1.0));
  vec3 lightDir = normalize(vec3(-0.35, 0.45, 0.82));
  float spec = pow(max(dot(normal, lightDir), 0.0), 14.0) * 0.24;

  float norm = clamp(hC * 1.15 + 0.5, 0.0, 1.0);
  vec3 col = colormap(norm, uCmap) + vec3(spec);
  if (uMode == 3 && vUv.x > 0.52) {
    col *= vec3(0.92, 0.96, 1.04);
  }
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

class GpuWave2DEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext | null;
  private readonly gridW = 240;
  private readonly gridH = 180;
  private readonly quadBuf: twgl.BufferInfo | null = null;
  private readonly stepProg: twgl.ProgramInfo | null = null;
  private readonly dispProg: twgl.ProgramInfo | null = null;
  private fboA: twgl.FramebufferInfo | null = null;
  private fboB: twgl.FramebufferInfo | null = null;
  private lastModeCode = -1;
  private simT = 0;
  public readonly available: boolean = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 480;
    this.canvas.height = 360;
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    });
    this.gl = gl;
    if (!gl) return;
    const extFloat = gl.getExtension('EXT_color_buffer_float');
    const extHalf = gl.getExtension('EXT_color_buffer_half_float');
    if (!extFloat && !extHalf) return;
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');

    try {
      this.quadBuf = twgl.createBufferInfoFromArrays(gl, {
        position: { numComponents: 2, data: [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1] },
      });
      this.stepProg = twgl.createProgramInfo(gl, [VERT_SRC, FDTD_STEP_FRAG]);
      this.dispProg = twgl.createProgramInfo(gl, [VERT_SRC, WAVE_DISPLAY_FRAG]);
      const makeFbo = () =>
        twgl.createFramebufferInfo(
          gl,
          [
            {
              internalFormat: gl.RGBA16F,
              format: gl.RGBA,
              type: gl.HALF_FLOAT,
              minMag: gl.LINEAR,
              wrap: gl.CLAMP_TO_EDGE,
            },
          ],
          this.gridW,
          this.gridH
        );
      this.fboA = makeFbo();
      this.fboB = makeFbo();
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  private resolveModeCode(params: GpuWaveParams): number {
    if (params.modeOverride === 'parabolic') return 5;
    if (params.modeOverride === 'doubleSlit') return 2;
    if (params.hasRefractionStep) return 3;
    const lbl = params.modeLabel.toLowerCase();
    if (lbl.includes('einzelspalt')) return 1;
    if (lbl.includes('doppelspalt')) return 2;
    if (lbl.includes('zwei') || lbl.includes('interferenz')) return 0;
    return 4;
  }

  private clearFbos(): void {
    const gl = this.gl;
    if (!gl || !this.fboA || !this.fboB) return;
    for (const fbo of [this.fboA, this.fboB]) {
      twgl.bindFramebufferInfo(gl, fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  public stepAndRender(params: GpuWaveParams): HTMLCanvasElement | null {
    const gl = this.gl;
    if (!this.available || !gl || !this.quadBuf || !this.stepProg || !this.dispProg || !this.fboA || !this.fboB) {
      return null;
    }
    const modeCode = this.resolveModeCode(params);
    const dampMul = 1.0 - Math.max(0, Math.min(10, params.damping ?? 0)) * 0.004;
    const phaseRad = params.phaseRad ?? 0;
    const freq = Math.max(4, Math.min(26, 28 / Math.max(1.2, params.wavelength)));
    const texel = [1 / this.gridW, 1 / this.gridH];
    let steps = 4;
    if (modeCode !== this.lastModeCode) {
      this.lastModeCode = modeCode;
      this.clearFbos();
      steps = 80; // Warm up wavefronts across tank immediately
    }

    let readFbo = this.fboA;
    let writeFbo = this.fboB;
    gl.useProgram(this.stepProg.program);
    twgl.setBuffersAndAttributes(gl, this.stepProg, this.quadBuf);
    for (let i = 0; i < steps; i++) {
      this.simT += 0.025;
      twgl.bindFramebufferInfo(gl, writeFbo);
      twgl.setUniforms(this.stepProg, {
        uState: readFbo.attachments[0],
        uTexel: texel,
        uTime: this.simT,
        uFreq: freq,
        uMode: modeCode,
        uPhase: phaseRad,
        uDampMul: dampMul,
        uSplash: i === 0 && params.splash ? [params.splash.x, 1 - params.splash.y, 1.0] : [0, 0, 0],
      });
      twgl.drawBufferInfo(gl, this.quadBuf);
      const tmp = readFbo;
      readFbo = writeFbo;
      writeFbo = tmp;
    }
    this.fboA = readFbo;
    this.fboB = writeFbo;

    const cmapId = params.colormap === 'viridis' ? 1 : params.colormap === 'inferno' ? 2 : 0;
    twgl.bindFramebufferInfo(gl, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.dispProg.program);
    twgl.setBuffersAndAttributes(gl, this.dispProg, this.quadBuf);
    twgl.setUniforms(this.dispProg, {
      uState: readFbo.attachments[0],
      uTexel: texel,
      uCmap: cmapId,
      uMode: modeCode,
    });
    twgl.drawBufferInfo(gl, this.quadBuf);
    return this.canvas;
  }
}

let waveSingleton: GpuWave2DEngine | null = null;

/** Renders one GPU FDTD 2D wave tank frame onto a reusable offscreen canvas, or null if WebGL2 float FBOs are unsupported. */
export function renderGpuWave2D(params: GpuWaveParams): HTMLCanvasElement | null {
  if (!waveSingleton) {
    waveSingleton = new GpuWave2DEngine();
  }
  return waveSingleton.available ? waveSingleton.stepAndRender(params) : null;
}
