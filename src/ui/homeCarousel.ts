import { mountHomeHeroAnimation, renderHomeHeroInstrumentSvg } from './anatomy/domainInstruments';

export interface ShowcaseSlideSpec {
  id: string;
  experimentId: string;
  indexCode: string;
  title: string;
  category: string;
  initialReadout: string;
  renderSvg: () => string;
  mountAnim: (plateEl: HTMLElement) => () => void;
}

function renderAirfoilShowcaseSvg(): string {
  // Precision technical wind-tunnel plate (NACA-2412 airfoil + Bernoulli streamlines + F_A / F_W)
  const streamlines = [56, 86, 116, 146, 184, 214, 244]
    .map((y, idx) => {
      const above = y < 160;
      const liftBend = above ? -22 * Math.exp(-Math.abs(y - 135) / 55) : 10 * Math.exp(-Math.abs(y - 180) / 55);
      const yMid = y + liftBend;
      const yWake = y + (above ? -5 : 4);
      const tone = idx === 2 || idx === 3 ? 'blue' : 'lo';
      return `<path class="iso-line hero-wind-stream" data-tone="${tone}" data-flow="" d="M 32 ${y} C 130 ${y}, 178 ${yMid.toFixed(1)}, 248 ${yMid.toFixed(1)} C 325 ${yMid.toFixed(1)}, 395 ${yWake.toFixed(1)}, 508 ${yWake.toFixed(1)}" style="stroke-width:${idx === 2 || idx === 3 ? 1.35 : 0.95}px"/>`;
    })
    .join('');

  return `<svg class="iso-hero-svg" viewBox="0 0 540 310" fill="none" role="img" aria-label="GPU-Windkanal mit NACA-Flügelprofil und Strömungslinien">
    <rect x="24" y="34" width="492" height="236" rx="3" class="iso-line" data-tone="faint" style="stroke-width:0.9px"/>
    <line x1="24" y1="156" x2="516" y2="156" class="iso-line" data-tone="faint" stroke-dasharray="3 4"/>
    <line x1="244" y1="34" x2="244" y2="270" class="iso-line" data-tone="faint" stroke-dasharray="3 4"/>
    ${streamlines}
    <g id="hero-airfoil-group" transform="translate(248, 156) rotate(-8)">
      <path d="M -86 2 C -68 -20, -10 -24, 92 2 C 18 14, -52 14, -86 2 Z" class="iso-solid-top" data-tone="hi" style="stroke:var(--anatomy-strong);stroke-width:1.4px"/>
      <line x1="-86" y1="2" x2="92" y2="2" class="iso-line" data-tone="mid" stroke-dasharray="4 3"/>
      <circle cx="-26" cy="0" r="3" class="iso-hero-spot"/>
    </g>
    <g id="hero-airfoil-vecs">
      <line id="hero-lift-line" x1="224" y1="154" x2="224" y2="74" class="iso-line" data-tone="lit" style="stroke-width:2px"/>
      <polygon id="hero-lift-head" points="224,66 219,77 229,77" fill="var(--accent-forceEl)"/>
      <line id="hero-drag-line" x1="224" y1="154" x2="288" y2="154" class="iso-line" data-tone="red" style="stroke-width:1.6px"/>
      <polygon points="294,154 284,150 284,158" fill="var(--accent-lorentz)"/>
    </g>
    <text x="234" y="82" class="iso-label" data-tone="lit" font-size="11">F_A</text>
    <text x="298" y="158" class="iso-label" data-tone="red" font-size="11">F_W</text>
    <text x="38" y="50" class="iso-label" data-tone="mid" font-size="10">NACA-2412 · Navier-Stokes 2D</text>
  </svg>`;
}

function mountAirfoilShowcaseAnim(plateEl: HTMLElement): () => void {
  const foil = plateEl.querySelector('#hero-airfoil-group') as SVGGElement | null;
  const liftLine = plateEl.querySelector('#hero-lift-line') as SVGLineElement | null;
  const liftHead = plateEl.querySelector('#hero-lift-head') as SVGPolygonElement | null;
  const readout = plateEl.querySelector('#hero-iso-readout') as HTMLElement | null;
  if (!foil || !liftLine || !liftHead) return () => {};

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) return () => {};

  let rafId = 0;
  let targetAoA = 8.4;
  let curAoA = 8.4;
  let hovering = false;
  const start = performance.now();

  const onMove = (e: PointerEvent) => {
    const r = plateEl.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    hovering = true;
    targetAoA = 16 - u * 18;
  };
  const onLeave = () => {
    hovering = false;
  };
  plateEl.addEventListener('pointermove', onMove, { passive: true });
  plateEl.addEventListener('pointerleave', onLeave, { passive: true });

  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (!plateEl.isConnected) return;
    if (!hovering) {
      targetAoA = 7.5 + 5.2 * Math.sin(((now - start) / 1000) * 0.7);
    }
    curAoA += (targetAoA - curAoA) * 0.1;
    foil.setAttribute('transform', `translate(248, 156) rotate(${(-curAoA).toFixed(2)})`);
    const cl = Math.max(-0.2, Math.min(1.55, 0.24 + 0.105 * curAoA));
    const liftLen = Math.max(24, Math.min(92, 26 + cl * 54));
    const yTip = 154 - liftLen;
    liftLine.setAttribute('y2', (yTip + 6).toFixed(1));
    liftHead.setAttribute('points', `224,${yTip.toFixed(1)} 219,${(yTip + 11).toFixed(1)} 229,${(yTip + 11).toFixed(1)}`);
    if (readout) {
      readout.textContent = `α = ${curAoA.toFixed(1).replace('.', ',')}° · c_A = ${cl.toFixed(2).replace('.', ',')} · v = 54 m/s`;
    }
  };
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    plateEl.removeEventListener('pointermove', onMove);
    plateEl.removeEventListener('pointerleave', onLeave);
  };
}

function renderWaveShowcaseSvg(): string {
  const ringsA = [1, 2, 3, 4, 5, 6]
    .map(
      (i) =>
        `<circle class="iso-line hero-wave-ring-a" data-idx="${i}" data-tone="blue" cx="152" cy="120" r="${i * 34}" style="stroke-width:1.15px"/>`
    )
    .join('');
  const ringsB = [1, 2, 3, 4, 5, 6]
    .map(
      (i) =>
        `<circle class="iso-line hero-wave-ring-b" data-idx="${i}" data-tone="lit" cx="152" cy="192" r="${i * 34}" style="stroke-width:1.15px"/>`
    )
    .join('');

  // Analytical double-slit intensity trace on right detector bar
  const intPts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const f = i / 60;
    const y = 38 + f * 234;
    const dy = (f - 0.5) * 6.4;
    const env = Math.abs(dy) < 1e-4 ? 1 : Math.pow(Math.sin(dy * 0.75) / (dy * 0.75), 2);
    const cos2 = Math.pow(Math.cos(dy * 2.4), 2);
    const x = 446 + env * cos2 * 56;
    intPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return `<svg class="iso-hero-svg" viewBox="0 0 540 310" fill="none" role="img" aria-label="Wellenwanne mit Doppelspalt-Interferenz und Intensitätsprofil">
    <defs>
      <clipPath id="hero-wave-clip"><rect x="152" y="34" width="286" height="242"/></clipPath>
    </defs>
    <rect x="24" y="34" width="492" height="242" rx="3" class="iso-line" data-tone="faint" style="stroke-width:0.9px"/>
    <line x1="60" y1="34" x2="60" y2="276" class="iso-line" data-tone="blue" style="stroke-width:1.2px"/>
    <line x1="94" y1="34" x2="94" y2="276" class="iso-line" data-tone="blue" style="stroke-width:1.2px"/>
    <line x1="128" y1="34" x2="128" y2="276" class="iso-line" data-tone="blue" style="stroke-width:1.2px"/>
    <g clip-path="url(#hero-wave-clip)">
      ${ringsA}
      ${ringsB}
    </g>
    <rect x="148" y="34" width="8" height="74" fill="var(--anatomy-strong)"/>
    <rect x="148" y="132" width="8" height="48" fill="var(--anatomy-strong)"/>
    <rect x="148" y="204" width="8" height="72" fill="var(--anatomy-strong)"/>
    <line x1="444" y1="34" x2="444" y2="276" class="iso-line" data-tone="mid" style="stroke-width:1.2px"/>
    <polyline points="${intPts.join(' ')}" class="iso-line" data-tone="lit" style="stroke-width:1.6px"/>
    <circle cx="152" cy="120" r="3" class="iso-hero-spot"/>
    <circle cx="152" cy="192" r="3" class="iso-hero-spot"/>
    <text x="450" y="50" class="iso-label" data-tone="lit" font-size="10">I(y)</text>
    <text x="36" y="50" class="iso-label" data-tone="mid" font-size="10">FDTD 2D · Doppelspalt</text>
  </svg>`;
}

function mountWaveShowcaseAnim(plateEl: HTMLElement): () => void {
  const ringsA = Array.from(plateEl.querySelectorAll<SVGCircleElement>('.hero-wave-ring-a'));
  const ringsB = Array.from(plateEl.querySelectorAll<SVGCircleElement>('.hero-wave-ring-b'));
  const readout = plateEl.querySelector('#hero-iso-readout') as HTMLElement | null;
  if (ringsA.length === 0) return () => {};
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) return () => {};

  let rafId = 0;
  const start = performance.now();
  const lambdaPx = 38;
  const maxR = ringsA.length * lambdaPx;

  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (!plateEl.isConnected) return;
    const t = Math.max(0, (now - start) / 1000);
    const phase = (t * 28) % lambdaPx;
    for (let i = 0; i < ringsA.length; i++) {
      const r = Math.max(0.5, phase + i * lambdaPx);
      const op = Math.max(0.08, 0.85 * (1 - r / maxR));
      ringsA[i].setAttribute('r', r.toFixed(1));
      ringsA[i].setAttribute('stroke-opacity', op.toFixed(2));
      ringsB[i]?.setAttribute('r', r.toFixed(1));
      ringsB[i]?.setAttribute('stroke-opacity', op.toFixed(2));
    }
    if (readout) {
      const phi = (((t * 1.6) % 2) * Math.PI).toFixed(2).replace('.', ',');
      readout.textContent = `λ = 1,8 cm · d = 5,0 cm · φ = ${phi} rad`;
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

function renderCloudChamberShowcaseSvg(): string {
  // Pair production γ -> e- + e+ inside B-field with sweeping brass curvature caliper
  return `<svg class="iso-hero-svg" viewBox="0 0 540 310" fill="none" role="img" aria-label="Nebelkammer mit Paarbildung und Krümmungs-Messzirkel">
    <rect x="24" y="34" width="492" height="236" rx="3" class="iso-line" data-tone="faint" style="stroke-width:0.9px"/>
    <line x1="24" y1="154" x2="516" y2="154" class="iso-line" data-tone="faint" stroke-dasharray="3 4"/>
    <line x1="168" y1="34" x2="168" y2="270" class="iso-line" data-tone="faint" stroke-dasharray="3 4"/>
    <path d="M 48 154 L 168 154" class="iso-line" data-tone="mid" stroke-dasharray="5 4" style="stroke-width:1.2px"/>
    <path d="M 168 154 C 216 154, 256 124, 258 84 C 260 52, 232 42, 206 54" class="iso-line" data-tone="blue" data-flow="" style="stroke-width:2px"/>
    <path d="M 168 154 C 224 154, 274 184, 286 226 C 294 252, 266 264, 238 250" class="iso-line" data-tone="red" data-flow="" style="stroke-width:2px"/>
    <circle cx="168" cy="154" r="3.4" class="iso-hero-spot"/>
    <g id="hero-caliper-group">
      <circle id="hero-caliper-circle" cx="212" cy="100" r="56" class="iso-line" data-tone="lit" stroke-dasharray="5 4" style="stroke-width:1.4px"/>
      <line id="hero-caliper-rad" x1="212" y1="100" x2="251.6" y2="139.6" class="iso-line" data-tone="lit" style="stroke-width:1.2px"/>
      <circle cx="212" cy="100" r="3" fill="var(--accent-forceEl)"/>
    </g>
    <text x="58" y="145" class="iso-label" data-tone="mid" font-size="10">γ-Photon</text>
    <text x="270" y="76" class="iso-label" data-tone="blue" font-size="11">e⁻</text>
    <text x="298" y="226" class="iso-label" data-tone="red" font-size="11">e⁺</text>
    <text x="412" y="54" class="iso-label" data-tone="mid" font-size="10">B ⊗ = 0,80 T</text>
  </svg>`;
}

function mountCloudShowcaseAnim(plateEl: HTMLElement): () => void {
  const circle = plateEl.querySelector('#hero-caliper-circle') as SVGCircleElement | null;
  const radLine = plateEl.querySelector('#hero-caliper-rad') as SVGLineElement | null;
  const readout = plateEl.querySelector('#hero-iso-readout') as HTMLElement | null;
  if (!circle || !radLine) return () => {};
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) return () => {};

  let rafId = 0;
  const start = performance.now();
  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (!plateEl.isConnected) return;
    const t = Math.max(0, (now - start) / 1000);
    const rPx = 56 + 10 * Math.sin(t * 0.9);
    const rCm = (rPx / 56) * 7.4;
    const pMeV = 0.8 * rCm * 3.0;
    circle.setAttribute('r', rPx.toFixed(1));
    radLine.setAttribute('x2', (212 + rPx * Math.SQRT1_2).toFixed(1));
    radLine.setAttribute('y2', (100 + rPx * Math.SQRT1_2).toFixed(1));
    if (readout) {
      readout.textContent = `B = 0,80 T · r = ${rCm.toFixed(1).replace('.', ',')} cm · p = ${pMeV.toFixed(1).replace('.', ',')} MeV/c`;
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

function renderLigoShowcaseSvg(): string {
  // LIGO Michelson interferometer arms + GW150914 chirp waveform trace
  return `<svg class="iso-hero-svg" viewBox="0 0 540 310" fill="none" role="img" aria-label="LIGO-Laserinterferometer mit GW150914-Chirp-Signal">
    <rect x="24" y="34" width="492" height="236" rx="3" class="iso-line" data-tone="faint" style="stroke-width:0.9px"/>
    <line x1="112" y1="168" x2="174" y2="168" class="iso-line" data-tone="red" style="stroke-width:1.8px"/>
    <line id="hero-ligo-arm-x" x1="174" y1="168" x2="344" y2="168" class="iso-line" data-tone="lit" style="stroke-width:1.9px"/>
    <line id="hero-ligo-arm-y" x1="174" y1="168" x2="174" y2="58" class="iso-line" data-tone="blue" style="stroke-width:1.9px"/>
    <line x1="174" y1="168" x2="174" y2="218" class="iso-line" data-tone="mid" style="stroke-width:1.4px"/>
    <line x1="162" y1="180" x2="186" y2="156" class="iso-line" data-tone="hi" style="stroke-width:2.2px"/>
    <rect id="hero-ligo-mir-x" x="344" y="152" width="7" height="32" fill="var(--anatomy-strong)"/>
    <rect id="hero-ligo-mir-y" x="158" y="51" width="32" height="7" fill="var(--anatomy-strong)"/>
    <rect x="82" y="158" width="30" height="20" rx="2" class="iso-line" data-tone="hi" style="stroke-width:1.3px"/>
    <rect x="160" y="218" width="28" height="14" rx="2" class="iso-line" data-tone="lit" style="stroke-width:1.2px"/>
    <rect x="236" y="206" width="264" height="52" rx="2" class="iso-line" data-tone="faint" style="stroke-width:0.9px"/>
    <path id="hero-ligo-chirp" class="iso-line" data-tone="lit" d="M 244 232 L 492 232" style="stroke-width:1.4px"/>
    <text x="184" y="68" class="iso-label" data-tone="blue" font-size="10">Arm Y (4 km)</text>
    <text x="272" y="158" class="iso-label" data-tone="lit" font-size="10">Arm X (4 km)</text>
    <text x="244" y="218" class="iso-label" data-tone="mid" font-size="9">GW150914 Strain h(t)</text>
  </svg>`;
}

function mountLigoShowcaseAnim(plateEl: HTMLElement): () => void {
  const armX = plateEl.querySelector('#hero-ligo-arm-x') as SVGLineElement | null;
  const armY = plateEl.querySelector('#hero-ligo-arm-y') as SVGLineElement | null;
  const mirX = plateEl.querySelector('#hero-ligo-mir-x') as SVGRectElement | null;
  const mirY = plateEl.querySelector('#hero-ligo-mir-y') as SVGRectElement | null;
  const chirp = plateEl.querySelector('#hero-ligo-chirp') as SVGPathElement | null;
  const readout = plateEl.querySelector('#hero-iso-readout') as HTMLElement | null;
  if (!armX || !armY || !mirX || !mirY || !chirp) return () => {};
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) return () => {};

  let rafId = 0;
  const start = performance.now();
  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (!plateEl.isConnected) return;
    const t = Math.max(0, (now - start) / 1000) % 4.5;
    const frac = Math.max(0, t / 4.5);
    const env = frac < 0.82 ? Math.pow(frac / 0.82, 2.2) : Math.exp(-(frac - 0.82) * 18);
    const freqHz = 35 + env * 215;
    const strain = Math.sin(t * (6 + frac * 22)) * env;
    const dx = strain * 10;

    armX.setAttribute('x2', (344 + dx).toFixed(1));
    mirX.setAttribute('x', (344 + dx).toFixed(1));
    armY.setAttribute('y2', (58 + dx).toFixed(1));
    mirY.setAttribute('y', (51 + dx).toFixed(1));

    const pts: string[] = [];
    for (let i = 0; i <= 64; i++) {
      const u = i / 64;
      const e = u < 0.8 ? Math.pow(u / 0.8, 2.3) : Math.exp(-(u - 0.8) * 16);
      const y = 232 - Math.sin(u * u * 44 - t * 6) * e * 18;
      const x = 244 + u * 248;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    chirp.setAttribute('d', pts.join(' '));
    if (readout) {
      readout.textContent = `f = ${freqHz.toFixed(0)} Hz · h = ${(env * 1.1).toFixed(2).replace('.', ',')}×10⁻²¹`;
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}

export const HOME_SHOWCASE_SLIDES: ShowcaseSlideSpec[] = [
  {
    id: 'braun',
    experimentId: 'em-braun',
    indexCode: '01',
    title: 'Elektronenablenkröhre',
    category: '3D · Elektrizitätslehre',
    initialReadout: 'U = +186 V · y = +2,14 cm',
    renderSvg: renderHomeHeroInstrumentSvg,
    mountAnim: mountHomeHeroAnimation,
  },
  {
    id: 'airfoil',
    experimentId: 'aero-airfoil',
    indexCode: '02',
    title: 'GPU-Windkanal · NACA',
    category: 'GPU-2D · Aerodynamik',
    initialReadout: 'α = 8,4° · c_A = 1,08 · v = 54 m/s',
    renderSvg: renderAirfoilShowcaseSvg,
    mountAnim: mountAirfoilShowcaseAnim,
  },
  {
    id: 'ripple',
    experimentId: 'wave-ripple',
    indexCode: '03',
    title: 'GPU-Wellenwanne · FDTD',
    category: 'GPU-2D · Wellenoptik',
    initialReadout: 'λ = 1,8 cm · d = 5,0 cm · φ = 0,00 rad',
    renderSvg: renderWaveShowcaseSvg,
    mountAnim: mountWaveShowcaseAnim,
  },
  {
    id: 'cloud',
    experimentId: 'nuc-cloud-chamber',
    indexCode: '04',
    title: 'Nebelkammer-Messzirkel',
    category: '2D-Instrument · Kernphysik',
    initialReadout: 'B = 0,80 T · r = 7,4 cm · p = 17,8 MeV/c',
    renderSvg: renderCloudChamberShowcaseSvg,
    mountAnim: mountCloudShowcaseAnim,
  },
  {
    id: 'ligo',
    experimentId: 'cap-ligo',
    indexCode: '05',
    title: 'LIGO · GW150914',
    category: 'Komplett · Astrophysik',
    initialReadout: 'f = 184 Hz · h = 1,10×10⁻²¹',
    renderSvg: renderLigoShowcaseSvg,
    mountAnim: mountLigoShowcaseAnim,
  },
];
