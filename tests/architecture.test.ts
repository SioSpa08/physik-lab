import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS } from '../src/physics/curriculum/catalog';
import { MYSTERY_CHALLENGES } from '../src/physics/mysteryChallenges';
import { generateAbiTask } from '../src/physics/trainer/abiGenerator';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

const SRC_ROOT = path.resolve(__dirname, '../src');
const PHYSICS_ROOT = path.resolve(SRC_ROOT, 'physics');
const RENDER3D_ROOT = path.resolve(SRC_ROOT, 'render3d');
const MATERIALS_FILE = path.resolve(RENDER3D_ROOT, 'materials.ts');

describe('Strict Architecture Guardrails (PHYSIK-LAB)', () => {
  const allSrcFiles = collectTsFiles(SRC_ROOT);

  it('never imports React, React Three Fiber, or useFrame anywhere in src/', () => {
    const forbidden = [
      /from\s+['"]react['"]/,
      /from\s+['"]react-dom['"]/,
      /@react-three\/fiber/,
      /\buseFrame\b/,
    ];
    for (const file of allSrcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const rx of forbidden) {
        expect(content, `Forbidden React/R3F/useFrame pattern ${rx} found in ${file}`).not.toMatch(rx);
      }
    }
  });

  it('strictly separates physics math (src/physics/) from Three.js and DOM APIs', () => {
    const physicsFiles = collectTsFiles(PHYSICS_ROOT);
    expect(physicsFiles.length).toBeGreaterThan(5);
    const forbidden = [
      /from\s+['"]three/,
      /\bTHREE\./,
      /\bdocument\./,
      /\bwindow\./,
      /\bHTMLElement\b/,
    ];
    for (const file of physicsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const rx of forbidden) {
        expect(content, `3D/DOM leak ${rx} found in pure physics module ${file}`).not.toMatch(rx);
      }
    }
  });

  it('uses exclusively the central MaterialRegistry (no raw THREE.*Material outside materials.ts)', () => {
    const renderFiles = collectTsFiles(RENDER3D_ROOT).filter((f) => f !== MATERIALS_FILE);
    const rawMatRx = /new\s+THREE\.\w*Material\s*\(/;
    for (const file of renderFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Direct THREE material construction found in ${file}`).not.toMatch(rawMatRx);
    }
  });

  it('validates every parameter key in catalog presets, abiGenerator presets, and physics tests against ParamDef schemas', () => {
    const allowedByExp = new Map<string, Set<string>>();
    for (const exp of EXPERIMENTS) {
      allowedByExp.set(exp.id, new Set(exp.params.map((p) => p.key)));
    }

    // 1. Validate every catalog preset
    const violations: string[] = [];
    for (const exp of EXPERIMENTS) {
      const allowed = allowedByExp.get(exp.id)!;
      for (const preset of exp.presets ?? []) {
        for (const key of Object.keys(preset.params)) {
          if (!allowed.has(key)) {
            violations.push(`catalog preset ${exp.id}/${preset.id}: unknown key "${key}"`);
          }
        }
      }
    }

    // 2. Validate abiGenerator across every domain (multiple samples per domain to cover all task factories)
    const abiDomains = DOMAINS.map((d) => d.id);
    for (const dom of abiDomains) {
      for (let run = 0; run < 20; run++) {
        const task = generateAbiTask(dom);
        const exp = EXPERIMENT_BY_ID[task.labPreset.experimentId];
        if (!exp) {
          violations.push(`abiGenerator ${task.id}: unknown experimentId "${task.labPreset.experimentId}"`);
          continue;
        }
        const allowed = allowedByExp.get(exp.id)!;
        for (const key of Object.keys(task.labPreset.params)) {
          if (!allowed.has(key)) {
            violations.push(`abiGenerator ${task.id} (${exp.id}): unknown key "${key}"`);
          }
        }
      }
    }

    // 2b. Validate MYSTERY_CHALLENGES hiddenParamKey & setupOverrides against ParamDef
    for (const [expId, def] of Object.entries(MYSTERY_CHALLENGES)) {
      const allowed = allowedByExp.get(expId);
      if (!allowed) {
        violations.push(`MYSTERY_CHALLENGES ${expId}: unknown experimentId`);
        continue;
      }
      if (!allowed.has(def.hiddenParamKey)) {
        violations.push(`MYSTERY_CHALLENGES ${expId}: unknown hiddenParamKey "${def.hiddenParamKey}"`);
      }
      for (const k of Object.keys(def.setupOverrides ?? {})) {
        if (!allowed.has(k)) {
          violations.push(`MYSTERY_CHALLENGES ${expId}: unknown setupOverride "${k}"`);
        }
      }
    }

    // 3. Static contract scan on tests/physics.test.ts for direct createExperimentRuntime('id').snapshot({ ... })
    //    and const rt = createExperimentRuntime('id'); ... rt.reset/snapshot({ ... })
    const physTestPath = path.resolve(__dirname, './physics.test.ts');
    const physTestSrc = fs.readFileSync(physTestPath, 'utf8');
    const directRx = /createExperimentRuntime\(\s*'([^']+)'\s*\)\.(?:snapshot|reset)\(\s*\{([^{}]*)\}\s*\)/g;
    for (const m of physTestSrc.matchAll(directRx)) {
      const expId = m[1];
      const allowed = allowedByExp.get(expId);
      if (!allowed) continue;
      for (const km of m[2].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/g)) {
        const key = km[1];
        if (!allowed.has(key)) {
          violations.push(`tests/physics.test.ts direct call (${expId}): unknown key "${key}"`);
        }
      }
    }

    // Also scan variable-bound runtimes: const foo = createExperimentRuntime('id'); const pFoo = { ... }; foo.reset(pFoo) / foo.snapshot(pFoo)
    const varRuntimeRx = /const\s+([A-Za-z0-9_]+)\s*=\s*createExperimentRuntime\(\s*'([^']+)'\s*\)/g;
    const lines = physTestSrc.split('\n');
    for (let li = 0; li < lines.length; li++) {
      const vm = lines[li].match(varRuntimeRx);
      if (!vm) continue;
      const m = /const\s+([A-Za-z0-9_]+)\s*=\s*createExperimentRuntime\(\s*'([^']+)'\s*\)/.exec(lines[li]);
      if (!m) continue;
      const rtVar = m[1];
      const expId = m[2];
      const allowed = allowedByExp.get(expId);
      if (!allowed) continue;
      // Inspect next 12 lines in the same test block for literal calls on rtVar
      const block = lines.slice(li + 1, Math.min(lines.length, li + 13)).join('\n');
      const callRx = new RegExp(`\\b${rtVar}\\.(?:reset|step|snapshot)\\([^)]*\\{([^{}]*)\\}`, 'g');
      for (const cm of block.matchAll(callRx)) {
        for (const km of cm[1].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/g)) {
          if (!allowed.has(km[1])) {
            violations.push(`tests/physics.test.ts line ~${li + 2} (${expId}): unknown key "${km[1]}"`);
          }
        }
      }
      // Also check `const pVar = { ... };` passed to rtVar.reset(pVar) / rtVar.snapshot(pVar)
      const pAssignRx = /const\s+([A-Za-z0-9_]+)\s*=\s*\{([^{}]*)\}/g;
      for (const pm of block.matchAll(pAssignRx)) {
        const pName = pm[1];
        if (!new RegExp(`\\b${rtVar}\\.(?:reset|step|snapshot)\\([^)]*\\b${pName}\\b`).test(block)) continue;
        for (const km of pm[2].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/g)) {
          if (!allowed.has(km[1])) {
            violations.push(`tests/physics.test.ts line ~${li + 2} (${expId}/${pName}): unknown key "${km[1]}"`);
          }
        }
      }
    }

    expect(violations, `Parameter key contract violations:\n${violations.join('\n')}`).toEqual([]);
  });
});
