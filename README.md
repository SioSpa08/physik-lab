<div align="center">

<a href="https://physik-lab.pages.dev/">
  <img src="docs/preview-banner.svg" alt="Physik Lab — Interaktives Oberstufen-Labor" width="100%" />
</a>

<br />
<br />

# Physik Lab

**Präzises, interaktives Physik-Labor für die gymnasiale Oberstufe (EF, Q1, Q2)**  
9 Fachbereiche · 133 Simulationen · 201 Formeln (CAS) · 3D-Apparaturen & WebGL2-Strömungssimulation

[![Live Preview](https://img.shields.io/badge/Live_Preview-physik--lab.pages.dev-0ea5e9?style=for-the-badge)](https://physik-lab.pages.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL2-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![PWA Offline](https://img.shields.io/badge/100%25_Lokal-PWA_Offline-22c55e?style=for-the-badge)](https://physik-lab.pages.dev/)

[**▶ Interactive Live-Preview öffnen**](https://physik-lab.pages.dev/)

</div>

---

## Interactive Live-Preview

Die Anwendung läuft vollständig im Browser (Desktop, iPad, Beamer-Modus) — ohne Server-Backend, ohne Login und offline-fähig als PWA:

| Highlight | Darstellung | Physikalische Schwerpunkte | Live testen |
| :--- | :--- | :--- | :--- |
| **Elektronenablenkröhre & Fadenstrahlrohr** | HD-3D PBR (`GLB` + Draco) & 2D-Schnitt | Lorentzkraft, $e/m$-Bestimmung, Relativistik, Messlabor & Auto-Sweep | [**Öffnen →**](https://physik-lab.pages.dev/) |
| **Kompressibler 2D-Windkanal** | WebGL2 Navier-Stokes + 2D-Vektoren | Auftriebspolare $c_A(\alpha)$, Stall, Mach-Kompression, Staudruck $q$ | [**Öffnen →**](https://physik-lab.pages.dev/) |
| **ICE-3 Hochgeschwindigkeitszug** | 3D-LBM (D3Q19) + 2D WebGL2 CFD | $c_p(x)$-Profil, $F_{\text{Zug}}, F_{\text{Luft}}, F_{\text{Roll}}, F_{\text{Hang}}, F_{\text{Wirbel}}, F_G, F_N, F_{\text{res}}$ | [**Öffnen →**](https://physik-lab.pages.dev/) |
| **Turbofan-Triebwerk** | Animierte 3D-Explosionsansicht | ISO-Stationen 0–9, Schub, Bypass-Verhältnis, Brennkammer & Wärmeflimmern | [**Öffnen →**](https://physik-lab.pages.dev/) |
| **Formel-Studio, Mindmap & Klausur** | KaTeX, MathLive & CortexJS CAS | 201 symbolisch umstellbare Formeln, 133-Knoten-Mindmap, Abitur-Trainer | [**Öffnen →**](https://physik-lab.pages.dev/) |

---

## Fachbereiche (9 Disziplinen · 133 Simulationen)

| Fachbereich | Schwerpunkte & Experimente |
| :--- | :--- |
| **Mechanik** | Freier Fall, Schräger Wurf, Schiefe Ebene, Drehimpuls & Kreiselpräzession, Looping, Gravitationspotenzial |
| **Elektrizität & Magnetismus** | Elektronenablenkröhre, Fadenstrahlrohr, Millikan-Versuch, Massenspektrometer, Induktion, Transformator, Supraleitung |
| **Schwingungen, Wellen & Optik** | Feder-/Fadenpendel, Doppelspalt, Fourier-Synthese (+ WebAudio), Totalreflexion, LWL, Brewster-Winkel |
| **Quanten-, Atom- & Kernphysik** | Photoeffekt, Franck-Hertz, Röntgenröhre, Nebelkammer, Standardmodell, STM, BB84-Quantenkryptografie, Spektroskopie |
| **Thermodynamik & Klima** | Ideales Gas, Wärmepumpe, Entropie & 2. Hauptsatz, $p$-$T$-Phasendiagramm, Wärmetransport, Albedo-Klima |
| **Astrophysik & Raumfahrt** | Kepler-Bahnen, Exoplaneten-Transit & Radialgeschwindigkeit, Swing-by & Lagrange-Punkte, Gezeitenkräfte |
| **Strömungsmechanik & Flugphysik** | Kompressibler Windkanal, Magnus-Effekt, Bodeneffekt & Winglets, Überschall-Stoßwellen, Turbofan-Triebwerk |
| **Elektronik & Signale** | Kirchhoffsche Regeln, RLC-Wechselstromkreis & Zweikanal-Oszilloskop, MNA-Schaltungssimulator (Diode/LED) |
| **Komplettsimulationen & Grundlagen** | Hochgeschwindigkeitszug (ICE 3), E-Auto auf der Autobahn, Stromnetz & Pumpspeicher, Raketenstart, Medizin-Bildgebung |

---

## Architektur & Simulations-Design

Die Codebasis trennt **numerische Physik** strikt von **3D-/2D-Rendering** und **UI-Chrome** (automatisiert geprüft durch `tests/architecture.test.ts`):

```mermaid
flowchart LR
  P["src/physics/\nReine SI-Engines\nRK4 · RK45 · 3D-LBM · MNA · CAS"] --> S["ExperimentSnapshot\n(Reine SI-Daten)"]
  S --> R3["src/render3d/\nThree.js + Blender GLB/Draco"]
  S --> V2["src/vis2d/\nCanvas 2D + WebGL2 CFD/Wave"]
  S --> UI["src/ui/\nCockpit · Messgraph · Protokoll"]
```

- **3 Simulations-Modi (`executionMode`):**
  - `Vorbereitung`: Eingefroren bei $t = 0$ — Startparameter, Szenarien und `Ideal | Real` vor dem Start einstellen.
  - `Live-Ablauf`: Echtzeit-/Zeitraffer-Integration (`0,1× – 10×`), Einzelbildschritt (`+Δt`) und synchrone Telemetrie.
  - `Momentaufnahme`: Statische Sofort-Auswertung bei Parameteränderung ohne laufende Zeitintegration.
- **Metrology & Optical Bench Design:** Ruhige Obsidian-Oberflächen, 1px-Haarlinien, DIN-1301-Typografie (KaTeX), tabellarische Ziffern (`tabular-nums`) und physikalisch codierte Farben.
- **100 % Lokal & DSGVO-konform:** Keine externen CDNs, keine Google Fonts, keine Cookies, kein Tracking.

---

## Lokale Entwicklung & Tests

```bash
# Abhängigkeiten installieren
npm install

# Entwicklungsserver starten (http://localhost:5175)
npm run dev

# Typprüfung, Linter & Unit-Tests
npm run typecheck
npm run lint
npm test

# Production-Build (inkl. PWA-Service-Worker)
npm run build
```

---

## Tech-Stack

- **Core:** TypeScript 5.8, Vite 6, Vitest, Biome
- **3D & Physik:** Three.js (WebGL2, Draco, Studio-HDRIs), `planck`, eigener 3D-LBM-Solver (`D3Q19`), RK4/RK45/Symplectic-Integratoren
- **2D & CFD:** HTML5 Canvas 2D, `twgl.js` (WebGL2 Navier-Stokes & Wellengleichung), `d3-contour`
- **Mathematik & Formeln:** KaTeX, MathLive, CortexJS Compute Engine (`@cortex-js/compute-engine`)
