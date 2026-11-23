// Screenshot every direction x screen x state of a static mockup set as JPEGs.
// Usage (from any folder whose node_modules has playwright): node shots.mjs config.json
// Exits 1 when any page logs an error or a request fails, so a clean run is the gate.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(resolve(process.cwd(), 'x.js'))('playwright');
const configPath = resolve(process.argv[2] ?? 'shots.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const base = dirname(configPath);
const root = resolve(base, config.root ?? '.');
const out = resolve(base, config.out ?? 'shots');
mkdirSync(out, { recursive: true });

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const BASE_STATES = [
  { name: 'desktop', device: 'desktop' },
  { name: 'desktop-full', device: 'desktop', full: true },
  { name: 'mobile', device: 'mobile' },
  { name: 'mobile-full', device: 'mobile', full: true },
  { name: 'dark-mobile', device: 'mobile', dark: true },
];
// An extra state is shot on both devices: "<name>" on desktop and "<name>-mobile" on the phone.
const extra = (config.states ?? []).flatMap((s) => [
  { ...s, device: 'desktop' },
  { ...s, name: `${s.name}-mobile`, device: 'mobile' },
]);

const browser = await chromium.launch();
const problems = [];
let count = 0;
for (const dir of config.directions) {
  for (const screen of config.screens) {
    for (const state of [...BASE_STATES, ...extra]) {
      if (state.screens && !state.screens.includes(screen)) continue;
      const context = await browser.newContext({
        ...(state.device === 'mobile' ? MOBILE : DESKTOP),
        colorScheme: state.dark ? 'dark' : 'light',
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const tag = `${dir}/${screen} ${state.name}`;
      page.on('pageerror', (e) => problems.push(`${tag}: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && problems.push(`${tag}: console ${m.text()}`));
      page.on('requestfailed', (r) => problems.push(`${tag}: failed ${r.url()}`));
      await page.goto(pathToFileURL(resolve(root, dir, `${screen}.html`)).href, { waitUntil: 'networkidle' });
      if (state.eval) await page.evaluate(state.eval);
      if (state.click) await page.click(state.click);
      if (state.scrollY) await page.evaluate((y) => window.scrollTo(0, y), state.scrollY);
      await page.waitForTimeout(state.wait ?? 400);
      await page.screenshot({
        path: resolve(out, `${dir}-${screen}-${state.name}.jpg`),
        type: 'jpeg',
        quality: 78,
        fullPage: Boolean(state.full),
      });
      count += 1;
      await context.close();
    }
  }
}
await browser.close();
console.log(`${count} shots in ${out}`);
if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
