import * as twgl from 'twgl.js';

export type GpuFluidObstacle =
  | { kind: 'airfoil'; cxNorm: number; cyNorm: number; chordNorm: number; alphaRad: number; camber: number; windRad: number }
  | { kind: 'cylinder'; cxNorm: number; cyNorm: number; radiusNorm: number; shape: 'cylinder' | 'plate' | 'airfoil' }
  | { kind: 'venturi'; r1Norm: number; r2Norm: number }
  | {
      kind: 'trainSide';
      cwFactor: number;
      vBot?: number;
      vTop?: number;
      vTrack?: number;
      uNose?: number;
      uTail?: number;
      uPan?: number;
      vPanTop?: number;
    }
  | { kind: 'trainTop'; cwFactor: number };

export interface GpuFluidParams {
  obstacle: GpuFluidObstacle;
  /** Flow inflow velocity normalized 0.3 .. 2.2 */
  flowSpeed: number;
  /** Vorticity confinement strength (higher for stall / turbulent Re) */
  vorticity: number;
  /** True when active theme is light (Daylight / Okabe-Ito / Beamer) */
  lightTheme: boolean;
  /** Visualization mode: smoke dye, vorticity curl, flow speed, or Bernoulli pressure */
  visMode?: 'dye' | 'vorticity' | 'speed' | 'pressure';
  /** Simulation key; resets dye/velocity cleanly when switching experiments */
  simKey: string;
}

const VERT_SRC = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const OBSTACLE_FN = `
float obstacleMask(vec2 uv, int obsType, vec4 p0, vec4 p1) {
  if (obsType == 0) {
    // Rotated cambered NACA airfoil
    vec2 rel = uv - p0.xy;
    float ca = cos(p0.w), sa = sin(p0.w);
    vec2 loc = vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca);
    float halfC = max(0.04, p0.z * 0.5);
    float s = (loc.x + halfC) / (2.0 * halfC);
    if (s < 0.0 || s > 1.0) return 0.0;
    float thick = p1.x * 5.0 * halfC * (0.2969 * sqrt(max(s, 0.0001)) - 0.126 * s - 0.3516 * s * s + 0.2843 * s * s * s - 0.1015 * s * s * s * s);
    float camberY = p1.y * 2.0 * halfC * 4.0 * s * (1.0 - s);
    float d = abs(loc.y - camberY) - thick;
    return smoothstep(0.008, -0.004, d);
  }
  if (obsType == 1) {
    // Cylinder, vertical flat plate, or teardrop streamline body
    vec2 rel = uv - p0.xy;
    rel.x *= 1.65;
    if (p1.z > 1.5) {
      // Flat plate perpendicular to flow
      float dx = abs(rel.x) - 0.018;
      float dy = abs(rel.y) - p0.z * 1.45;
      return smoothstep(0.008, -0.004, max(dx, dy));
    }
    if (p1.z > 0.5) {
      // Streamlined teardrop
      float s = (rel.x + p0.z * 1.1) / (p0.z * 2.6);
      if (s < 0.0 || s > 1.0) return 0.0;
      float halfH = p0.z * 0.72 * sqrt(max(s, 0.0001)) * (1.0 - s) * 2.4;
      return smoothstep(0.008, -0.004, abs(rel.y) - halfH);
    }
    return smoothstep(0.008, -0.004, length(rel) - p0.z);
  }
  if (obsType == 3) {
    if (p0.y > 0.01) {
      float vBot = p0.y;
      float vTopBase = p0.z;
      float vTrack = p0.w;
      float uPan = p1.x;
      float vPanTop = p1.y;
      float uNose = p1.z;
      float uTail = p1.w;
      if (uv.y < max(0.02, vTrack * 0.6)) return 1.0;
      if (uv.x < uNose || uv.x > uTail) return 0.0;
      float noseEnv = pow(clamp((uv.x - uNose) / 0.085, 0.0, 1.0), 0.55);
      float tailEnv = pow(clamp((uTail - uv.x) / 0.085, 0.0, 1.0), 0.55);
      float env = min(noseEnv, tailEnv);
      float vTop = vBot + (vTopBase - vBot) * env;
      if (vPanTop > vTopBase && abs(uv.x - uPan) < 0.012) {
        vTop = max(vTop, vPanTop);
      }
      return smoothstep(0.006, -0.004, max(vBot - uv.y, uv.y - vTop));
    }
    // 1:1 ICE 3 longitudinal side cross-section (x in [-26, +12.5], y in [0.16, 7.2])
    if (uv.y < 0.03) return 1.0;
    if (uv.x < 0.127 || uv.x > 0.888) return 0.0;
    float noseEnv = pow(clamp((uv.x - 0.127) / 0.167, 0.0, 1.0), 0.58);
    float vTop = 0.11 + 0.424 * noseEnv;
    if (uv.x > 0.645 && uv.x < 0.675) vTop = max(vTop, 0.646);
    float vBot = 0.088;
    return smoothstep(0.006, -0.004, max(vBot - uv.y, uv.y - vTop));
  }
  if (obsType == 4) {
    // 1:1 ICE 3 horizontal top cross-section
    if (uv.x < 0.127 || uv.x > 0.888) return 0.0;
    float noseEnv = pow(clamp((uv.x - 0.127) / 0.167, 0.0, 1.0), 0.58);
    float halfW = 0.142 * noseEnv;
    return smoothstep(0.006, -0.004, abs(uv.y - 0.5) - halfW);
  }
  // Venturi constricted pipe walls
  float squeeze = exp(-pow((uv.x - 0.5) * 4.2, 2.0));
  float halfH = mix(p0.x, p0.y, squeeze);
  float distWall = abs(uv.y - 0.5) - halfH;
  return smoothstep(-0.004, 0.01, distWall);
}
`;

const ADVECT_VEL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform vec2 uTexel;
uniform float uDt;
uniform vec2 uInflow;
uniform int uObsType;
uniform vec4 uP0;
uniform vec4 uP1;
${OBSTACLE_FN}
void main() {
  float obs = obstacleMask(vUv, uObsType, uP0, uP1);
  if (obs > 0.5) {
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  if (vUv.x < uTexel.x * 3.0) {
    outColor = vec4(uInflow, 0.0, 1.0);
    return;
  }
  vec2 v = texture(uVel, vUv).xy;
  vec2 prevUv = clamp(vUv - uDt * v * vec2(1.0, 1.65), vec2(0.002), vec2(0.998));
  vec2 adv = texture(uVel, prevUv).xy * 0.9985;
  // Soft top/bottom free-slip walls
  if (vUv.y < uTexel.y * 2.0 || vUv.y > 1.0 - uTexel.y * 2.0) adv.y *= 0.2;
  outColor = vec4(adv, 0.0, 1.0);
}`;

const CURL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
  float curl = 0.5 * ((R - L) - (T - B));
  outColor = vec4(curl, 0.0, 0.0, 1.0);
}`;

const VORTICITY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float uDt;
uniform float uVorticity;
uniform int uObsType;
uniform vec4 uP0;
uniform vec4 uP1;
${OBSTACLE_FN}
void main() {
  if (obstacleMask(vUv, uObsType, uP0, uP1) > 0.5) {
    outColor = vec4(0.0);
    return;
  }
  float L = abs(texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x);
  float R = abs(texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x);
  float B = abs(texture(uCurl, vUv - vec2(0.0, uTexel.y)).x);
  float T = abs(texture(uCurl, vUv + vec2(0.0, uTexel.y)).x);
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(T - B, L - R);
  force /= length(force) + 0.0001;
  force *= uVorticity * C;
  vec2 vel = texture(uVel, vUv).xy + force * uDt;
  vel = clamp(vel, vec2(-2.6), vec2(2.6));
  outColor = vec4(vel, 0.0, 1.0);
}`;

const DIV_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;
  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  float div = 0.5 * ((R - L) + (T - B));
  outColor = vec4(div, 0.0, 0.0, 1.0);
}`;

const PRESSURE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uPressure;
uniform sampler2D uDiv;
uniform vec2 uTexel;
void main() {
  if (vUv.x > 1.0 - uTexel.x * 2.0) {
    outColor = vec4(0.0);
    return;
  }
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float div = texture(uDiv, vUv).x;
  float p = (L + R + B + T - div) * 0.25;
  outColor = vec4(p, 0.0, 0.0, 1.0);
}`;

const GRAD_SUB_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform sampler2D uPressure;
uniform vec2 uTexel;
uniform vec2 uInflow;
uniform int uObsType;
uniform vec4 uP0;
uniform vec4 uP1;
${OBSTACLE_FN}
void main() {
  if (obstacleMask(vUv, uObsType, uP0, uP1) > 0.5) {
    outColor = vec4(0.0);
    return;
  }
  if (vUv.x < uTexel.x * 3.0) {
    outColor = vec4(uInflow, 0.0, 1.0);
    return;
  }
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  vec2 v = texture(uVel, vUv).xy - 0.5 * vec2(R - L, T - B);
  outColor = vec4(v, 0.0, 1.0);
}`;

const ADVECT_DYE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform sampler2D uDye;
uniform vec2 uTexel;
uniform float uDt;
uniform float uTime;
uniform int uObsType;
uniform vec4 uP0;
uniform vec4 uP1;
${OBSTACLE_FN}
void main() {
  float obs = obstacleMask(vUv, uObsType, uP0, uP1);
  if (obs > 0.5) {
    outColor = vec4(0.0);
    return;
  }
  vec2 v = texture(uVel, vUv).xy;
  vec2 prevUv = clamp(vUv - uDt * v * vec2(1.0, 1.65), vec2(0.002), vec2(0.998));
  float dye = texture(uDye, prevUv).x * 0.994;
  // Wind-tunnel smoke rake nozzles on the left edge (9 crisp horizontal laminar ribbons!)
  if (vUv.x < uTexel.x * 5.0) {
    float band = fract(vUv.y * 9.0 + 0.5);
    float ribbon = smoothstep(0.18, 0.05, abs(band - 0.5));
    float pulse = 0.72 + 0.28 * sin(uTime * 6.0);
    dye = max(dye, ribbon * pulse);
  }
  outColor = vec4(dye, 0.0, 0.0, 1.0);
}`;

const DISPLAY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVel;
uniform sampler2D uPressure;
uniform sampler2D uDye;
uniform sampler2D uCurl;
uniform float uLight;
uniform int uObsType;
uniform int uVisMode;
uniform vec4 uP0;
uniform vec4 uP1;
${OBSTACLE_FN}
void main() {
  float obs = obstacleMask(vUv, uObsType, uP0, uP1);
  vec2 v = texture(uVel, vUv).xy;
  float speed = length(v);
  float p = clamp(texture(uPressure, vUv).x * 2.8, -1.0, 1.0);
  float dye = clamp(texture(uDye, vUv).x, 0.0, 1.0);
  float curl = abs(texture(uCurl, vUv).x);

  // Subtle scientific background + Bernoulli pressure field tint (blue low-p suction, amber high-p stagnation)
  vec3 bgDark = vec3(0.035, 0.039, 0.047);
  vec3 bgLight = vec3(0.957, 0.957, 0.945);
  vec3 bg = mix(bgDark, bgLight, uLight);

  vec3 lowP = uLight > 0.5 ? vec3(0.10, 0.45, 0.75) : vec3(0.22, 0.62, 0.92);
  vec3 highP = uLight > 0.5 ? vec3(0.82, 0.42, 0.08) : vec3(0.90, 0.60, 0.16);
  vec3 pCol = p >= 0.0 ? highP : lowP;
  vec3 col = mix(bg, pCol, clamp(abs(p) * 0.24, 0.0, 0.24));

  // Vorticity eddy tint (subtle red-amber shear highlight in turbulent wake)
  vec3 vortCol = vec3(0.88, 0.32, 0.39);
  col = mix(col, vortCol, clamp(curl * 0.22, 0.0, 0.22));

  // Crisp wind-tunnel smoke filaments brightened by local flow speed
  vec3 smokeCol = uLight > 0.5
    ? mix(vec3(0.12, 0.38, 0.62), vec3(0.06, 0.14, 0.24), clamp(speed * 0.6, 0.0, 1.0))
    : mix(vec3(0.55, 0.78, 0.96), vec3(0.95, 0.98, 1.0), clamp(speed * 0.6, 0.0, 1.0));
  if (uVisMode == 1) {
    col = mix(bg, vortCol, clamp(curl * 0.95, 0.0, 0.92));
  } else if (uVisMode == 2) {
    vec3 speedCol = mix(vec3(0.10, 0.36, 0.68), vec3(0.94, 0.64, 0.16), clamp(speed * 0.55, 0.0, 1.0));
    col = mix(bg, speedCol, clamp(speed * 0.72, 0.08, 0.9));
  } else if (uVisMode == 3) {
    col = mix(bg, pCol, clamp(abs(p) * 0.88, 0.05, 0.9));
  } else {
    col = mix(col, smokeCol, dye * (uLight > 0.5 ? 0.38 : 0.44));
  }

  // Clean dark-steel/obsidian obstacle fill (subtle, exact contour drawn crisp in Canvas 2D on top)
  if (obs > 0.5) {
    col = uLight > 0.5 ? vec3(0.22, 0.25, 0.30) : vec3(0.12, 0.14, 0.17);
  }
  outColor = vec4(col, 1.0);
}`;

interface PingPong {
  read: twgl.FramebufferInfo;
  write: twgl.FramebufferInfo;
  swap: () => void;
}

class GpuFluid2DEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext | null;
  private readonly simW = 208;
  private readonly simH = 124;
  private readonly quadBuf: twgl.BufferInfo | null = null;
  private readonly progs: Record<string, twgl.ProgramInfo> = {};
  private velPP: PingPong | null = null;
  private dyePP: PingPong | null = null;
  private pressPP: PingPong | null = null;
  private curlFbo: twgl.FramebufferInfo | null = null;
  private divFbo: twgl.FramebufferInfo | null = null;
  private lastSimKey = '';
  private simTime = 0;
  public readonly available: boolean = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 416;
    this.canvas.height = 248;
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
      this.progs = {
        advVel: twgl.createProgramInfo(gl, [VERT_SRC, ADVECT_VEL_FRAG]),
        curl: twgl.createProgramInfo(gl, [VERT_SRC, CURL_FRAG]),
        vort: twgl.createProgramInfo(gl, [VERT_SRC, VORTICITY_FRAG]),
        div: twgl.createProgramInfo(gl, [VERT_SRC, DIV_FRAG]),
        press: twgl.createProgramInfo(gl, [VERT_SRC, PRESSURE_FRAG]),
        grad: twgl.createProgramInfo(gl, [VERT_SRC, GRAD_SUB_FRAG]),
        advDye: twgl.createProgramInfo(gl, [VERT_SRC, ADVECT_DYE_FRAG]),
        disp: twgl.createProgramInfo(gl, [VERT_SRC, DISPLAY_FRAG]),
      };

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
          this.simW,
          this.simH
        );
      const makePP = (): PingPong => {
        const pp: PingPong = {
          read: makeFbo(),
          write: makeFbo(),
          swap() {
            const tmp = pp.read;
            pp.read = pp.write;
            pp.write = tmp;
          },
        };
        return pp;
      };

      this.velPP = makePP();
      this.dyePP = makePP();
      this.pressPP = makePP();
      this.curlFbo = makeFbo();
      this.divFbo = makeFbo();
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  private clearAll(): void {
    const gl = this.gl;
    if (!gl || !this.velPP || !this.dyePP || !this.pressPP) return;
    for (const fbo of [
      this.velPP.read,
      this.velPP.write,
      this.dyePP.read,
      this.dyePP.write,
      this.pressPP.read,
      this.pressPP.write,
    ]) {
      twgl.bindFramebufferInfo(gl, fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  private runPass(progName: string, target: twgl.FramebufferInfo | null, uniforms: Record<string, unknown>): void {
    const gl = this.gl;
    if (!gl || !this.quadBuf) return;
    const prog = this.progs[progName];
    if (!prog) return;
    twgl.bindFramebufferInfo(gl, target);
    if (!target) {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    gl.useProgram(prog.program);
    twgl.setBuffersAndAttributes(gl, prog, this.quadBuf);
    twgl.setUniforms(prog, uniforms);
    twgl.drawBufferInfo(gl, this.quadBuf);
  }

  public stepAndRender(params: GpuFluidParams): HTMLCanvasElement | null {
    if (!this.available || !this.velPP || !this.dyePP || !this.pressPP || !this.curlFbo || !this.divFbo) {
      return null;
    }

    if (params.simKey !== this.lastSimKey) {
      this.lastSimKey = params.simKey;
      this.clearAll();
      // Warm up 26 fast steps so smoke ribbons immediately stream across the tunnel!
      this.advanceSteps(params, 26);
    } else {
      this.advanceSteps(params, 2);
    }

    const { obsType, p0, p1 } = this.packObstacle(params.obstacle);
    const visModeIdx =
      params.visMode === 'vorticity'
        ? 1
        : params.visMode === 'speed'
          ? 2
          : params.visMode === 'pressure'
            ? 3
            : 0;
    this.runPass('disp', null, {
      uVel: this.velPP.read.attachments[0],
      uPressure: this.pressPP.read.attachments[0],
      uDye: this.dyePP.read.attachments[0],
      uCurl: this.curlFbo.attachments[0],
      uLight: params.lightTheme ? 1.0 : 0.0,
      uObsType: obsType,
      uVisMode: visModeIdx,
      uP0: p0,
      uP1: p1,
    });
    return this.canvas;
  }

  private packObstacle(obs: GpuFluidObstacle): { obsType: number; p0: number[]; p1: number[] } {
    if (obs.kind === 'airfoil') {
      return {
        obsType: 0,
        p0: [obs.cxNorm, 1 - obs.cyNorm, obs.chordNorm, obs.alphaRad],
        p1: [0.13, obs.camber, 0, 0],
      };
    }
    if (obs.kind === 'cylinder') {
      const shapeCode = obs.shape === 'plate' ? 2 : obs.shape === 'airfoil' ? 1 : 0;
      return {
        obsType: 1,
        p0: [obs.cxNorm, 1 - obs.cyNorm, obs.radiusNorm, 0],
        p1: [0, 0, shapeCode, 0],
      };
    }
    if (obs.kind === 'trainSide') {
      return {
        obsType: 3,
        p0: [obs.cwFactor, obs.vBot ?? 0, obs.vTop ?? 0, obs.vTrack ?? 0],
        p1: [obs.uPan ?? 0, obs.vPanTop ?? 0, obs.uNose ?? 0.127, obs.uTail ?? 0.888],
      };
    }
    if (obs.kind === 'trainTop') {
      return { obsType: 4, p0: [obs.cwFactor, 0, 0, 0], p1: [0, 0, 0, 0] };
    }
    return {
      obsType: 2,
      p0: [obs.r1Norm, obs.r2Norm, 0, 0],
      p1: [0, 0, 0, 0],
    };
  }

  private advanceSteps(params: GpuFluidParams, count: number): void {
    if (!this.velPP || !this.dyePP || !this.pressPP || !this.curlFbo || !this.divFbo) return;
    const texel = [1 / this.simW, 1 / this.simH];
    const dt = 0.016;
    const { obsType, p0, p1 } = this.packObstacle(params.obstacle);
    const windRad = params.obstacle.kind === 'airfoil' ? params.obstacle.windRad : 0;
    const inflow = [
      Math.cos(windRad) * params.flowSpeed,
      -Math.sin(windRad) * params.flowSpeed,
    ];

    for (let s = 0; s < count; s++) {
      this.simTime += dt;
      this.runPass('advVel', this.velPP.write, {
        uVel: this.velPP.read.attachments[0],
        uTexel: texel,
        uDt: dt,
        uInflow: inflow,
        uObsType: obsType,
        uP0: p0,
        uP1: p1,
      });
      this.velPP.swap();

      this.runPass('curl', this.curlFbo, {
        uVel: this.velPP.read.attachments[0],
        uTexel: texel,
      });

      this.runPass('vort', this.velPP.write, {
        uVel: this.velPP.read.attachments[0],
        uCurl: this.curlFbo.attachments[0],
        uTexel: texel,
        uDt: dt,
        uVorticity: params.vorticity,
        uObsType: obsType,
        uP0: p0,
        uP1: p1,
      });
      this.velPP.swap();

      this.runPass('div', this.divFbo, {
        uVel: this.velPP.read.attachments[0],
        uTexel: texel,
      });

      for (let it = 0; it < 12; it++) {
        this.runPass('press', this.pressPP.write, {
          uPressure: this.pressPP.read.attachments[0],
          uDiv: this.divFbo.attachments[0],
          uTexel: texel,
        });
        this.pressPP.swap();
      }

      this.runPass('grad', this.velPP.write, {
        uVel: this.velPP.read.attachments[0],
        uPressure: this.pressPP.read.attachments[0],
        uTexel: texel,
        uInflow: inflow,
        uObsType: obsType,
        uP0: p0,
        uP1: p1,
      });
      this.velPP.swap();

      this.runPass('advDye', this.dyePP.write, {
        uVel: this.velPP.read.attachments[0],
        uDye: this.dyePP.read.attachments[0],
        uTexel: texel,
        uDt: dt,
        uTime: this.simTime,
        uObsType: obsType,
        uP0: p0,
        uP1: p1,
      });
      this.dyePP.swap();
    }
  }
}

let singleton: GpuFluid2DEngine | null = null;

/** Renders one GPU Navier-Stokes fluid frame onto a reusable offscreen canvas, or null if WebGL2 float FBOs are unsupported. */
export function renderGpuFluid2D(params: GpuFluidParams): HTMLCanvasElement | null {
  if (!singleton) {
    singleton = new GpuFluid2DEngine();
  }
  return singleton.available ? singleton.stepAndRender(params) : null;
}
