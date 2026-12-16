type GsapInstance = typeof import('gsap').gsap;

let gsapCached: GsapInstance | null = null;
let gsapLoading: Promise<GsapInstance | null> | null = null;

function isReducedMotion(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

async function getGsap(): Promise<GsapInstance | null> {
  if (isReducedMotion()) return null;
  if (gsapCached) return gsapCached;
  if (!gsapLoading) {
    gsapLoading = import('gsap')
      .then((m) => {
        gsapCached = m.gsap;
        return gsapCached;
      })
      .catch(() => null);
  }
  return gsapLoading;
}

/**
 * Calm, bounce-free staggered entrance for precision instrument cards & sections.
 * Respects prefers-reduced-motion automatically and clears inline transform/opacity on complete.
 */
export function animateEntrance(
  elements: Iterable<Element> | ArrayLike<Element>,
  opts?: { y?: number; duration?: number; stagger?: number; limit?: number }
): void {
  const list = Array.from(elements).slice(0, opts?.limit ?? 14);
  if (list.length === 0 || isReducedMotion()) return;
  const y = opts?.y ?? 7;
  const duration = opts?.duration ?? 0.28;
  const stagger = opts?.stagger ?? 0.025;
  void getGsap().then((g) => {
    if (!g) return;
    const alive = list.filter((el) => el.isConnected);
    if (alive.length === 0) return;
    g.killTweensOf(alive);
    g.fromTo(
      alive,
      { opacity: 0, y },
      {
        opacity: 1,
        y: 0,
        duration,
        stagger,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
  });
}

/** Crisp metrology slide crossfade for the Startseite Showcase Carousel. */
export function animateCarouselSlide(el: HTMLElement, direction: -1 | 1 = 1): void {
  if (isReducedMotion() || !el.isConnected) return;
  void getGsap().then((g) => {
    if (!g || !el.isConnected) return;
    g.killTweensOf(el);
    g.fromTo(
      el,
      { opacity: 0.12, x: direction * 12 },
      {
        opacity: 1,
        x: 0,
        duration: 0.26,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
  });
}

/** Smooth viewport pan & zoom tween for the interactive Mindmap drafting canvas. */
export function animateViewportPanZoom(
  state: { scale: number; tx: number; ty: number },
  target: Partial<{ scale: number; tx: number; ty: number }>,
  onUpdate: () => void
): void {
  if (isReducedMotion()) {
    if (target.scale !== undefined) state.scale = target.scale;
    if (target.tx !== undefined) state.tx = target.tx;
    if (target.ty !== undefined) state.ty = target.ty;
    onUpdate();
    return;
  }
  void getGsap().then((g) => {
    if (!g) {
      if (target.scale !== undefined) state.scale = target.scale;
      if (target.tx !== undefined) state.tx = target.tx;
      if (target.ty !== undefined) state.ty = target.ty;
      onUpdate();
      return;
    }
    g.killTweensOf(state);
    g.to(state, {
      ...target,
      duration: 0.38,
      ease: 'power2.out',
      onUpdate,
    });
  });
}

/**
 * Progressive stroke-dashoffset reveal on highlighted SVG diagram connectors
 * (Mindmap foreground & prerequisite paths).
 */
export function animateSvgConnectorReveal(paths: Iterable<SVGPathElement>): void {
  if (isReducedMotion()) return;
  const list = Array.from(paths).slice(0, 24);
  if (list.length === 0) return;
  void getGsap().then((g) => {
    if (!g) return;
    list.forEach((p, idx) => {
      if (!p.isConnected) return;
      let len = 0;
      try {
        len = p.getTotalLength();
      } catch {
        return;
      }
      if (!Number.isFinite(len) || len < 4) return;
      g.killTweensOf(p);
      g.fromTo(
        p,
        { strokeDasharray: `${len}`, strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          duration: 0.36,
          delay: Math.min(0.24, idx * 0.025),
          ease: 'power2.out',
          clearProps: 'strokeDasharray,strokeDashoffset',
        }
      );
    });
  });
}
