import { expect, test } from '@playwright/test';

const REPRESENTATIVE_EXPERIMENTS = [
  'ef-fall',
  'ef-lightclock',
  'em-braun',
  'em-fadenstrahl',
  'em-millikan',
  'wave-ripple',
  'q-photo',
  'nuc-cloud-chamber',
  'th-greenhouse',
  'cap-ligo',
  'aero-airfoil',
  'fluid-archimedes',
] as const;

test.describe('Physik Lab End-to-End Smoke Suite', () => {
  test('renders all primary views, 4 calibrated themes, and 9 representative 2D/3D labs without errors', async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore harmless SwiftShader WebGL software-renderer info warnings if any
        if (!txt.includes('SwiftShader')) errors.push(`console.error: ${txt}`);
      }
    });

    await page.goto('/');
    await expect(page.locator('.brand-title')).toHaveText('Physik Lab');
    await expect(page.locator('#home-panel')).toBeVisible();

    // Verify Startseite Fachbereiche Raster | Karussell toggle
    await expect(page.locator('#home-domains-track')).toHaveClass(/home-domain-grid-calm/);
    await page.click('#btn-domains-carousel');
    await expect(page.locator('#home-domains-track')).toHaveClass(/home-domain-carousel-track/);
    await page.click('#btn-domains-grid');
    await expect(page.locator('#home-domains-track')).toHaveClass(/home-domain-grid-calm/);

    // Verify Dark, Light, and Beamer modes switch cleanly via custom dropdown and set data-theme attribute
    for (const theme of ['daylight', 'projector', 'obsidian'] as const) {
      await page.click('#theme-dropdown-btn');
      await page.click(`[data-theme-option="${theme}"]`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    // Visit Themen, Formeln, Mindmap, Klausur-Trainer
    await page.click('[data-nav="topics"]');
    await expect(page.locator('#topics-panel')).toBeVisible();

    await page.click('[data-nav="formula"]');
    await expect(page.locator('#formula-panel')).toBeVisible();
    await expect(page.locator('#formula-panel')).not.toContainText('wird geladen');

    await page.click('[data-nav="notes"]');
    await expect(page.locator('#notes-panel')).toBeVisible();
    await expect(page.locator('#notes-panel')).toContainText('Lernzettel');

    await page.click('[data-nav="mindmap"]');
    await expect(page.locator('#mindmap-panel')).toBeVisible();
    await expect(page.locator('#mm-svg')).toBeVisible();

    await page.click('[data-nav="abi"]');
    await expect(page.locator('#abi-panel')).toBeVisible();
    await expect(page.locator('.abi-task-sheet')).toBeVisible();

    // Visit 9 representative experiments across all 9 domains via deep-link hash
    for (const expId of REPRESENTATIVE_EXPERIMENTS) {
      await page.goto(`/#mode=lab&exp=${expId}`);
      await expect(page.locator('#lab-split')).toBeVisible();
      await expect(page.locator('#telemetry-strip .telemetry-cell').first()).toBeVisible({ timeout: 8000 });
      // Ensure active canvas (2D or 3D) has positive rendered dimensions
      const hasVisibleCanvas = await page.evaluate(() => {
        const canvases = Array.from(document.querySelectorAll('#viewport-wrap canvas'));
        return canvases.some((c) => {
          const r = c.getBoundingClientRect();
          return r.width > 80 && r.height > 80 && !c.classList.contains('hidden');
        });
      });
      expect(hasVisibleCanvas, `Blank/missing stage canvas on ${expId}`).toBe(true);
    }

    // Verify Ideal|Real toggle, Fach|SI toggle, Ghost A/B capture, QR modal & URL reload persistence (F5)
    await page.goto('/#mode=lab&exp=em-braun');
    await expect(page.locator('#telemetry-strip .telemetry-cell').first()).toBeVisible({ timeout: 8000 });
    await page.click('[data-fidelity="real"]');
    await expect(page.locator('#fidelity-indicator')).toBeVisible();
    await page.click('[data-unit-sys="si"]');
    await page.click('#btn-ghost-capture');
    await expect(page.locator('.ghost-banner')).toBeVisible();

    // Wait briefly for debounced URL hash commit, then reload page and confirm persistence!
    await page.waitForTimeout(260);
    await page.reload();
    await expect(page.locator('#lab-split')).toBeVisible();
    await expect(page.locator('[data-fidelity="real"]')).toHaveClass(/active/);
    await expect(page.locator('[data-unit-sys="si"]')).toHaveClass(/active/);

    // Open offline QR share modal & verify SVG generated cleanly
    await page.click('#btn-share-qr');
    await expect(page.locator('#qr-svg-host svg')).toBeVisible();
    await page.keyboard.press('Escape');

    // Open Workbench & verify Diode/AC/Voltmeter controls
    await page.click('[data-subtab="sandbox"]');
    await expect(page.locator('#sb-meter-rack')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#sb-vnode-a')).toBeVisible();

    expect(errors, `Unexpected runtime errors:\n${errors.join('\n')}`).toEqual([]);
  });
});
