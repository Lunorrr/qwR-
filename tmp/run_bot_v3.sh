#!/usr/bin/env bash
set -euo pipefail
mkdir -p .playwright-cli /app/applet/tmp/live_bot
rm -f /app/applet/tmp/bot_raw.webm /app/applet/tmp/live_bot/telemetry.json

node /app/applet/tmp/rx_server.mjs >/app/applet/tmp/rx_server.log 2>&1 &
RX_PID=$!
trap 'kill $RX_PID 2>/dev/null || true; playwright-cli close 2>/dev/null || true' EXIT
sleep 0.5

playwright-cli open "http://localhost:3000/?autostart=1&intro=0"
playwright-cli resize 1280 720
playwright-cli video-start /app/applet/tmp/bot_raw.webm

playwright-cli run-code "async page => {
  await page.evaluate(() => {
    localStorage.setItem('lux_cutscene_seen_v1', '1');
    localStorage.setItem('lux_intro_seen_v1', '1');
    localStorage.setItem('lux_welcomed_v1', '1');
    localStorage.setItem('lux_welcome_seen_v1', '1');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);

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
        await page.waitForTimeout(300);
      }
    }
    if (!clicked) break;
  }

  await page.locator('nav[aria-label=\"Quick Launch Dock\"]').waitFor({ state: 'visible', timeout: 8000 });

  const t0 = Date.now();
  const events = [];
  let cx = 640;
  let cy = 360;

  function logEv(phase, isClick = false, note = '') {
    events.push({
      t: Date.now() - t0,
      x: Math.round(cx),
      y: Math.round(cy),
      phase,
      isClick,
      note,
    });
  }

  async function glide(tx, ty, durationMs, phase) {
    const sx = cx;
    const sy = cy;
    const steps = Math.max(8, Math.round(durationMs / 16));
    const stepMs = durationMs / steps;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cx = sx + (tx - sx) * e;
      cy = sy + (ty - sy) * e;
      await page.mouse.move(cx, cy);
      logEv(phase, false);
      await page.waitForTimeout(Math.max(10, Math.round(stepMs)));
    }
  }

  async function hold(durationMs, phase) {
    const ticks = Math.max(2, Math.round(durationMs / 40));
    for (let k = 0; k < ticks; k++) {
      logEv(phase, false);
      await page.waitForTimeout(40);
    }
  }

  async function boxCenter(locator) {
    const b = await locator.boundingBox();
    if (!b) return { x: cx, y: cy };
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
  }

  // MARK START OF REAL RECORDED PERFORMANCE
  logEv('phase_home_start', false, 'START_HOME');
  await page.mouse.move(cx, cy);
  await hold(450, 'home_intro');
  await glide(940, 240, 650, 'home_cat_chase');
  await glide(340, 420, 750, 'home_cat_chase');

  // THEME LIGHT / DARK FLIP
  const themeBtn = page.locator('header button[aria-label*=\"Light\"], header button[aria-label*=\"Dark\"]').first();
  const tb = await boxCenter(themeBtn);
  await glide(tb.x, tb.y, 480, 'home_theme_move');
  await page.mouse.click(tb.x, tb.y);
  logEv('home_light_click', true, 'THEME_LIGHT');
  await hold(900, 'home_light');

  await page.mouse.click(tb.x, tb.y);
  logEv('home_dark_click', true, 'THEME_DARK');
  await hold(450, 'home_dark');

  // CLICK 'Movies' IN QUICK DOCK -> LUX CINEMA
  const moviesDock = page.locator('nav[aria-label=\"Quick Launch Dock\"] button', { hasText: 'Movies' }).first();
  const md = await boxCenter(moviesDock);
  await glide(md.x, md.y, 520, 'home_to_movies');
  await page.mouse.click(md.x, md.y);
  logEv('click_movies', true, 'CLICK_MOVIES');

  await page.waitForSelector('h2:has-text(\"Lux Cinema\")', { timeout: 10000 });
  const watchTrailerBtn = page.locator('button', { hasText: 'Watch Trailer' }).first();
  await watchTrailerBtn.waitFor({ state: 'visible', timeout: 12000 });
  await hold(1100, 'cinema_reveal');

  // CAMERA ZOOM + SLOW-MO SUSPENSE ON 'Watch Trailer'
  const wt = await boxCenter(watchTrailerBtn);
  logEv('zoom_start', false, 'START_ZOOM');
  await glide(wt.x - 165, wt.y - 90, 600, 'zoom_approach');
  await glide(wt.x, wt.y, 1300, 'zoom_slowmo_glide');
  await hold(900, 'zoom_suspense_lock');

  // CLICK 'Watch Trailer' -> BOOM!!
  await page.mouse.click(wt.x, wt.y);
  logEv('boom_click', true, 'BOOM_TRAILER');

  await page.waitForSelector('[aria-labelledby=\"trailer-preview-title\"]', { timeout: 8000 });
  await hold(1600, 'trailer_modal_boom');

  // LAUNCH FULL STREAMING PLAYER
  const launchBtn = page.locator('button', { hasText: 'Launch Full Streaming Player' });
  const lb = await boxCenter(launchBtn);
  await glide(lb.x, lb.y, 480, 'trailer_to_player');
  await page.mouse.click(lb.x, lb.y);
  logEv('launch_player_click', true, 'LAUNCH_PLAYER');
  await page.waitForSelector('button:has-text(\"Back to Cinema\")', { timeout: 8000 });
  await hold(1400, 'cinema_player');

  // GAMES SPOTLIGHT + GTA SEARCH
  const gamesNav = page.locator('aside button[aria-label=\"Games\"]').first();
  const gn = await boxCenter(gamesNav);
  await glide(gn.x, gn.y, 440, 'nav_games');
  await page.mouse.click(gn.x, gn.y);
  logEv('click_games', true, 'CLICK_GAMES');
  await page.waitForSelector('#games-search-input', { timeout: 8000 });
  await hold(650, 'games_spotlight');

  const gSearch = page.locator('#games-search-input');
  const gs = await boxCenter(gSearch);
  await glide(gs.x, gs.y, 440, 'games_search_move');
  await page.mouse.click(gs.x, gs.y);
  logEv('click_games_search', true, 'SEARCH_GTA');
  await page.keyboard.type('GTA', { delay: 70 });
  await hold(1100, 'games_gta_results');

  // MUSIC STUDIO + 3D DOME + PLAY PROMO MIX
  const musicNav = page.locator('aside button[aria-label=\"Music\"]').first();
  const mn = await boxCenter(musicNav);
  await glide(mn.x, mn.y, 440, 'nav_music');
  await page.mouse.click(mn.x, mn.y);
  logEv('click_music', true, 'CLICK_MUSIC');
  await hold(650, 'music_enter');

  const promoMixBtn = page.locator('button:has-text(\"Play Promo Mix\")').first();
  if (await promoMixBtn.isVisible().catch(() => false)) {
    const pm = await boxCenter(promoMixBtn);
    await glide(pm.x, pm.y, 380, 'music_promo_move');
    await page.mouse.click(pm.x, pm.y);
    logEv('click_promo_mix', true, 'PLAY_PROMO_MIX');
  }
  await glide(700, 440, 520, 'music_dome');
  await hold(1050, 'music_dome');

  // SETTINGS + 8-BIT CAT LAB
  const setNav = page.locator('aside button[aria-label=\"Settings\"]').first();
  const sn = await boxCenter(setNav);
  await glide(sn.x, sn.y, 440, 'nav_settings');
  await page.mouse.click(sn.x, sn.y);
  logEv('click_settings', true, 'CLICK_SETTINGS');
  await hold(450, 'settings_enter');
  const catPreview = page.locator('h3:has-text(\"8-Bit Purple Cat\")').first();
  if (await catPreview.isVisible().catch(() => false)) {
    await catPreview.scrollIntoViewIfNeeded();
  }
  await glide(640, 360, 450, 'settings_cat');
  await hold(750, 'settings_cat');

  // HOME FINALE
  const logoHome = page.locator('header button[aria-label=\"Return Home\"]').first();
  const lh = await boxCenter(logoHome);
  await glide(lh.x, lh.y, 440, 'return_home');
  await page.mouse.click(lh.x, lh.y);
  logEv('click_home', true, 'CLICK_HOME');
  await page.waitForSelector('h1:has-text(\"Lux Unblocker\")', { timeout: 8000 });
  await glide(640, 460, 600, 'finale_home');
  await hold(1400, 'finale_home');
  logEv('phase_end', false, 'END_HOME');

  await fetch('http://127.0.0.1:39111/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width: 1280, height: 720, events }),
  });
}"
playwright-cli video-stop
playwright-cli console error
