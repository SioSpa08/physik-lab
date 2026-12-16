# Physik Lab — 3D Render- & Studio-Lighting-Anleitung (Three.js / WebGL2)

Diese Anleitung beschreibt, wie die in Blender 5.3.1 erzeugten Oppenheimer/Leybold-`.glb`-Apparaturen und Studio-HDRIs in der Three.js-Website (`Stage3D` + `SnapshotRenderer`) korrekt geladen, beleuchtet und gerendert werden.

---

## 1. Renderer- & Tone-Mapping-Einstellungen (`src/render3d/stage3d.ts`)

| Einstellung | Empfohlener Wert | Zweck |
| :--- | :--- | :--- |
| `toneMapping` | `THREE.ACESFilmicToneMapping` | Verhindert Ausbrennen von Wolfram-Glühwendeln und Messing-Highlights |
| `toneMappingExposure` | `1.02` – `1.08` | Kalibriert auf die 32-bit-HDRIs (`AgX`-kompatibler Kontrast) |
| `shadowMap.enabled` | `true` (`PCFSoftShadowMap` Desktop, `BasicShadowMap` iPad) | Saubere Kontaktschatten auf `y = 0` |
| `localClippingEnabled` | `true` | Ermöglicht stufenlose Front-to-Back-Cutaways (`setCutawaySlice`) |
| `setPixelRatio` | `Math.min(devicePixelRatio, isLiteGpu ? 1.35 : 1.75)` | Konstante **60 fps** auf Desktop & iPad |

---

## 2. Die 3 kalibrierten Studio-Lighting-Presets

Alle 3 HDRIs liegen als 32-bit Float Radiance HDR (`1024×512`) in `public/models/` und sind in `public/models/manifest.json` registriert. `Stage3D` lädt sie automatisch über `PMREMGenerator` und passt gleichzeitig das 3-Punkt-Studio-Licht (`hemiLight`, `keyLight`, `rimLight`, `fillLight`) an:

```ts
// Umschalten per Code (z. B. über Theme oder UI-Toggle):
await stage.setLightingPreset('oppenheimer'); // Standard (Dark Mode)
await stage.setLightingPreset('daylight');    // Heller Hörsaal (Light Mode)
await stage.setLightingPreset('darkroom');    // Dunkelkammer-Optik (maximaler Strahl-Kontrast)
```

| Preset | HDRI-Datei | `envIntensity` | `keyLight` | `rimLight` | `hemiLight` | Einsatzbereich |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `oppenheimer` | `studio_oppenheimer.hdr` | `0.90` | `1.38` (`#fff2dc`) | `0.72` (`#bdd9f8`) | `0.50` | Standard-Laboransicht (warmer Key + kühler Rim) |
| `daylight` | `studio_daylight.hdr` | `0.82` | `1.18` (`#ffffff`) | `0.45` (`#e4f0ff`) | `0.92` | Helles UI-Theme / Beamer-Projektion |
| `darkroom` | `studio_darkroom.hdr` | `0.42` | `0.52` (`#ffe4bd`) | `0.95` (`#9cc8ff`) | `0.14` | Elektronenstrahl-, Phosphor- & Beugungsexperimente |

---

## 3. Asset-Loading, Manifest & Draco-Decoder

1. **Manifest-Gate (`public/models/manifest.json`):** `assetLoader.ts` und `stage3d.ts` prüfen zuerst `manifest.json`. Fehlt ein Eintrag, fällt das Experiment lautlos auf die prozedurale Geometrie zurück (keine 404-Fehler).
2. **Draco-Decoder (`public/models/draco/`):** Alle `.glb`-Dateien sind mit Draco (`level=6`) komprimiert. Im Ordner `public/models/draco/` müssen `draco_decoder.js`, `draco_decoder.wasm`, `draco_encoder.js` und `draco_wasm_wrapper.js` liegen (kopiert aus `node_modules/three/examples/jsm/libs/draco/gltf/`).
3. **Koordinatensystem:** Alle `.glb`-Modelle sind `+Y Up` exportiert (`1 Blender-Meter = 1 Three.js-Unit`), mit Standfüßen exakt auf `y = 0.000`.

---

## 4. Material- & Node-Binding-Vertrag (`src/labs/heroRegistry.ts`)

- **Glas-Auto-Fade:** Nodes in `glassNodes` (z. B. `CRT_Glass_Neck`, `CRT_Glass_Body`, `FS_Glass_Bulb`, `MIL_Chamber_Glass`) werden bei Makro-Zoom automatisch transparent geschaltet, behalten aber eine subtile Kanten-Silhouette.
- **Glühwendel (`Mat_Tungsten_Hot`):** `SnapshotRenderer` steuert die Emissive-Farbe & -Intensität von `CRT_Filament_Helix`, `FS_Filament_Helix`, `FH_Filament_Helix` und `DEB_Filament_Helix` live über `heaterV`.
- **Bewegliche Kondensatorplatten:** `CRT_Plate_Top`, `CRT_Plate_Bottom`, `MIL_Plate_Top` und `MIL_Plate_Bottom` besitzen ihren Pivot exakt im eigenen geometrischen Zentrum und werden bei Änderung des Plattenabstands `d` vertikal verschoben.

---

## 5. Troubleshooting-Checkliste

- **Modell lädt nicht / zeigt prozedurale Geometrie:** Prüfe, ob die `.glb`-Datei in `public/models/manifest.json` steht und `public/models/draco/draco_decoder.wasm` erreichbar ist.
- **Metalle wirken zu dunkel:** Prüfe, ob `studio_oppenheimer.hdr` in `manifest.json` gelistet ist und `scene.environment` gesetzt wurde.
- **Boden-Clipping:** `assetLoader.ts` richtet `box.min.y` automatisch auf `0` aus, falls ein Modell leicht abweicht; alle gelieferten `.glb`-Dateien sind bereits auf `min_y = 0.000` auditiert.
