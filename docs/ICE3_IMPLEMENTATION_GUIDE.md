# ICE-3 Komplettversion — Implementierungs- & Integrationsleitfaden (Physik Lab)

Das 3D-Asset `public/models/ice3_complete.glb` (189 KB, 22.720 Dreiecke, Draco-komprimiert, `+Y Up`, Boden exakt auf `y = 0.000`) ist vollständig in `public/models/manifest.json` registriert und bereit für die Einbindung in **Physik Lab**.

---

## 1. Aktueller Projektstand (Stand der Codebase)

In Physik Lab existieren bereits zwei ICE-Experimente:
1. **`app-ice-brake`** (`src/physics/simulations/applicationsEngine.ts`, ab Zeile ~2058):
   - Besitzt bereits eine 3D-Szene mit `ice-bed`, `ice-slp-*`, `ice-rail-f/b`, `ice-bogie`, `ice-coach`, `ice-whl-*`, `ice-shoe-*`, `ice-pole-*` und `ice-eddy-*`.
   - Die Schienenhöhe (`y = 0.43`) und Radsatz-Achshöhe (`y = 0.88`, `R = 0.46`) von `ice3_complete.glb` sind **millimetergenau** auf diese Koordinaten abgestimmt.
2. **`cap-highspeed-train`** (`src/physics/simulations/expansionFluidElecCapstoneEngine.ts`, Zeile 1926):
   - Nutzt aktuell noch `ANCHOR_2D('cap-highspeed-train')` als Platzhalter und kann direkt auf `ice3_complete.glb` umgestellt werden.

---

## 2. Node-Hierarchie & Animation-Pivots (`ICE_Root`)

| Node-Name | Funktion | Drei.js-Pivot / Animation |
| :--- | :--- | :--- |
| `ICE_Trackbed_Slab` | Feste Fahrbahn (`y = 0..0.16`) | Statisch |
| `ICE_Sleepers_Loop` | 12 Betonschwellen + Pandrol-Klammern | `position.x = -((sM * 1.2) % 0.90)` (endlose Fahrt!) |
| `ICE_Rail_Left` / `ICE_Rail_Right` | UIC-60 Vignoles-Stahlschienen (`z = ±0.72`) | Statisch |
| `ICE_Catenary_Overhead` | DB-Oberleitungsmast + Fahrdraht (`y = 4.25`) | Optional per `layers.showMeasuring` oder Scroll |
| `ICE_Coach_Body` | Aerodynamischer ICE-3 Triebkopf + DB-Streifen | Nicken beim Bremsen (`rotation.z`), Kurvenneigung (`rotation.x`) |
| `ICE_Cockpit_Glass` | Getönte Frontscheibe & Fensterband | Auto-Fade bei Makro-Zoom auf Drehgestell |
| `ICE_Headlights` / `ICE_Brake_Lights` | LED-Spitzenlicht & rote Schluss-/Bremsleuchten | `Mat_BrakeLight_Red.emissiveIntensity` bei Bremsung hochregeln |
| `ICE_Pantograph` | DSA 380 Einholm-Stromabnehmer | Optional mit `ICE_Coach_Body` neigen |
| `ICE_Bogie_Front` / `ICE_Bogie_Rear` | Siemens SF500 Drehgestelle + Bremszangen | Statisch auf Gleis |
| `ICE_Wheelset_1` .. `ICE_Wheelset_4` | 4 Radsätze inkl. belüfteter Bremsscheiben | **Pivot exakt auf Achse `(wx, 0.88, 0)`**: `rotation.z -= (vMs * dt) / 0.46` |
| `ICE_EddyBrake_Left` / `_Right` | Linear-Wirbelstrombremse (4 N/S-Pole + Spulen) | **Pivot im eigenen Zentrum**: `position.y = 0.43 + 0.13 + gapVis` |
| `ICE_Rail_HeatGlow_Left` / `_Right` | Thermisches Schienenglühen hinter dem Magneten | `visible = railTempC > 75`, Opacity proportional zu `railTempC` |
| `ICE_Eddy_Vortex_FX` | 6 Wirbelstrom-Ringe auf den Schienenköpfen | `visible = !stopped && fEddyN > 5000` |
| `ICE_Brake_Sparks_FX` | Bremsfunken-Streaks an den Bremsscheiben | `visible = handoverActive && vMs > 1.0` |

---

## 3. Integration in `src/labs/heroRegistry.ts`

```ts
'app-ice-brake': {
  modelFile: 'ice3_complete.glb',
  rootNode: 'ICE_Root',
  glassNodes: ['ICE_Cockpit_Glass'],
  hideProceduralPrefixes: ['ice-bed', 'ice-slp-', 'ice-rail-', 'ice-bogie', 'ice-coach', 'ice-stripe', 'ice-whl-', 'ice-shoe-', 'ice-pole-', 'ice-eddy-'],
},
'cap-highspeed-train': {
  modelFile: 'ice3_complete.glb',
  rootNode: 'ICE_Root',
  glassNodes: ['ICE_Cockpit_Glass'],
  hideProceduralPrefixes: ['ice-'],
},
```

---

## 4. Brems-Effekte & Studio-Lighting in `SnapshotRenderer` / `Stage3D`

1. **Radsatz-Drehung & Schwellen-Scroll:**
   ```ts
   const wheelOmega = vMs / 0.46;
   for (let i = 1; i <= 4; i++) {
     const ws = heroGroup.getObjectByName(`ICE_Wheelset_${i}`);
     if (ws) ws.rotation.z -= wheelOmega * dt;
   }
   const sleepers = heroGroup.getObjectByName('ICE_Sleepers_Loop');
   if (sleepers) sleepers.position.x = -((sM * 1.2) % 0.90);
   ```
2. **Wirbelstrombremse & Brems-FX:**
   - `ICE_EddyBrake_Left` / `ICE_EddyBrake_Right` senken sich bei aktiver Wirbelstrombremse auf `y = 0.56 + gapVis` ab (bei deaktivierter Bremse auf `y = 0.72` anheben).
   - `Mat_BrakeDisc_Hot`: `emissiveIntensity` dynamisch von `0.0` (kalt) bis `2.8` (Vollbremsung `< 50 km/h` / Fading) steuern.
   - `ICE_Rail_HeatGlow_*`, `ICE_Eddy_Vortex_FX` und `ICE_Brake_Sparks_FX` über `visible` und Material-`opacity` an `fEddyN`, `railTempC` und `handoverActive` koppeln.
3. **Empfohlenes Lighting (`Stage3D`):**
   - Standardfahrt / Tag: `await stage.setLightingPreset('daylight')` oder `'oppenheimer'`
   - Brems- & Wirbelstrom-Analyse (maximaler Kontrast für `ICE_Eddy_Vortex_FX` & `Mat_BrakeDisc_Hot`): `await stage.setLightingPreset('darkroom')`
