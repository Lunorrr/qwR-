#!/usr/bin/env bash
set -euo pipefail
mkdir -p .playwright-cli /app/applet/tmp/live_bot
rm -f /app/applet/tmp/live_bot/*.jpg /app/applet/tmp/live_bot/telemetry.json

node /app/applet/tmp/rx_server.mjs >/app/applet/tmp/rx_server.log 2>&1 &
RX_PID=$!
trap 'kill $RX_PID 2>/dev/null || true; playwright-cli close 2>/dev/null || true' EXIT
sleep 0.6

playwright-cli open "http://localhost:3000/?autostart=1&intro=0"
playwright-cli resize 1280 720
playwright-cli run-code "async page => {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    localStorage.setItem('lux_cutscene_seen_v1', '1');
    localStorage.setItem('lux_intro_seen_v1', '1');
    localStorage.setItem('lux_welcomed_v1', '1');
    localStorage.setItem('lux_welcome_seen_v1', '1');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);

  // Dismiss any visible onboarding modal cleanly just in case
  for (let pass = 0; pass < 3; pass++) {
    let clicked = false;
    for (const sel of [
      'button:has-text(\"Skip intro\")',
      'button:has-text(\"Enter Portal\")',
      'button:has-text(\"Skip\")',
    ]) {
      const btn = page.locator(sel).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click({ force: true }).catch(() => {});
        clicked = true;
        await page.waitForTimeout(350);
      }
    }
    if (!clicked) break;
  }

  await page.locator('nav[aria-label=\"Quick Launch Dock\"]').waitFor({ state: 'visible', timeout: 8000 });

  let frameIdx = 0;
  const events = [];
  let cx = 640;
  let cy = 360;

  async function postFrame(name, buf) {
    await fetch('http://127.0.0.1:39111/frame?name=' + encodeURIComponent(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: buf,
    });
  }

  async function snap(phase, isClick = false, note = '') {
    const res = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    const bin = Uint8Array.from(atob(res.data), c => c.charCodeAt(0));
    const fname = 'f_' + String(frameIdx).padStart(4, '0') + '.jpg';
    await postFrame(fname, bin);
    events.push({ i: frameIdx, f: fname, x: Math.round(cx), y: Math.round(cy), phase, isClick, note });
    frameIdx++;
  }

  async function glide(tx, ty, steps, phase, settleMs = 18) {
    const sx = cx;
    const sy = cy;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cx = sx + (tx - sx) * e;
      cy = sy + (ty - sy) * e;
      await page.mouse.move(cx, cy);
      await page.waitForTimeout(settleMs);
      await snap(phase, false);
    }
  }

  async function hold(count, phase, waitMs = 28) {
    for (let k = 0; k < count; k++) {
      await page.waitForTimeout(waitMs);
      await snap(phase, false);
    }
  }

  async function boxCenter(locator) {
    const b = await locator.boundingBox();
    if (!b) return { x: cx, y: cy };
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
  }

  // PHASE 1A (0.00s - 1.80s): HOME HERO + 8-BIT CAT CHASE
  await page.mouse.move(cx, cy);
  await hold(6, 'home_intro', 28);
  await glide(930, 240, 12, 'home_cat_chase', 24);
  await glide(350, 420, 14, 'home_cat_chase', 24);

  // PHASE 1B (1.80s - 3.40s): LIGHT / DARK THEME FLIP
  const themeBtn = page.locator('header button[aria-label*=\"Light\"], header button[aria-label*=\"Dark\"]').first();
  const tb = await boxCenter(themeBtn);
  await glide(tb.x, tb.y, 10, 'home_theme_move', 20);
  await page.mouse.click(tb.x, tb.y);
  await page.waitForTimeout(160);
  await snap('home_light', true, 'THEME_LIGHT');
  await hold(10, 'home_light', 26);

  await page.mouse.click(tb.x, tb.y);
  await page.waitForTimeout(160);
  await snap('home_dark', true, 'THEME_DARK');
  await hold(6, 'home_dark', 26);

  // PHASE 1C (3.40s - 6.40s): QUICK LAUNCH DOCK -> LUX CINEMA HERO
  const moviesDock = page.locator('nav[aria-label=\"Quick Launch Dock\"] button', { hasText: 'Movies' }).first();
  const md = await boxCenter(moviesDock);
  await glide(md.x, md.y, 12, 'home_to_movies', 22);
  await page.mouse.click(md.x, md.y);
  await snap('home_to_movies_click', true, 'CLICK_MOVIES');

  await page.waitForSelector('h2:has-text(\"Lux Cinema\")', { timeout: 10000 });
  const watchTrailerBtn = page.locator('button', { hasText: 'Watch Trailer' }).first();
  await watchTrailerBtn.waitFor({ state: 'visible', timeout: 12000 });
  await page.waitForTimeout(950);
  await hold(12, 'cinema_reveal', 28);

  // PHASE 2 (6.40s - 10.20s): CAMERA ZOOM-IN ON CURSOR + SLOW-MO SUSPENSE LOCK
  const wt = await boxCenter(watchTrailerBtn);
  await glide(wt.x - 160, wt.y - 95, 14, 'zoom_approach', 24);
  await glide(wt.x, wt.y, 24, 'zoom_slowmo_glide', 24);
  await hold(14, 'zoom_suspense_lock', 26);

  // PHASE 3 (10.20s - 15.60s): CLICK 'Watch Trailer' -> BOOM DROP!!
  await page.mouse.click(wt.x, wt.y);
  await snap('boom_click', true, 'BOOM_TRAILER');

  await page.waitForSelector('[aria-labelledby=\"trailer-preview-title\"]', { timeout: 8000 });
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(65);
    await snap('trailer_modal_boom', false);
  }

  const launchBtn = page.locator('button', { hasText: 'Launch Full Streaming Player' });
  const lb = await boxCenter(launchBtn);
  await glide(lb.x, lb.y, 12, 'trailer_to_player', 22);
  await page.mouse.click(lb.x, lb.y);
  await snap('player_click', true, 'LAUNCH_PLAYER');
  await page.waitForSelector('button:has-text(\"Back to Cinema\")', { timeout: 8000 });
  await hold(16, 'cinema_player', 35);

  // PHASE 4A (15.60s - 17.80s): GAMES SPOTLIGHT + GTA SEARCH
  const gamesNav = page.locator('aside button[aria-label=\"Games\"]').first();
  const gn = await boxCenter(gamesNav);
  await glide(gn.x, gn.y, 10, 'nav_games', 20);
  await page.mouse.click(gn.x, gn.y);
  await snap('nav_games_click', true, 'CLICK_GAMES');
  await page.waitForSelector('#games-search-input', { timeout: 8000 });
  await hold(10, 'games_spotlight', 28);

  const gSearch = page.locator('#games-search-input');
  const gs = await boxCenter(gSearch);
  await glide(gs.x, gs.y, 10, 'games_search_move', 20);
  await page.mouse.click(gs.x, gs.y);
  await page.keyboard.type('GTA', { delay: 55 });
  await hold(14, 'games_gta_results', 28);

  // PHASE 4B (17.80s - 19.60s): MUSIC STUDIO + 3D DOME + PLAY PROMO MIX
  const musicNav = page.locator('aside button[aria-label=\"Music\"]').first();
  const mn = await boxCenter(musicNav);
  await glide(mn.x, mn.y, 10, 'nav_music', 20);
  await page.mouse.click(mn.x, mn.y);
  await snap('nav_music_click', true, 'CLICK_MUSIC');
  await page.waitForTimeout(600);
  const promoMixBtn = page.locator('button:has-text(\"Play Promo Mix\")').first();
  if (await promoMixBtn.isVisible().catch(() => false)) {
    const pm = await boxCenter(promoMixBtn);
    await glide(pm.x, pm.y, 8, 'music_promo_play', 20);
    await page.mouse.click(pm.x, pm.y);
    await page.waitForTimeout(250);
  }
  await glide(700, 440, 12, 'music_dome', 24);
  await hold(14, 'music_dome', 28);

  // PHASE 4C (19.60s - 20.80s): SETTINGS + 8-BIT CAT LAB
  const setNav = page.locator('aside button[aria-label=\"Settings\"]').first();
  const sn = await boxCenter(setNav);
  await glide(sn.x, sn.y, 9, 'nav_settings', 20);
  await page.mouse.click(sn.x, sn.y);
  await snap('nav_settings_click', true, 'CLICK_SETTINGS');
  await page.waitForTimeout(400);
  const catPreview = page.locator('h3:has-text(\"8-Bit Purple Cat\")').first();
  if (await catPreview.isVisible().catch(() => false)) {
    await catPreview.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
  }
  await glide(640, 360, 10, 'settings_cat', 24);
  await hold(8, 'settings_cat', 26);

  // PHASE 5 (20.80s - 24.00s): RETURN HOME FINALE + 60FPS PROMO SHOWCASE
  const logoHome = page.locator('header button[aria-label=\"Return Home\"]').first();
  const lh = await boxCenter(logoHome);
  await glide(lh.x, lh.y, 10, 'return_home', 20);
  await page.mouse.click(lh.x, lh.y);
  await snap('return_home_click', true, 'CLICK_HOME');
  await page.waitForSelector('h1:has-text(\"Lux Unblocker\")', { timeout: 8000 });
  await glide(640, 460, 14, 'finale_home', 24);
  await hold(16, 'finale_home', 28);

  await fetch('http://127.0.0.1:39111/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ totalFrames: frameIdx, width: 1280, height: 720, events }),
  });
}"
playwright-cli console error
