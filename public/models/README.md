# Lokale 3D-CAD-Modelle (100 % Offline, DSGVO-konform)

Alle 3D-Apparaturen in **Physik Lab** laufen out-of-the-box mit detaillierten prozeduralen 3D-CAD-Geometrien sowie den bereits gebündelten `.glb`-Modellen in diesem Verzeichnis (`braun_crt.glb`, `cyclotron.glb`, `electron_diffraction.glb`, `fadenstrahl.glb`, `franck_hertz.glb`, `ice3_complete.glb`, `lab_kit.glb`, `mass_spec.glb`, `millikan.glb`, `tokamak_fusion.glb`, `xray_tube.glb`).

## Optionales High-Detail Turbofan-Cutaway-GLB
Falls du zusätzlich ein eigenes CC0-Cutaway-Triebwerksmodell (z. B. aus **NASA 3D Resources** oder Open-Source-Turbofan-CAD) einbinden möchtest, lege es lokal unter:

`public/models/turbofan-cutaway.glb`

ab. Empfohlene benannte Mesh-/Group-Knoten für automatische Wellen-Rotation & Explosionsansicht:
- `N1_Fan` (Bläser-Stufe, rotiert mit Drehzahl $N_1$)
- `N1_LPC` (Niederdruckverdichter, rotiert mit $N_1$)
- `N2_HPC` (Hochdruckverdichter, rotiert mit $N_2$)
- `Combustor` (Ringbrennkammer)
- `N2_HPT` (Hochdruckturbine, rotiert mit $N_2$)
- `N1_LPT` (Niederdruckturbine, rotiert mit $N_1$)
- `Nozzle` (Schubdüse & Zentralkegel)
- `Nacelle_Cutaway` (Aufklappbare Triebwerksgondel)
