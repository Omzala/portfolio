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
// Scrolls to a point on the way home: 0 is the whole Earth, 1 is where the clouds close over Vadodara.
const toZoom = (page, share) => page.evaluate(share => {
  const origin = document.getElementById('origin'), { top, height } = origin.getBoundingClientRect();
  window.scrollTo({ top: top + scrollY + share * (height - origin.firstElementChild.offsetHeight), behavior: 'instant' });
}, share);
// Parks the About stage where the layers of the stack have come together this far: 0 is none of them, 4 is all.
const toLayer = (page, progress) => page.evaluate(progress => {
  const stage = document.getElementById('about-stage').getBoundingClientRect(), pinned = document.querySelector('.about-pin').offsetHeight;
  window.scrollTo({ top: stage.top + scrollY + ((progress + 0.35) / 4.9) * (stage.height - pinned), behavior: 'instant' });
}, progress);
// Scrolls to where the altimeter reads a height on the way up.
const toHeight = (page, metres) => page.evaluate(async metres => {
  const { chapterAt, chapterOf } = await import('/src/lib/journey.js'), wanted = chapterOf(metres);
  let low = 0, high = document.getElementById('work-stage').getBoundingClientRect().top + scrollY;
  for (let i = 0; i < 30; i++) { const middle = (low + high) / 2; if (chapterAt(middle) < wanted) low = middle; else high = middle; }
  window.scrollTo({ top: high, behavior: 'instant' });
}, metres);
// The box a 3D model takes up on screen, in px, measured from its own vertices.
const outline = (page, which) => page.evaluate(which => {
  const { showcase, homecoming, camera } = window.__world, [group, eye] = which === 'stack' ? [showcase.build('stack').group, showcase.camera] : [homecoming.island, camera];
  const { clientWidth, clientHeight } = document.querySelector('.world'), spot = eye.position.clone(), box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, shown: group.visible };
  group.updateMatrixWorld(true);
  group.traverse(({ isMesh, geometry, matrixWorld }) => {
    if (!isMesh) return;
    for (let i = 0; i < geometry.attributes.position.count; i += 3) {
      spot.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(matrixWorld).project(eye);
      const x = (spot.x / 2 + 0.5) * clientWidth, y = (0.5 - spot.y / 2) * clientHeight;
      box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
    }
  });
  return box;
}, which);
const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true };
// Waits until the page has stopped moving and says where that is.
const settled = async page => {
  for (let before = -1; ;) {
    const y = await page.evaluate(() => scrollY);
    if (y === before) return y;
    before = y;
    await page.waitForTimeout(300);
  }
};

test('the opening lifts, then the 3D world and every section render without errors', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.preloader')).toBeVisible();
  const seam = await page.locator('.thread').evaluate(thread => thread.getBoundingClientRect().top / innerHeight);
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 40000 });
  // The thread of light lies on the horizon of the scene it opens onto.
  expect(seam).toBeCloseTo(await page.evaluate(() => { const { camera } = window.__world; return 0.5 - camera.position.clone().set(0, 0, -1e6).project(camera).y / 2; }), 2);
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
  await toProject(page, 5);
  await expect(altimeter.locator('.altimeter-read')).toHaveText(/^[34]\d\d km$/);
  await expect(altimeter.locator('.altimeter-place')).toHaveText('Space station orbit');
  await toZoom(page, 0.84);
  await expect(altimeter.locator('.altimeter-read')).toHaveText(/^2\d km$/);
  await expect(altimeter.locator('.altimeter-place')).toHaveText('Vadodara');
  await page.getByRole('button', { name: 'Back to top' }).click();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 15000 }).toBeLessThan(5);
  // The page ends in daylight, and the header changes colour for it.
  await expect(page.locator('.site-header')).not.toHaveClass(/dawn/);
  await toSection(page, 'contact');
  await expect(page.locator('.site-header')).toHaveClass(/dawn/);
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' })).toHaveAttribute('aria-current', 'true');
});

test('the name turns when dragged and swings back, and a letter spins when clicked', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  const turned = () => page.evaluate(() => window.__world.name.group.rotation.y);
  expect(Math.abs(await turned())).toBeLessThan(0.02);
  await page.mouse.move(700, 180);
  await page.mouse.down();
  await page.mouse.move(1100, 180, { steps: 6 });
  await expect.poll(turned).toBeGreaterThan(0.2);
  await page.mouse.up();
  await expect.poll(async () => Math.abs(await turned()), { timeout: 20000 }).toBeLessThan(0.03);

  const letter = 2;
  const at = await page.evaluate(letter => {
    const { name, camera } = window.__world, spot = camera.position.clone();
    name.letters[letter].getWorldPosition(spot);
    spot.y += 2.6;
    spot.project(camera);
    return [(spot.x / 2 + 0.5) * innerWidth, (0.5 - spot.y / 2) * innerHeight];
  }, letter);
  const spinning = () => page.evaluate(() => window.__world.name.letters.findIndex(({ userData }) => userData.hop < 1));
  expect(await spinning()).toBe(-1);
  await page.mouse.click(...at);
  await expect.poll(spinning).toBe(letter);
  await expect.poll(spinning, { timeout: 20000 }).toBe(-1);
  // Dragging sideways is for the name, so a finger can still scroll the page up and down from here.
  await expect(page.locator('#home')).toHaveCSS('touch-action', 'pan-y');
});

test('the climb passes each landmark just as the altimeter reads its height', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  for (const [metres, reading, name] of [[828, /^82\d m$/, 'Burj Khalifa'], [8849, /^8\.8 km$/, 'Mount Everest']]) {
    await toHeight(page, metres);
    await expect(page.locator('.altimeter-read')).toHaveText(reading);
    const level = page.locator('.level', { hasText: name });
    await expect(level).toHaveCSS('visibility', 'visible');
    // It is at eye level: near the middle of the screen, facing the visitor.
    await expect.poll(() => level.evaluate(node => { const { top, bottom } = node.getBoundingClientRect(); return Math.abs((top + bottom) / 2 / innerHeight - 0.6); })).toBeLessThan(0.1);
  }
  // Nothing of it stays behind when the page jumps ahead.
  await toSection(page, 'work');
  for (const level of await page.locator('.level').all()) await expect(level).toHaveCSS('visibility', 'hidden');
});

test('the stack in About comes together layer by layer and never covers its words', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  // Whether each layer has met the one below. The ones that have not float a little, about 0.9 above where they belong.
  const gaps = () => page.evaluate(() => { const heights = window.__world.showcase.build('stack').layers.map(({ position }) => position.y); return heights.slice(1).map((y, i) => (y - heights[i] > 0.7 ? 'apart' : y - heights[i] < 0.02 ? 'met' : 'between')); });
  const open = page.locator('.layer.on');
  await toLayer(page, 0);
  await expect(open).toHaveCount(0);
  await expect.poll(gaps).toEqual(['apart', 'apart', 'apart']);
  for (const [progress, name, apart] of [[2, 'The APIs', ['met', 'apart', 'apart']], [3, 'The interface', ['met', 'met', 'apart']], [4, 'The AI', ['met', 'met', 'met']]]) {
    await toLayer(page, progress);
    await expect(open.getByRole('button')).toHaveText(name);
    await expect.poll(gaps, { message: name }).toEqual(apart);
  }
  // A layer can be picked by name too.
  await page.locator('.layers').getByRole('button', { name: 'The schema' }).click();
  await expect(open.getByRole('button')).toHaveText('The schema');

  for (const [width, height] of [[1440, 900], [1024, 768], [820, 1180], [390, 664], [360, 560], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const progress of [0, 4]) {
      await toLayer(page, progress);
      const clear = async () => {
        const [model, words] = [await outline(page, 'stack'), await page.locator(progress ? '.layer.on' : '.about-intro .reveal-text').boundingBox()];
        return { shown: model.shown, inside: model.top > 20 && model.right < width + 4 && model.left > -4, clear: model.bottom <= words.y + 6 || model.left >= words.x + words.width - 6, fits: words.y + words.height <= height };
      };
      await expect.poll(clear, { message: `${width}×${height}, ${progress} layers` }).toEqual({ shown: true, inside: true, clear: true, fits: true });
    }
  }
});

test('Bandit looks over the top of the chat, and thinks when it does', async ({ page }) => {
  await page.route('**/api/chat', async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.fulfill({ json: { reply: 'I build full-stack apps.' } }); });
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  for (const [width, height] of [[1440, 900], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { const { top } = document.querySelector('.terminal').getBoundingClientRect(); window.scrollTo({ top: scrollY + top - innerHeight * 0.45, behavior: 'instant' }); });
    const read = () => page.evaluate(() => {
      const { bandit, camera } = window.__world, card = document.querySelector('.terminal').getBoundingClientRect(), spot = camera.position.clone(), world = document.querySelector('.world');
      const place = (group, up) => { group.getWorldPosition(spot); spot.y += up * bandit.root.scale.y; spot.project(camera); return { x: (spot.x / 2 + 0.5) * world.clientWidth, y: (0.5 - spot.y / 2) * world.clientHeight }; };
      const face = place(bandit.neck, 0.64), feet = place(bandit.root, 0);
      return { shown: bandit.root.visible, face: face.y < card.top && face.y > 0, feet: feet.y > card.top + 20, beside: face.x > card.left && face.x < card.right };
    });
    await expect.poll(read, { message: `${width}×${height}` }).toEqual({ shown: true, face: true, feet: true, beside: true });
  }
  const mood = () => page.evaluate(() => window.__world.live.perch.mood);
  expect(await mood()).toBe('idle');
  await page.getByRole('button', { name: 'What have you built?' }).click();
  await expect.poll(mood).toBe('thinking');
  await expect.poll(mood).toBe('hello');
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

test('on a phone the tools slide whichever way it is tipped, and an iPhone asks first', async ({ browser }) => {
  // Most phones simply say how they are held. An iPhone says nothing until its owner has agreed, from a tap.
  for (const asks of [false, true]) {
    const context = await browser.newContext(phone), page = await context.newPage();
    await page.addInitScript(asks => { window.__asked = !asks; window.DeviceOrientationEvent.requestPermission = async () => { window.__asked = true; return 'granted'; }; }, asks);
    await page.goto(HOME);
    await page.locator('.toolbelt').scrollIntoViewIfNeeded();
    await page.locator('.karman').scrollIntoViewIfNeeded();
    await expect(page.locator('.pill-box.live .pill')).toHaveCount(11);
    await expect(page.locator('.karman')).not.toContainText('Tip your phone');
    const tip = (beta, gamma) => page.evaluate(([beta, gamma]) => { if (window.__asked) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma })); }, [beta, gamma]);
    const button = page.getByRole('switch', { name: 'Tilt' });
    if (asks) {
      await button.click();
      expect(await page.evaluate(() => window.__asked)).toBe(true);
    }
    const middle = () => page.evaluate(() => { const tiles = [...document.querySelectorAll('.pill-box .pill')].map(pill => pill.getBoundingClientRect()); return tiles.reduce((sum, { left, width }) => sum + left + width / 2, 0) / tiles.length; });
    // Right edge down, then left.
    await expect.poll(async () => { await tip(10, 70); return middle(); }, { timeout: 20000 }).toBeGreaterThan(230);
    await expect(page.locator('.karman')).toContainText('Tip your phone and they slide.');
    await expect(button).toHaveCount(0);
    await expect.poll(async () => { await tip(10, -70); return middle(); }, { timeout: 20000 }).toBeLessThan(160);
    await context.close();
  }
});

test('all nine projects circle under the heading, and tapping one goes to it', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  for (const [width, height] of [[1440, 900], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { const { top } = document.querySelector('.work-head').getBoundingClientRect(); window.scrollTo({ top: scrollY + top, behavior: 'instant' }); });
    // The middle of the part of a project that can be tapped, or null when none of it is in reach.
    const find = index => page.evaluate(index => {
      const { left, right, top, bottom } = document.querySelector('.work-ring').getBoundingClientRect(), hits = [];
      for (let y = top + 10; y < Math.min(bottom, innerHeight) - 10; y += 8) for (let x = left + 10; x < right - 10; x += 8) if (window.__world.live.work.pick(x, y) === index) hits.push([x, y]);
      return hits.length ? [0, 1].map(axis => hits.reduce((sum, hit) => sum + hit[axis], 0) / hits.length) : null;
    }, index);
    for (let index = 0; index < 9; index++) await expect.poll(() => find(index), { message: `${width}×${height}, project ${index}` }).not.toBeNull();
    expect(await page.evaluate(() => window.__world.showcase.scene.children.filter(({ isGroup, visible }) => isGroup && visible).length)).toBe(9);
    // The ring turns by itself until the pointer comes over it, and then waits to be picked from.
    const spin = () => page.evaluate(() => window.__world.showcase.scene.children.filter(({ isGroup, visible }) => isGroup && visible)[1].position.x);
    await page.mouse.move(width / 2, height * 0.7);
    await expect.poll(async () => { const before = await spin(); await page.waitForTimeout(300); return Math.abs(await spin() - before); }).toBeLessThan(0.004);
    await page.mouse.click(...await find(1));
    await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('AgentVisit', { timeout: 15000 });
    await settled(page);
    await expect(page.locator('.project.on')).toBeInViewport();
  }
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

test('on laptops and tablets the list of projects always ends above the buttons', async ({ page }) => {
  await page.goto(HOME);
  for (const [width, height] of [[960, 600], [1280, 640], [1280, 720], [1366, 768], [1024, 768], [1080, 810], [1180, 746], [1536, 864], [1440, 900], [1920, 1080]]) {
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
  // The mothership's shading is baked the same way.
  const ship = await page.evaluate(async () => {
    const [{ buildShip }, file] = await Promise.all([import('/src/three/ship.js'), fetch('/src/assets/ship.bin').then(response => response.arrayBuffer())]);
    const models = Object.entries(buildShip()), counts = new Uint32Array(file.slice(0, models.length * 4));
    return models.map(([part, geometry], i) => ({ part, fits: counts[i] === geometry.attributes.position.count }));
  });
  for (const { part, fits } of ship) expect({ part, fits }).toEqual({ part, fits: true });
});

test('the way home is one even zoom, from the whole Earth down to Vadodara', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  // It never backs up, and in between every step of the scroll brings the ground closer by about the same share.
  const { down, steps } = await page.evaluate(async () => {
    const { approachAt } = await import('/src/lib/journey.js'), closer = (from, to) => Math.log(approachAt(from) / approachAt(to));
    return { down: Array.from({ length: 80 }, (_, i) => closer(3.4 + i * 0.02, 3.42 + i * 0.02)), steps: Array.from({ length: 24 }, (_, i) => closer(4.2 + i * 0.02, 4.22 + i * 0.02)) };
  });
  expect(Math.min(...down)).toBeGreaterThan(0);
  expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.25);

  await toZoom(page, 0.05);
  await expect(page.locator('.origin-intro')).toHaveText('And this is home.');
  await expect(page.locator('.origin-intro')).toHaveCSS('opacity', '1');
  await toZoom(page, 0.42);
  await expect(page.locator('.origin-intro')).toHaveCSS('opacity', '0');
  await expect(page.locator('.place', { hasText: 'Gujarat' })).toHaveCSS('visibility', 'visible');

  for (const [width, height] of [[1440, 900], [390, 664], [320, 568], [844, 390]]) {
    const where = `${width}×${height}`;
    await page.setViewportSize({ width, height });
    await toZoom(page, 0.84);
    const card = page.locator('.origin-card');
    await expect(card, where).toHaveCSS('opacity', '1');
    await expect(card, where).toBeInViewport({ ratio: 1 });
    await expect(card).toContainText('Vadodara, Gujarat');
    await expect(card).toContainText('I’m Om Zala, and this is where I’m from.');
    // The pin stands on the city, near the middle, and nothing covers it, the landmarks or their names.
    const read = () => page.evaluate(() => {
      const { left, right, top } = document.querySelector('.origin-card').getBoundingClientRect(), covered = ({ x, y }) => x > left - 6 && x < right + 6 && y > top - 6;
      const spots = [...document.querySelectorAll('.place-spot')].map(spot => { const name = spot.firstChild.getBoundingClientRect(); return { shown: spot.style.opacity === '1', free: !covered(spot.getBoundingClientRect()), inside: name.left >= 0 && name.right <= innerWidth }; });
      const pin = document.querySelector('.pin').getBoundingClientRect();
      return { spots, pin: { middle: Math.abs(pin.x / innerWidth - 0.5) < 0.12 && Math.abs(pin.y / innerHeight - 0.5) < 0.2, free: !covered(pin) } };
    });
    const good = { shown: true, free: true, inside: true };
    await expect.poll(read, { message: where }).toEqual({ spots: [good, good, good], pin: { middle: true, free: true } });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await toZoom(page, 0.84);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/vadodara.png' });
  await toSection(page, 'contact');
  await expect(page.getByRole('heading', { level: 2, name: /Let’s build/ })).toBeInViewport();
});

test('Vadodara floats clear of its caption at sunrise, and a sent message goes up as a kite', async ({ page }) => {
  await page.route('**/api/contact', route => route.fulfill({ json: { ok: true } }));
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  for (const [width, height] of [[1440, 900], [1280, 640], [820, 1180], [390, 664], [360, 560], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await toSection(page, 'arrival');
    const read = async () => {
      const island = await outline(page, 'island'), line = await page.locator('.arrival-line').boundingBox();
      return { shown: island.shown, inside: island.left > -4 && island.right < width + 4 && island.top > 0, clear: island.bottom <= line.y + 4, reads: line.y + line.height <= height };
    };
    await expect.poll(read, { message: `${width}×${height}` }).toEqual({ shown: true, inside: true, clear: true, reads: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await toSection(page, 'contact');
  const launched = () => page.evaluate(() => window.__world.homecoming.uniforms.uLaunch.value);
  expect(await launched()).toBe(0);
  const form = page.locator('.contact-form');
  await form.getByLabel('Your name').fill('Ada');
  await form.getByLabel('Your email').fill('ada@example.com');
  await form.getByLabel('Message', { exact: true }).fill('Hello');
  await form.getByRole('button', { name: 'Send transmission' }).click();
  await expect(form.getByRole('status')).toContainText('Your kite is up');
  await expect.poll(launched, { timeout: 30000 }).toBe(1);
  // By then the island has gone by, and Bandit is on the way to the landing.
  expect((await outline(page, 'island')).shown).toBe(false);
});

test('the mothership can be turned by hand', async ({ page }) => {
  await page.goto(HOME);
  await toSection(page, 'mothership');
  await page.waitForFunction(() => window.__ship, null, { timeout: 40000 });
  const heading = () => page.evaluate(() => window.__ship.ship.rotation.y);
  await page.waitForTimeout(600);
  const before = await heading();
  await page.mouse.move(700, 420);
  await page.mouse.down();
  await page.mouse.move(1000, 420, { steps: 5 });
  await expect.poll(heading).toBeGreaterThan(before + 1);
  await page.mouse.up();
});

test('one 3D scene gives way to the next without the picture jumping', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  await page.evaluate(() => window.__world.earth);
  for (const [width, height] of [[960, 600], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => { const canvas = window.__world.renderer.domElement; return Math.abs(canvas.width / canvas.height - canvas.clientWidth / canvas.clientHeight) < 0.01; });
    // Desert to orbit, orbit to the whole Earth, and the city back to the salt: the average change per pixel, out of 255.
    const jumps = await page.evaluate(() => [0.66, 3.36, 5].map(swap => {
      const { renderer, hold } = window.__world, gl = renderer.getContext(), { width, height } = renderer.domElement;
      const [before, after] = [swap - 0.001, swap + 0.001].map(chapter => {
        const pixels = new Uint8Array(width * height * 4);
        hold(chapter, 12);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      });
      return before.reduce((sum, value, i) => sum + Math.abs(value - after[i]), 0) / (width * height * 3);
    }));
    expect(Math.max(...jumps), `${width}×${height}: ${jumps.map(jump => jump.toFixed(2))}`).toBeLessThan(2);
  }
});

test('a notch of the wheel goes the same distance everywhere, and a spinning wheel never runs away with the page', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  await page.mouse.move(14, 450);
  const moved = [];
  for (const id of ['home', 'about', 'work-stage', 'mothership', 'origin', 'contact']) {
    await toSection(page, id);
    const from = await settled(page);
    await page.mouse.wheel(0, 100);
    moved.push(await settled(page) - from);
  }
  expect(Math.max(...moved) - Math.min(...moved), `moved ${moved}`).toBeLessThanOrEqual(2);
  expect(moved[0]).toBeGreaterThan(70);
  expect(moved[0]).toBeLessThan(130);
  // Thirty-odd screens' worth of wheel in one go, as a free-spinning one can send, gets about half a screen.
  await toSection(page, 'work-stage');
  const from = await settled(page);
  await page.evaluate(() => { for (let i = 0; i < 25; i++) document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 1200, bubbles: true, cancelable: true })); });
  const gone = await settled(page) - from;
  expect(gone).toBeGreaterThan(200);
  expect(gone).toBeLessThan(900 * 0.6);
});

test('a link to somewhere far off cuts there instead of racing past everything', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  await page.evaluate(() => { window.__seen = new Set(); window.addEventListener('scroll', () => window.__seen.add(Math.round(scrollY / innerHeight))); });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' }).click();
  await expect(page.locator('.cut')).toHaveCount(1);
  await expect(page.locator('.cut')).toHaveCount(0, { timeout: 15000 });
  await expect(page.getByRole('heading', { level: 2, name: /Let’s build/ })).toBeInViewport();
  await expect(page.locator('#contact')).toBeFocused();
  // Nothing in between went by.
  expect(await page.evaluate(() => window.__seen.size)).toBeLessThanOrEqual(2);
});

test('every 3D scene is drawn at the full resolution of a sharp screen', async ({ browser }) => {
  test.setTimeout(180000);
  const page = await browser.newPage({ viewport: { width: 640, height: 440 }, deviceScaleFactor: 2 });
  await page.goto('/?nointro&quality=high');
  await page.waitForFunction(() => window.__world, null, { timeout: 60000 });
  const dots = selector => page.evaluate(selector => { const canvas = document.querySelector(selector); return canvas ? canvas.width / canvas.clientWidth : 0; }, selector);
  await expect.poll(() => dots('.world canvas'), { timeout: 30000 }).toBeCloseTo(2, 1);
  for (const [place, canvas] of [['.toolbelt', '.toolbelt.solid canvas'], ['#mothership', '#mothership canvas'], ['.game-stage', '.game-stage canvas']]) {
    await page.locator(place).scrollIntoViewIfNeeded();
    await expect.poll(() => dots(canvas), { timeout: 60000, message: canvas }).toBeCloseTo(2, 1);
  }
  await page.close();
});

test('without a graphics card the picture is sharp whenever the page rests', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  const dots = () => page.evaluate(() => { const { domElement } = window.__world.renderer; return domElement.width / domElement.clientWidth; });
  await toProject(page, 3);
  await expect.poll(dots, { timeout: 30000 }).toBe(1);
  expect(await page.evaluate(() => document.fonts.check('640 40px "Mona Sans Variable"'))).toBe(true);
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
  // Launching brings the whole stage into view, because in flight a finger on it steers instead of scrolling.
  await expect(stage).toBeInViewport({ ratio: 1 });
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

// A busy browser can hand over several visibility reports at once, oldest first. They are all held back here until
// the page has scrolled, so the first thing the arcade hears is "off screen" and "on screen" together.
test('the arcade starts even when visibility reports arrive all at once', async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.IntersectionObserver, late = [];
    window.__held = [];
    window.IntersectionObserver = class extends Native {
      constructor(callback, options) {
        let mine = [];
        const deliver = () => { const batch = mine; mine = []; if (batch.length) callback(batch, this); };
        super(entries => { mine.push(...entries); if (window.__held) window.__held.push(...entries); else deliver(); }, options);
        late.push(deliver);
      }
    };
    window.__catchUp = () => { window.__held = null; late.forEach(deliver => deliver()); };
  });
  const reports = count => page.waitForFunction(count => window.__held.filter(entry => entry.target.matches('.game-stage')).length === count, count);
  await page.goto(HOME);
  await reports(1);
  await toSection(page, 'arcade');
  await reports(2);
  await page.evaluate(() => window.__catchUp());
  await expect(page.getByRole('button', { name: /Launch/ })).toBeEnabled({ timeout: 30000 });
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
  // The board says how high up each stop is, and that is what the altimeter reads on getting there.
  const promised = parseInt(await menu.getByRole('link', { name: 'Work' }).locator('b').textContent(), 10);
  expect(promised).toBeGreaterThan(100);
  await menu.getByRole('link', { name: 'Work' }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Things I’ve launched' })).toBeInViewport({ timeout: 10000 });
  await settled(page);
  expect(Math.abs(parseInt(await page.locator('.altimeter-read').textContent(), 10) - promised)).toBeLessThanOrEqual(3);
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

// Where the open project's parts are on screen, in px from the top. The miniature is measured from its own vertices.
const layout = page => page.evaluate(() => {
  const box = selector => { const element = document.querySelector(selector), { top, bottom, left, right } = element.getBoundingClientRect(); return element.offsetParent ? { top, bottom, left, right } : null; };
  const { scene, camera } = window.__world.showcase, spot = camera.position.clone(), model = { top: Infinity, bottom: -Infinity };
  scene.children.filter(child => child.isGroup && child.visible).forEach(group => group.traverse(({ isMesh, geometry, matrixWorld }) => {
    if (!isMesh) return;
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      const y = (0.5 - spot.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(matrixWorld).project(camera).y / 2) * document.querySelector('.world').clientHeight;
      model.top = Math.min(model.top, y); model.bottom = Math.max(model.bottom, y);
    }
  }));
  return { model, filters: box('.filters'), title: box('.project.on h3 button'), last: box('.project.on .features li:last-child'), way: box('.project.on .project-body > .magnetic, .project.on .private-note'), nav: box('.work-nav'), height: innerHeight };
});

test('on phones every project fits: miniature, story and the way on, down to small screens', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  // What an iPhone and two small phones show with the address bar in place, and a taller one without it.
  for (const [width, height] of [[390, 664], [375, 553], [360, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (let index = 0; index < 9; index++) {
      const where = `${width}×${height}, project ${index}`;
      await toProject(page, index);
      await expect(page.locator('.project').nth(index)).toHaveClass(/\bon\b/);
      await expect(page.locator('.project:not(.on)').first()).toBeHidden();
      // The miniature comes to rest between the filters and the title.
      await expect.poll(async () => { const { model, filters, title } = await layout(page); return model.top >= (filters?.bottom ?? 64) && model.bottom <= title.top; }, { message: `${where}, miniature` }).toBe(true);
      const { model, last, way, nav, height: screen } = await layout(page);
      expect(model.bottom - model.top, `${where}, size of the miniature`).toBeGreaterThan(110);
      expect(last.bottom, `${where}, features end above the way out`).toBeLessThanOrEqual(way.top + 1);
      expect(way.right, `${where}, the way out stays clear of the arrows`).toBeLessThanOrEqual(nav.left);
      expect(Math.max(way.bottom, nav.bottom), `${where}, bottom row`).toBeLessThanOrEqual(screen);
    }
  }
  await toProject(page, 5);
  await page.getByRole('button', { name: 'Next project' }).click();
  await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('Performance Management');
});

test('on a phone held sideways the intro and the projects fit, and the header makes way', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 340 });
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  for (const name of ['See the work', 'Play the arcade']) await expect(page.getByRole('link', { name })).toBeInViewport({ ratio: 1 });
  for (const [width, height] of [[844, 340], [667, 331], [932, 370]]) {
    await page.setViewportSize({ width, height });
    for (const index of [0, 4, 6]) {
      const where = `${width}×${height}, project ${index}`;
      await toProject(page, index);
      await expect(page.locator('.project').nth(index)).toHaveClass(/\bon\b/);
      const { last, way, nav, height: screen } = await layout(page);
      expect(last.bottom, `${where}, features end above the way out`).toBeLessThanOrEqual(way.top + 1);
      expect(way.right <= nav.left || way.bottom <= nav.top, `${where}, the way out stays clear of the arrows`).toBe(true);
      expect(Math.max(way.bottom, nav.bottom), `${where}, bottom row`).toBeLessThanOrEqual(screen);
    }
  }
  await expect(page.locator('.site-header')).not.toBeInViewport();
  await page.evaluate(() => window.scrollBy({ top: -60, behavior: 'instant' }));
  await expect(page.locator('.site-header')).toBeInViewport({ ratio: 1 });
});

// More of the page shows once a phone's address bar slides away. Chromium has no such bar, so the heights an iPhone
// reports with and without it (`svh`, and `lvh` or `vh`) are written into the styles here.
test('a phone’s address bar can come and go without the scene being resized or reframed', async ({ page }) => {
  await page.route('**/src/styles.css*', async route => {
    const response = await route.fetch(), px = height => (_, share) => `${(share * height) / 100}px`;
    await route.fulfill({ response, body: (await response.text()).replace(/([\d.]+)svh/g, px(664)).replace(/([\d.]+)l?vh/g, px(745)) });
  });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  const look = () => page.evaluate(() => {
    const { renderer: { domElement: canvas }, camera, state, live } = window.__world;
    return { canvas: [canvas.width, canvas.height, canvas.clientHeight], camera: camera.position.toArray().map(Math.round), chapter: state.chapter.toFixed(3), progress: live.work.progress.toFixed(3), room: live.work.band };
  });
  for (const place of [() => toSection(page, 'home'), () => toProject(page, 3), () => toSection(page, 'contact')]) {
    await page.setViewportSize({ width: 390, height: 664 });
    await place();
    await page.waitForTimeout(1200);
    const before = await look();
    expect(before.canvas[2]).toBe(745);
    await page.setViewportSize({ width: 390, height: 745 });
    await page.waitForTimeout(600);
    expect(await look()).toEqual(before);
  }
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
  // The stack goes from one whole step to the next, with nothing in between.
  await toLayer(page, 2.3);
  await expect.poll(() => page.evaluate(() => window.__world.live.about.progress)).toBe(2);
  await expect(page.locator('.level').first()).toHaveCSS('visibility', 'hidden');
  // The way home is two still pictures: the whole Earth, then the city.
  const height = async share => { await toZoom(page, share); await page.waitForTimeout(200); return page.evaluate(() => Math.round(window.__world.orbit.uniforms.uEye.value.length())); };
  const heights = [await height(0.1), await height(0.35), await height(0.6), await height(0.84)];
  expect(heights[1]).toBe(heights[0]);
  expect(heights[3]).toBe(heights[2]);
  expect(heights[0]).toBeGreaterThan(10000);
  expect(heights[3]).toBeLessThan(60);
  await expect(page.locator('.origin-card')).toHaveCSS('opacity', '1');
});

test('a dropped download is tried again instead of losing the 3D world', async ({ page }) => {
  let drops = 0;
  // Only the plain fetches: the dev server also serves these paths as modules.
  await page.route(/\/assets\/(bandit|shading)\.bin$/, route => (drops++ < 2 ? route.abort('connectionreset') : route.continue()));
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world, null, { timeout: 40000 });
  expect(drops).toBeGreaterThan(2);
  await expect(page.locator('html')).not.toHaveClass(/flat/);
});

test('losing the graphics card costs nothing if it comes back, and leaves the flat page if it does not', async ({ page }) => {
  await page.goto(HOME);
  await page.waitForFunction(() => window.__world);
  await expect(page.getByRole('button', { name: /Poke Bandit/ })).toBeVisible();
  // The average colour of the stem of the L, read back from the canvas. It shows whether the letters are lit properly.
  const tone = () => page.evaluate(() => {
    const { renderer, draw } = window.__world, gl = renderer.getContext(), { width, height } = renderer.domElement, w = Math.round(width * 0.02), h = Math.round(height * 0.06), pixels = new Uint8Array(w * h * 4);
    draw(0);
    gl.readPixels(Math.round(width * 0.716), Math.round(height * 0.4), w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return [0, 1, 2].map(channel => pixels.filter((_, i) => i % 4 === channel).reduce((sum, value) => sum + value, 0) / (w * h));
  });
  const before = await tone();
  await page.evaluate(() => { window.__card = window.__world.renderer.getContext().getExtension('WEBGL_lose_context'); window.__card.loseContext(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__card.restoreContext());
  await expect.poll(async () => Math.max(...(await tone()).map((value, channel) => Math.abs(value - before[channel]))), { timeout: 20000 }).toBeLessThan(4);

  await page.evaluate(() => window.__card.loseContext());
  await expect(page.locator('html')).toHaveClass(/flat/, { timeout: 15000 });
  await expect(page.locator('.hero-name')).toHaveText('Om Zala');
  // Bandit's button goes along, from the model to the drawing.
  const middle = async locator => { const { x, width } = await locator.boundingBox(); return x + width / 2; };
  expect(Math.abs(await middle(page.getByRole('button', { name: /Poke Bandit/ })) - await middle(page.locator('.hero-raccoon')))).toBeLessThan(10);
});

test('a graphics driver that turns the shaders down gets the flat page, not a black one', async ({ page }) => {
  await page.addInitScript(() => {
    const { LINK_STATUS, prototype } = WebGL2RenderingContext, ask = prototype.getProgramParameter;
    prototype.getProgramParameter = function (program, name) { return name === LINK_STATUS ? false : ask.call(this, program, name); };
  });
  await page.goto(HOME);
  await expect(page.locator('html')).toHaveClass(/flat/, { timeout: 40000 });
  await expect(page.locator('.hero-name')).toHaveText('Om Zala');
  await expect(page.locator('.world')).toHaveCount(0);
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
  // The stack is drawn in CSS, and what only the 3D world could fill is left out.
  await toLayer(page, 3);
  await expect(page.locator('.flat-stack i.in')).toHaveCount(3);
  await expect(page.locator('.work-ring, #arrival, .level')).toHaveCount(0);
  await toSection(page, 'arcade');
  await expect(page.locator('.game-stage')).toHaveAttribute('data-status', 'unsupported');
  await expect(page.locator('.game-fallback')).toContainText('grounded');
  await toProject(page, 1);
  await expect(page.locator('.project.on').getByRole('heading', { level: 3 })).toHaveText('AgentVisit');
  await expect(page.locator('.work-flat svg')).toBeVisible();
  await toSection(page, 'origin');
  await expect(page.locator('.origin-flat')).toBeVisible();
  await expect(page.locator('.origin-card')).toHaveCSS('opacity', '1');
  await expect(page.locator('.origin-card')).toContainText('Vadodara, Gujarat');
  expect(errors).toEqual([]);
});
