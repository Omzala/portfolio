import { test, expect } from '@playwright/test';

// `?nointro` skips the opening so each test starts on a settled page. Without a GPU the site draws its
// lightest version, which is what these tests see.
const HOME = '/?nointro';
const toSection = (page, id) => page.evaluate(id => window.scrollTo({ top: document.getElementById(id).getBoundingClientRect().top + window.scrollY, behavior: 'instant' }), id);
// Parks the stage on one project, counting from 0.
const toProject = (page, index) => page.evaluate(index => {
  const stage = document.getElementById('work-stage').getBoundingClientRect(), count = document.querySelectorAll('.project').length;
  window.scrollTo({ top: stage.top + scrollY + ((index + 0.3) / (count - 1 + 0.6)) * (stage.height - innerHeight), behavior: 'instant' });
}, index);

test('the opening lifts, then the 3D world and every section render without errors', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.preloader')).toBeVisible();
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 40000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Om Zala' })).toBeVisible();
  await expect(page.locator('.world canvas')).toHaveCount(1);
  await expect(page.locator('html')).not.toHaveClass(/flat/);
  // Bandit drops in and can be poked once standing on the salt.
  const bandit = page.getByRole('button', { name: /Poke Bandit/ });
  await expect(bandit).toBeVisible({ timeout: 40000 });
  await page.screenshot({ path: 'test-results/desktop-hero.png' });
  await bandit.click();
  await expect(page.locator('.bubble')).toHaveText('Wheee! Barrel roll!');
  for (const id of ['about', 'work', 'arcade', 'contact']) {
    await toSection(page, id);
    await expect(page.locator(`#${id} .reveal-text .word`).first()).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, 0\)|none/, { timeout: 15000 });
  }
  expect(errors).toEqual([]);
});

test('the altimeter climbs with the page, names where you are and brings you back down', async ({ page }) => {
  await page.goto(HOME);
  const altimeter = page.locator('.altimeter');
  await expect(altimeter).not.toHaveClass(/\bon\b/);
  await toSection(page, 'about');
  await expect(altimeter).toHaveClass(/\bon\b/);
  await expect(altimeter.locator('.altimeter-read')).toHaveText(/^\d+ km$/);
  await toProject(page, 2);
  await expect(altimeter.locator('.altimeter-read')).toHaveText('408 km');
  await expect(altimeter.locator('.altimeter-place')).toHaveText('Space station orbit');
  await page.getByRole('button', { name: 'Back to top' }).click();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 15000 }).toBeLessThan(5);
  // The page ends in daylight, and the header changes colour for it.
  await expect(page.locator('.site-header')).not.toHaveClass(/dawn/);
  await toSection(page, 'contact');
  await expect(page.locator('.site-header')).toHaveClass(/dawn/);
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' })).toHaveAttribute('aria-current', 'true');
});

test('the experience section matches the resume', async ({ page }) => {
  await page.goto(HOME);
  const log = page.locator('.log');
  await log.scrollIntoViewIfNeeded();
  await expect(log.getByRole('listitem')).toHaveCount(3);
  await expect(log).toContainText('Aug 2025 – Jul 2026');
  await expect(log).toContainText('Junior Full Stack Developer');
  await expect(log).toContainText('Diploma in Computer Engineering');
});

test('the toolbelt switches to zero gravity', async ({ page }) => {
  await page.goto(HOME);
  await page.locator('.toolbelt').scrollIntoViewIfNeeded();
  const toggle = page.getByRole('switch', { name: 'Zero-G' });
  await toggle.scrollIntoViewIfNeeded();
  await expect(toggle).toBeEnabled();
  await expect(page.locator('.pill-box.live .pill')).toHaveCount(11);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  // The flat tiles hand over to solid blocks when their scene is ready.
  await expect(page.locator('.toolbelt.solid canvas')).toHaveCount(1, { timeout: 30000 });
});

test('scrolling the stage walks through every project, with its details beside its miniature', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  await toProject(page, 0);
  const open = page.locator('.project.on');
  await expect(page.locator('.project')).toHaveCount(9);
  await expect(open).toHaveCount(1);
  await expect(open.getByRole('heading', { level: 3 })).toHaveText('Anvee Interiors');
  await expect(open).toContainText('Client project');
  await expect(open.getByRole('link', { name: 'Visit the site' })).toHaveAttribute('href', 'https://anveeinterior.com/');
  expect((await page.locator('.project h3').allTextContents()).slice(0, 4)).toEqual(['Anvee Interiors', 'AgentVisit', 'Junohub', 'AI Skill Events']);

  await toProject(page, 4);
  await expect(open.getByRole('heading', { level: 3 })).toHaveText('Travel CRM');
  await expect(open).toContainText('no public demo');
  await expect(open.getByRole('link')).toHaveCount(0);
  await expect(page.locator('.work-count')).toHaveText('5 of 9');

  // Pointing at a feature lights it up, here and on the miniature, for as long as the pointer stays. The
  // panel has to finish opening first, or the list slides away from under the pointer.
  await page.waitForTimeout(900);
  await open.locator('.features li').nth(2).hover();
  const lit = () => page.evaluate(() => [window.__world.live.work.feature, [...document.querySelectorAll('.project.on .features li')].findIndex(item => item.classList.contains('lit'))]);
  await expect.poll(lit).toEqual([2, 2]);
  await page.waitForTimeout(1800);
  expect(await lit()).toEqual([2, 2]);

  await toProject(page, 8);
  await expect(open.getByRole('heading', { level: 3 })).toHaveText('WealthWise');
  await expect(open.getByRole('link', { name: 'Explore the code' })).toHaveAttribute('href', 'https://github.com/Omzala/Wealthwise');
  await expect(page.getByRole('button', { name: 'Next project' })).toBeDisabled();
});

test('projects can be picked by name, stepped through and filtered, by keyboard too', async ({ page }) => {
  await page.goto(HOME);
  await toProject(page, 0);
  const title = page.locator('.project.on').getByRole('heading', { level: 3 });
  const pick = page.locator('.projects').getByRole('button', { name: 'Task Manager + MOM' });
  await expect(pick).toHaveAttribute('aria-expanded', 'false');
  await pick.focus();
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Task Manager + MOM');
  await expect(pick).toHaveAttribute('aria-expanded', 'true');
  await expect(pick).toBeInViewport();
  await page.screenshot({ path: 'test-results/project.png' });
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(title).toHaveText('Performance Management');
  await page.getByRole('button', { name: 'Previous project' }).click();
  await expect(title).toHaveText('Task Manager + MOM');

  await page.getByRole('button', { name: /^AI & automation/ }).click();
  await expect(page.locator('.project')).toHaveCount(1);
  await expect(title).toHaveText('AgentVisit');
  await expect(page.locator('.project.on')).toBeInViewport();
  await page.getByRole('button', { name: /^Full stack/ }).click();
  await expect(page.locator('.project')).toHaveCount(4);
  await expect(title).toHaveText('Travel CRM');
  await page.locator('.filters').getByRole('button', { name: /^All/ }).click();
  await expect(page.locator('.project')).toHaveCount(9);
  await expect(title).toHaveText('Anvee Interiors');
});

test('on laptops the list of projects always ends above the buttons', async ({ page }) => {
  await page.goto(HOME);
  for (const [width, height] of [[960, 600], [1280, 640], [1280, 720], [1366, 768], [1024, 768], [1536, 864], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    // The longest entries: two-line features first, then the one without a link.
    for (const index of [0, 4, 5]) {
      await toProject(page, index);
      await expect(page.locator('.project').nth(index)).toHaveClass(/\bon\b/);
      const gap = () => page.evaluate(() => document.querySelector('.work-nav').getBoundingClientRect().top - document.querySelector('.projects').getBoundingClientRect().bottom);
      await expect.poll(gap, { message: `${width}×${height}, project ${index}` }).toBeGreaterThanOrEqual(0);
      const clear = await page.evaluate(() => document.querySelector('.projects').getBoundingClientRect().top - document.querySelector('.filters').getBoundingClientRect().bottom);
      expect(clear, `${width}×${height}, project ${index}, below the filters`).toBeGreaterThanOrEqual(0);
    }
  }
});

test('every project has a miniature whose baked shading fits its model', async ({ page }) => {
  await page.goto(HOME);
  const report = await page.evaluate(async () => {
    const [{ projects }, { MINIATURES, buildMiniature }, file] = await Promise.all([import('/src/data.js'), import('/src/three/world/miniatures/index.js'), fetch('/src/assets/shading.bin').then(response => response.arrayBuffer())]);
    const counts = new Uint32Array(file.slice(0, MINIATURES.length * 4));
    return projects.map(({ id, features }) => {
      const index = MINIATURES.indexOf(id), parts = index < 0 ? [] : buildMiniature(id, '#ffffff');
      return { id, features: features.length, props: new Set(parts.map(part => part.feature).filter(feature => feature >= 0)).size, fits: counts[index] === parts.reduce((sum, part) => sum + part.geometry.attributes.position.count, 0) };
    });
  });
  for (const { id, features, props, fits } of report) expect({ id, props, fits }).toEqual({ id, props: features, fits: true });
});

test('the arcade flies without a name, then lets the pilot claim a spot on the board', async ({ page }) => {
  test.setTimeout(180000);
  await page.goto(HOME);
  await toSection(page, 'arcade');
  const stage = page.locator('.game-stage');
  await expect(page.locator('.game-stage canvas')).toBeVisible();
  await expect(stage).toHaveAttribute('data-status', 'idle');
  const launch = page.getByRole('button', { name: /Launch/ });
  await expect(launch).toBeEnabled();
  await launch.click();
  await expect(stage).toHaveAttribute('data-status', 'playing', { timeout: 10000 });
  await expect(stage).toBeFocused();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowLeft');
  await page.screenshot({ path: 'test-results/arcade-playing.png' });
  // Bandit coasts until the asteroid belt wins.
  await expect(stage).toHaveAttribute('data-status', 'over', { timeout: 150000 });
  await expect(page.getByText('Mission over')).toBeVisible();
  const score = await stage.getAttribute('data-score');
  const callsign = page.getByRole('textbox', { name: /Callsign/ });
  const claim = page.getByRole('button', { name: /Claim #|Save flight/ });
  await expect(claim).toBeEnabled();
  await callsign.fill('x');
  await claim.click();
  await expect(page.locator('#pilot-error')).toHaveText('Callsigns need at least 2 letters or numbers.');
  // Callsigns are unique on a shared board, so each run picks its own. Markup is stripped from names.
  const tag = String(Date.now()).slice(-5);
  const pilot = `Test ${tag}`;
  await callsign.fill(`  Test <${tag}>  `);
  await page.screenshot({ path: 'test-results/arcade-over.png' });
  await claim.click();
  await expect(stage).toHaveAttribute('data-status', 'claimed');
  await expect(page.getByText('On the board')).toBeVisible();
  const board = page.locator('.board-list');
  await expect(board.locator('li.me')).toContainText(pilot);
  await expect(board.locator('li.me .pts')).toHaveText(score.padStart(6, '0'));
  await page.screenshot({ path: 'test-results/arcade-claimed.png' });

  // Other boards and a reload still know this pilot.
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(board.locator('li.me')).toContainText(pilot);
  await page.reload();
  await toSection(page, 'arcade');
  await expect(page.locator('.board-list')).toContainText(pilot);
  await expect(page.getByText(`Welcome back, ${pilot}.`)).toBeVisible();
});

// Sectors and power-ups change the rules mid-flight. The dev server exposes the engine so the test
// can jump ahead instead of flying for a minute.
test('a flight warps through the sectors and power-ups change the rules mid-flight', async ({ page }) => {
  await page.goto(HOME);
  await toSection(page, 'arcade');
  const stage = page.locator('.game-stage');
  await page.getByRole('button', { name: /Launch/ }).click();
  await expect(stage).toHaveAttribute('data-status', 'playing', { timeout: 10000 });
  const hud = page.locator('.hud');
  await expect(hud.locator('.hud-sector-name')).toContainText('Asteroid Belt');
  await page.evaluate(() => window.__arcade.debug.shields(3));
  await page.evaluate(() => window.__arcade.debug.warp());
  await expect(hud.locator('.hud-sector-name')).toContainText('Warp jump', { timeout: 10000 });
  // The new sector is announced halfway through the warp; the HUD switches once the warp ends.
  await expect(page.locator('.stage-banner')).toContainText('Ion Nebula', { timeout: 20000 });
  await expect(hud.locator('.hud-sector-name')).toContainText('Ion Nebula', { timeout: 20000 });
  await expect(hud.locator('.hud-combo')).toContainText('scrap ×2');
  await page.evaluate(() => window.__arcade.debug.power('chrono'));
  await expect(page.locator('.stage-banner')).toContainText('Chrono online');
  await expect(hud.locator('.hud-power')).toContainText('Chrono');
  await page.screenshot({ path: 'test-results/arcade-nebula.png' });
});

test('contact and socials have real destinations', async ({ page, context, request }) => {
  await page.route('**/api/contact', route => route.fulfill({ json: { ok: true } }));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(HOME);
  await toSection(page, 'contact');
  await page.getByRole('button', { name: 'Copy email address' }).click();
  await expect(page.locator('.copy-status')).toHaveText('Email copied to clipboard.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('omzala635@gmail.com');
  const contact = page.locator('#contact');
  await expect(contact.locator('.email-row a')).toHaveAttribute('href', 'mailto:omzala635@gmail.com');
  await expect(contact.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/Omzala');
  await expect(contact.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/om-zala/');
  await expect(contact.getByRole('link', { name: /Chat on WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/916351394635');
  const downloadPromise = page.waitForEvent('download');
  await contact.getByRole('link', { name: /Résumé/ }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('OM_ZALA_.pdf');
  const pdf = await request.get('/OM_ZALA_.pdf');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  const form = page.locator('.contact-form');
  await form.getByLabel('Your name').fill('Ada');
  await form.getByLabel('Your email').fill('ada@example.com');
  await form.getByLabel('Message').fill('Hello there');
  await form.getByRole('button', { name: 'Send transmission' }).click();
  await expect(form.locator('.form-note')).toContainText('Message sent!');
});

test('mobile navigation works and nothing overflows sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(HOME);
  await expect(page.getByRole('heading', { level: 1, name: 'Om Zala' })).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const menu = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name: 'Work' }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Things I’ve launched' })).toBeInViewport({ timeout: 10000 });
  for (const width of [320, 375, 414, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`).toBeTruthy();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  // The speech bubble opens to the left of Bandit when there is no room on the right.
  await expect(page.locator('.bubble-spot')).toHaveAttribute('data-side', 'left', { timeout: 15000 });
  await page.screenshot({ path: 'test-results/mobile-hero.png' });
});

test('on phones each project fits its half of the stage, down to small screens', async ({ page }) => {
  for (const [width, height] of [[390, 844], [375, 667], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto(HOME);
    for (const index of [0, 5]) {
      await toProject(page, index);
      const open = page.locator('.project.on');
      await expect(open).toHaveCount(1);
      await expect(page.locator('.project:not(.on)').first()).toBeHidden();
      await expect(open.getByRole('heading', { level: 3 })).toHaveText(index ? 'Task Manager + MOM' : 'Anvee Interiors');
      const link = open.getByRole('link', { name: 'Visit the site' });
      await expect(link).toBeInViewport({ ratio: 1 });
      // Nothing spills over the way out: the last feature ends above the link.
      const last = await open.locator('.features li').last().boundingBox(), way = await link.boundingBox();
      expect(last.y + last.height, `${width}×${height}, project ${index}`).toBeLessThanOrEqual(way.y + 1);
      await expect(page.getByRole('button', { name: 'Next project' })).toBeInViewport({ ratio: 1 });
    }
  }
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('Performance Management');
});

test('reduced motion skips the opening and smooth scrolling and keeps content visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.preloader')).toHaveCount(0);
  await expect(page.locator('.world canvas')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(false);
  await toSection(page, 'contact');
  await expect(page.locator('.contact-form')).toHaveCSS('opacity', '1');
  await expect(page.locator('.pill-box')).not.toHaveClass(/live/);
  await toProject(page, 3);
  await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('AI Skill Events');
});

test('a dropped download is tried again instead of losing the 3D world', async ({ page }) => {
  let drops = 0;
  // Only the plain fetches: the dev server also serves these paths as modules.
  await page.route(/\/assets\/(bandit|cities)\.bin$/, route => (drops++ < 2 ? route.abort('connectionreset') : route.continue()));
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world, null, { timeout: 40000 });
  expect(drops).toBeGreaterThan(2);
  await expect(page.locator('html')).not.toHaveClass(/flat/);
});

test('the page stays usable if WebGL is unavailable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return getContext.call(this, type, ...args);
    };
  });
  await page.goto(HOME);
  await expect(page.locator('html')).toHaveClass(/flat/);
  await expect(page.locator('.hero-name')).toHaveText('Om Zala');
  await expect(page.locator('.hero-raccoon')).toBeVisible();
  await page.getByRole('button', { name: /Poke Bandit/ }).click();
  await expect(page.locator('.bubble')).toHaveText('Wheee! Barrel roll!');
  await toSection(page, 'arcade');
  await expect(page.locator('.game-stage')).toHaveAttribute('data-status', 'unsupported');
  await expect(page.locator('.game-fallback')).toContainText('grounded');
  await toProject(page, 1);
  await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('AgentVisit');
  await expect(page.locator('.work-flat svg')).toBeVisible();
  expect(errors).toEqual([]);
});
