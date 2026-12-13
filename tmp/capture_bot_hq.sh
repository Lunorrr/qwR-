#!/usr/bin/env bash
set -euo pipefail
mkdir -p .playwright-cli /app/applet/tmp/live_bot /app/applet/tmp/render_60fps
rm -f /app/applet/tmp/live_bot/*.jpg /app/applet/tmp/live_bot/telemetry.json

node /app/applet/tmp/rx_server.mjs >/app/applet/tmp/rx_server.log 2>&1 &
RX_PID=$!
trap 'kill $RX_PID 2>/dev/null || true; playwright-cli close 2>/dev/null || true' EXIT
sleep 0.4

playwright-cli open "http://localhost:3000/?autostart=1&intro=0"
playwright-cli resize 1280 720
playwright-cli run-code "async page => {
  const cdp = await page.context().newCDPSession(page);
  await page.locator('nav[aria-label=\"Quick Launch Dock\"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(800);

  let frameIdx = 0;
  const shots = [];
  const anchors = {};
  let cx = 640;
  let cy = 340;

  async function cap(scene, phase, extra = {}) {
    const res = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
    const fname = 'sc_' + String(frameIdx++).padStart(4, '0') + '.jpg';
    const bin = Uint8Array.from(atob(res.data), c => c.charCodeAt(0));
    await fetch('http://127.0.0.1:39111/frame?name=' + encodeURIComponent(fname), {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: bin,
    });
    shots.push({
      i: shots.length,
      f: fname,
      scene,
      phase,
      cx: Math.round(cx),
      cy: Math.round(cy),
      ...extra,
    });
  }

  async function moveAndCap(tx, ty, steps, scene, phase, waitMs = 35) {
    const sx = cx;
    const sy = cy;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cx = sx + (tx - sx) * e;
      cy = sy + (ty - sy) * e;
      await page.mouse.move(cx, cy);
      if (waitMs > 0) await page.waitForTimeout(waitMs);
      await cap(scene, phase);
    }
  }

  async function boxCenter(locator) {
    const b = await locator.boundingBox();
    if (!b) return { x: cx, y: cy, w: 40, h: 40 };
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5, w: b.width, h: b.height };
  }

  // SCENE 1: HOME HERO + 8-BIT CAT CHASE (dark mode)
  await page.mouse.move(cx, cy);
  await page.waitForTimeout(200);
  await cap('home_intro', 'idle');
  await moveAndCap(960, 260, 10, 'home_intro', 'cat_chase', 35);
  await moveAndCap(460, 390, 10, 'home_intro', 'cat_chase', 35);

  // SCENE 2: THEME FLIP (DARK -> LIGHT -> DARK -> CLICK MOVIES)
  const themeBtn = page.locator('header button[aria-label*=\"Light\"], header button[aria-label*=\"Dark\"]').first();
  const tb = await boxCenter(themeBtn);
  anchors.themeBtn = tb;
  await moveAndCap(tb.x, tb.y, 10, 'theme_flip', 'to_theme_btn', 25);
  await page.mouse.click(tb.x, tb.y);
  await page.waitForTimeout(320);
  await cap('theme_flip', 'light_on', { click: true });
  await moveAndCap(860, 310, 8, 'theme_flip', 'light_hold', 30);

  await moveAndCap(tb.x, tb.y, 8, 'theme_flip', 'back_dark', 25);
  await page.mouse.click(tb.x, tb.y);
  await page.waitForTimeout(300);
  await cap('theme_flip', 'dark_back', { click: true });

  const moviesDock = page.locator('nav[aria-label=\"Quick Launch Dock\"] button', { hasText: 'Movies' }).first();
  const md = await boxCenter(moviesDock);
  anchors.moviesDock = md;
  await moveAndCap(md.x, md.y, 10, 'to_movies', 'glide_movies', 25);
  await page.mouse.click(md.x, md.y);

  // SCENE 3: LUX CINEMA HERO + SPOTLIGHT
  await page.waitForSelector('h2:has-text(\"Lux Cinema\")', { timeout: 12000 });
  const domeBtn = page.locator('button', { hasText: '3D Dome' }).first();
  await domeBtn.waitFor({ state: 'visible', timeout: 12000 });
  await page.waitForTimeout(900);
  await cap('cinema_hero', 'hero_initial');

  // Click another spotlight thumbnail for dynamic poster switch
  const thumbBtns = page.locator('section[aria-label=\"Lux Cinema\"] button[aria-label]');
  const spideyBtn = page.locator('button[aria-label*=\"Spider\"], button[aria-label*=\"Clayface\"]').first();
  if (await spideyBtn.isVisible().catch(() => false)) {
    const sp = await boxCenter(spideyBtn);
    await moveAndCap(sp.x, sp.y, 8, 'cinema_hero', 'pick_film', 25);
    await page.mouse.click(sp.x, sp.y);
    await page.waitForTimeout(650);
    await cap('cinema_hero', 'film_selected', { click: true });
  }
  await moveAndCap(820, 440, 8, 'cinema_hero', 'hero_cruise', 30);

  // SCENE 4: SLOW-MO SUSPENSE LOCK-ON ONTO '3D Dome' BUTTON
  const db = await boxCenter(domeBtn);
  anchors.domeBtn = db;
  await moveAndCap(db.x - 160, db.y + 130, 8, 'slowmo_zoom', 'approach', 25);
  await moveAndCap(db.x, db.y, 18, 'slowmo_zoom', 'lock_on', 25);
  await page.waitForTimeout(180);
  await cap('slowmo_zoom', 'locked_hover');

  // SCENE 5: BOOM!! CLICK '3D Dome' -> 3D CONCAVE CINEMA GLOBE ORBIT
  await page.mouse.click(db.x, db.y);
  await page.waitForSelector('[data-testid=\"concave-dome-stage\"]', { timeout: 10000 });
  await page.waitForTimeout(850);
  await cap('dome_boom', 'dome_open', { click: true });

  // Drag-orbit the 3D Cinema Dome smoothly in real browser!
  const stageBox = await boxCenter(page.locator('[data-testid=\"concave-dome-stage\"]').first());
  anchors.cinemaDome = stageBox;
  await moveAndCap(stageBox.x - 120, stageBox.y - 30, 6, 'dome_boom', 'pre_drag', 20);
  await page.mouse.down();
  await moveAndCap(stageBox.x + 150, stageBox.y + 65, 22, 'dome_boom', 'drag_orbit_1', 20);
  await moveAndCap(stageBox.x - 95, stageBox.y - 50, 18, 'dome_boom', 'drag_orbit_2', 20);
  await page.mouse.up();
  await moveAndCap(stageBox.x + 25, stageBox.y + 15, 8, 'dome_boom', 'settle_orbit', 25);

  // SCENE 6: ARCADE GAMES + GTA III SEARCH
  const gamesNav = page.locator('aside button[aria-label=\"Games\"]').first();
  const gn = await boxCenter(gamesNav);
  await moveAndCap(gn.x, gn.y, 6, 'games_showcase', 'to_games_nav', 20);
  await page.mouse.click(gn.x, gn.y);
  await page.waitForSelector('#games-search-input', { timeout: 10000 });
  await page.waitForTimeout(950);
  await cap('games_showcase', 'games_home', { click: true });

  const gSearch = page.locator('#games-search-input');
  const gs = await boxCenter(gSearch);
  await moveAndCap(gs.x, gs.y, 8, 'games_showcase', 'to_search', 20);
  await page.mouse.click(gs.x, gs.y);
  for (const ch of 'Grand Theft') {
    await page.keyboard.type(ch);
    await page.waitForTimeout(45);
    await cap('games_showcase', 'typing_gta');
  }
  await page.waitForTimeout(450);
  await moveAndCap(460, 420, 8, 'games_showcase', 'gta_results', 25);

  // SCENE 7: MUSIC STUDIO + 2:30 PROMO MIX + 3D ALBUM DOME
  const musicNav = page.locator('aside button[aria-label=\"Music\"]').first();
  const mn = await boxCenter(musicNav);
  await moveAndCap(mn.x, mn.y, 6, 'music_showcase', 'to_music_nav', 20);
  await page.mouse.click(mn.x, mn.y);
  await page.waitForSelector('h2:has-text(\"Music Studio\")', { timeout: 10000 });
  await page.waitForTimeout(900);
  await cap('music_showcase', 'music_home', { click: true });

  const promoMixBtn = page.locator('button:has-text(\"Play Promo Mix\")').first();
  if (await promoMixBtn.isVisible().catch(() => false)) {
    const pm = await boxCenter(promoMixBtn);
    await moveAndCap(pm.x, pm.y, 8, 'music_showcase', 'to_promo_mix', 20);
    await page.mouse.click(pm.x, pm.y);
    await page.waitForTimeout(550);
    await cap('music_showcase', 'promo_deck_playing', { click: true });
  }

  const mDomeBox = await boxCenter(page.locator('[data-testid=\"concave-dome-stage\"]').first());
  await moveAndCap(mDomeBox.x - 110, mDomeBox.y + 10, 6, 'music_showcase', 'pre_music_drag', 20);
  await page.mouse.down();
  await moveAndCap(mDomeBox.x + 140, mDomeBox.y - 45, 20, 'music_showcase', 'music_dome_orbit', 20);
  await page.mouse.up();
  await page.waitForTimeout(200);
  await cap('music_showcase', 'music_settle');

  // SCENE 8: HOME FINALE
  const logoHome = page.locator('header button[aria-label=\"Return Home\"]').first();
  const lh = await boxCenter(logoHome);
  await moveAndCap(lh.x, lh.y, 6, 'finale', 'to_home', 20);
  await page.mouse.click(lh.x, lh.y);
  await page.waitForSelector('h1:has-text(\"Lux Unblocker\")', { timeout: 10000 });
  await page.waitForTimeout(550);
  await moveAndCap(680, 390, 14, 'finale', 'home_settle', 25);

  await fetch('http://127.0.0.1:39111/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width: 1280, height: 720, totalFrames: frameIdx, anchors, shots }),
  });
  console.log('BOT_CAPTURE_COMPLETE', frameIdx);
}"
