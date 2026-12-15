import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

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
});
