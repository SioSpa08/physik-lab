[![Physik Lab](docs/preview-banner.svg)](https://physik-lab.pages.dev/)

# Physik Lab

Interaktives Physik-Labor für die gymnasiale Oberstufe (EF, Q1, Q2) mit 133 Simulationen in 9 Fachbereichen, 201 symbolisch umstellbaren Formeln, 3D-Apparaturen und WebGL2-Strömungssimulation.

**Live-Anwendung:** [physik-lab.pages.dev](https://physik-lab.pages.dev/)

---

## Inhalte (9 Fachbereiche · 133 Simulationen)

| Fachbereich | Schwerpunkte & Experimente |
| :--- | :--- |
| **Mechanik** | Freier Fall, Schräger Wurf, Schiefe Ebene, Drehimpuls & Kreiselpräzession, Looping, Gravitationspotenzial |
| **Elektrizität & Magnetismus** | Elektronenablenkröhre, Fadenstrahlrohr, Millikan-Versuch, Massenspektrometer, Induktion, Transformator, Supraleitung |
| **Schwingungen, Wellen & Optik** | Feder-/Fadenpendel, Doppelspalt, Fourier-Synthese (+ WebAudio), Totalreflexion, LWL, Brewster-Winkel |
| **Quanten-, Atom- & Kernphysik** | Photoeffekt, Franck-Hertz, Röntgenröhre, Nebelkammer, Standardmodell, STM, BB84-Quantenkryptografie, Spektroskopie |
| **Thermodynamik & Klima** | Ideales Gas, Wärmepumpe, Entropie & 2. Hauptsatz, $p$-$T$-Phasendiagramm, Wärmetransport, Albedo-Klima |
| **Astrophysik & Raumfahrt** | Kepler-Bahnen, Exoplaneten-Transit & Radialgeschwindigkeit, Swing-by & Lagrange-Punkte, Gezeitenkräfte |
| **Strömungsmechanik & Flugphysik** | Kompressibler 2D-Windkanal, Magnus-Effekt, Bodeneffekt & Winglets, Überschall-Stoßwellen, Turbofan-Triebwerk |
| **Elektronik & Signale** | Kirchhoffsche Regeln, RLC-Wechselstromkreis & Zweikanal-Oszilloskop, MNA-Schaltungssimulator (Diode/LED) |
| **Komplettsimulationen & Grundlagen** | Hochgeschwindigkeitszug (ICE 3), E-Auto auf der Autobahn, Stromnetz & Pumpspeicher, Raketenstart, Medizin-Bildgebung |

---

## Funktionen

- **3D-Apparaturen & WebGL2-Strömung:** Interaktive Three.js-Modelle (GLB/Draco), 2D-Navier-Stokes-Windkanal (`twgl.js`) und 3D-LBM-Strömung (`D3Q19`) beim Hochgeschwindigkeitszug.
- **3 Ablauf-Modi:**
  - `Vorbereitung`: Eingefroren bei $t = 0$ zum Einstellen von Startparametern, Szenarien und `Ideal | Real`.
  - `Live-Ablauf`: Echtzeit-/Zeitraffer-Integration (`0,1× – 10×`) mit Einzelbildschritt (`+Δt`).
  - `Momentaufnahme`: Statische Sofort-Auswertung bei jeder Parameteränderung.
- **Formel-Studio, Mindmap & Klausurtrainer:** 201 Formeln mit symbolischer Umstellung (KaTeX, MathLive, CortexJS), 133-Knoten-Mindmap, Lernzettel und Abitur-Aufgaben.
- **Offline-fähig:** Läuft vollständig lokal im Browser als PWA ohne Server-Backend, Cookies oder externe CDNs.

---

## Architektur

```mermaid
flowchart LR
  P["src/physics/\nReine SI-Engines\nRK4 · RK45 · 3D-LBM · MNA · CAS"] --> S["ExperimentSnapshot\n(Reine SI-Daten)"]
  S --> R3["src/render3d/\nThree.js + GLB/Draco"]
  S --> V2["src/vis2d/\nCanvas 2D + WebGL2 CFD/Wave"]
  S --> UI["src/ui/\nCockpit · Messgraph · Protokoll"]
```
