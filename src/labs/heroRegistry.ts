export interface HeroAssetSpec {
  modelFile: string;
  rootNode: string;
  glassNodes: string[];
  filamentNode?: string;
  movableNodes?: {
    plateTop?: string;
    plateBottom?: string;
  };
  hideProceduralPrefixes: string[];
}

/**
 * Maps flagship 3D experiments to their Blender-authored Oppenheimer `.glb` hero assets
 * and exact live node bindings. Until a `.glb` is listed in `public/models/manifest.json`,
 * the experiment seamlessly renders its procedural Three.js apparatus with zero change.
 */
export const HERO_REGISTRY: Record<string, HeroAssetSpec> = {
  'em-braun': {
    modelFile: 'braun_crt.glb',
    rootNode: 'CRT_Root',
    glassNodes: ['CRT_Glass_Neck', 'CRT_Glass_Body'],
    filamentNode: 'CRT_Filament_Helix',
    movableNodes: {
      plateTop: 'CRT_Plate_Top',
      plateBottom: 'CRT_Plate_Bottom',
    },
    hideProceduralPrefixes: [
      'crt-st-',
      'crt-psu',
      'crt-gun-',
      'crt-glass-',
      'crt-plate-',
      'crt-pol-',
      'crt-iso-',
      'crt-screen-',
      'crt-equip-',
    ],
  },
  'em-fadenstrahl': {
    modelFile: 'fadenstrahl.glb',
    rootNode: 'FS_Root',
    glassNodes: ['FS_Glass_Bulb'],
    filamentNode: 'FS_Filament_Helix',
    hideProceduralPrefixes: [
      'fs-base',
      'fs-pwr',
      'fs-post-',
      'fs-bulb-',
      'fs-gun-',
      'helm-',
      'fs-scale-bar',
      'fs-tick-',
    ],
  },
  'em-millikan': {
    modelFile: 'millikan.glb',
    rootNode: 'MIL_Root',
    glassNodes: ['MIL_Chamber_Glass'],
    movableNodes: {
      plateTop: 'MIL_Plate_Top',
      plateBottom: 'MIL_Plate_Bottom',
    },
    hideProceduralPrefixes: ['mil-base', 'mil-plate-', 'mil-chamber', 'mil-scope', 'mil-lamp', 'mil-atom'],
  },
  'nuc-franck-hertz': {
    modelFile: 'franck_hertz.glb',
    rootNode: 'FH_Root',
    glassNodes: ['FH_Glass_Tube', 'FH_Oven_Shell'],
    filamentNode: 'FH_Filament_Helix',
    hideProceduralPrefixes: ['fh-base', 'fh-oven', 'fh-glass', 'fh-gun-', 'fh-grid-', 'fh-anode'],
  },
  'em-cyclotron': {
    modelFile: 'cyclotron.glb',
    rootNode: 'CYC_Root',
    glassNodes: ['CYC_Sight_Glass', 'CYC_Pole_Top'],
    hideProceduralPrefixes: ['cyc-yoke', 'cyc-pole-', 'cyc-dee-', 'cyc-wall', 'cyc-rf-'],
  },
  'em-mass-spec': {
    modelFile: 'mass_spec.glb',
    rootNode: 'MS_Root',
    glassNodes: ['MS_Wien_Glass', 'MS_Magnet_Top'],
    hideProceduralPrefixes: ['ms-base', 'ms-ion', 'ms-wien-', 'ms-slit', 'ms-cham', 'ms-det'],
  },
  'q-bragg': {
    modelFile: 'electron_diffraction.glb',
    rootNode: 'DEB_Root',
    glassNodes: ['DEB_Glass_Bulb'],
    filamentNode: 'DEB_Filament_Helix',
    hideProceduralPrefixes: ['deb-st-', 'deb-gun-', 'deb-bulb', 'graphite-holder', 'deb-screen'],
  },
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
  'q-xray': {
    modelFile: 'xray_tube.glb',
    rootNode: 'XR_Root',
    glassNodes: ['XR_Glass_Envelope'],
    filamentNode: 'XR_Filament_Helix',
    hideProceduralPrefixes: ['xr-base', 'xr-stand', 'xr-glass', 'xr-cath', 'xr-anode', 'xr-col'],
  },
  'nuc-fusion': {
    modelFile: 'tokamak_fusion.glb',
    rootNode: 'TOK_Root',
    glassNodes: ['TOK_Vacuum_Vessel'],
    hideProceduralPrefixes: ['tok-'],
  },
};
