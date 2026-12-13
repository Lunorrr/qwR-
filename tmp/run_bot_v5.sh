#!/usr/bin/env bash
set -euo pipefail
mkdir -p .playwright-cli /app/applet/tmp/live_bot
rm -f /app/applet/tmp/live_bot/*.jpg /app/applet/tmp/live_bot/telemetry.json

node /app/applet/tmp/rx_server.mjs >/app/applet/tmp/rx_server.log 2>&1 &
RX_PID=$!
trap 'kill $RX_PID 2>/dev/null || true; playwright-cli close 2>/dev/null || true' EXIT
sleep 0.5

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

  let frameIdx = 0;
  let recording = true;
  const frames = [];
  const events = [];
  let cx = 640;
  let cy = 360;
  let t0 = Date.now();
  const pendingUploads = [];

  function saveFrameData(data, nowMs) {
    const idx = frameIdx++;
    const fname = 'sc_' + String(idx).padStart(4, '0') + '.jpg';
    frames.push({ i: idx, f: fname, t: nowMs - t0 });
    const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const p = fetch('http://127.0.0.1:39111/frame?name=' + encodeURIComponent(fname), {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: bin,
    }).catch(() => {});
    pendingUploads.push(p);
  }

  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!recording) return;
    saveFrameData(data, Date.now());
  });

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 94,
    maxWidth: 1280,
    maxHeight: 720,
    everyNthFrame: 1,
  });

  t0 = Date.now();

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

  async function snap(phase, note = '') {
    try {
      const res = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
      if (res && res.data) saveFrameData(res.data, Date.now());
    } catch {}
    logEv(phase, false, note);
  }

  async function glide(tx, ty, steps, phase, waitMs = 20) {
    const sx = cx;
    const sy = cy;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cx = sx + (tx - sx) * e;
      cy = sy + (ty - sy) * e;
      await page.mouse.move(cx, cy);
      logEv(phase, false);
      if (waitMs > 0) await page.waitForTimeout(waitMs);
    }
  }

  async function hold(ms, phase) {
    logEv(phase, false);
    await page.waitForTimeout(ms);
    logEv(phase, false);
  }

  async function boxCenter(locator) {
    const b = await locator.boundingBox();
    if (!b) return { x: cx, y: cy };
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
  }

  // PHASE 1A: HOME HERO + 8-BIT CAT CHASE
  logEv('phase_home_start', false, 'START_HOME');
  await page.mouse.move(cx, cy);
  await snap('home_intro', 'SNAP_HOME');
  await hold(300, 'home_intro');
  await glide(940, 235, 7, 'home_cat_chase', 25);
  await glide(340, 415, 8, 'home_cat_chase', 25);

  // THEME LIGHT / DARK FLIP
  const themeBtn = page.locator('header button[aria-label*=\"Light\"], header button[aria-label*=\"Dark\"]').first();
  const tb = await boxCenter(themeBtn);
  await glide(tb.x, tb.y, 6, 'home_theme_move', 15);
  await page.mouse.click(tb.x, tb.y);
  logEv('home_light_click', true, 'THEME_LIGHT');
  await page.waitForTimeout(550);
  await snap('home_light', 'SNAP_LIGHT');
  await hold(450, 'home_light');

  await page.mouse.click(tb.x, tb.y);
  logEv('home_dark_click', true, 'THEME_DARK');
  await page.waitForTimeout(350);
  await snap('home_dark', 'SNAP_DARK');

  // CLICK 'Movies' -> LUX CINEMA
  const moviesDock = page.locator('nav[aria-label=\"Quick Launch Dock\"] button', { hasText: 'Movies' }).first();
  const md = await boxCenter(moviesDock);
  await glide(md.x, md.y, 7, 'home_to_movies', 15);
  await page.mouse.click(md.x, md.y);
  logEv('click_movies', true, 'CLICK_MOVIES');

  await page.waitForSelector('h2:has-text(\"Lux Cinema\")', { timeout: 10000 });
  const watchTrailerBtn = page.locator('button', { hasText: 'Watch Trailer' }).first();
  await watchTrailerBtn.waitFor({ state: 'visible', timeout: 12000 });
  await page.waitForTimeout(700);

  // Switch spotlight to Spider-Man: Brand New Day (or Clayface) for global studio trailer playback
  const spideyBtn = page.locator('button[aria-label*=\"Spider-Man\"], button[aria-label*=\"Odyssey\"], button[aria-label*=\"Clayface\"]').first();
  if (await spideyBtn.isVisible().catch(() => false)) {
    const sp = await boxCenter(spideyBtn);
    await glide(sp.x, sp.y, 5, 'cinema_pick_spotlight', 15);
    await page.mouse.click(sp.x, sp.y);
    logEv('cinema_spotlight_click', true, 'SPOTLIGHT_SPIDEY');
    await page.waitForTimeout(600);
  }
  await snap('cinema_reveal', 'SNAP_CINEMA');
  await hold(400, 'cinema_reveal');

  // PHASE 2: CAMERA ZOOM + SLOW-MO SUSPENSE ON 'Watch Trailer'
  const wt = await boxCenter(watchTrailerBtn);
  logEv('zoom_start', false, 'START_ZOOM');
  await glide(wt.x - 165, wt.y - 95, 7, 'zoom_approach', 20);
  await glide(wt.x, wt.y, 12, 'zoom_slowmo_glide', 25);
  await snap('zoom_suspense_lock', 'SNAP_LOCK');
  await hold(700, 'zoom_suspense_lock');

  // PHASE 3: CLICK 'Watch Trailer' -> BOOM!!
  await page.mouse.click(wt.x, wt.y);
  logEv('boom_click', true, 'BOOM_TRAILER');

  await page.waitForSelector('[aria-labelledby=\"trailer-preview-title\"]', { timeout: 8000 });
  await page.waitForTimeout(1600);
  await snap('trailer_modal_boom', 'SNAP_TRAILER');
  await hold(600, 'trailer_modal_boom');

  // LAUNCH FULL STREAMING PLAYER
  const launchBtn = page.locator('button', { hasText: 'Launch Full Streaming Player' });
  const lb = await boxCenter(launchBtn);
  await glide(lb.x, lb.y, 6, 'trailer_to_player', 15);
  await page.mouse.click(lb.x, lb.y);
  logEv('launch_player_click', true, 'LAUNCH_PLAYER');
  await page.waitForSelector('button:has-text(\"Back to Cinema\")', { timeout: 8000 });
  await page.waitForTimeout(1100);
  await snap('cinema_player', 'SNAP_PLAYER');
  await hold(500, 'cinema_player');

  // PHASE 4A: GAMES SPOTLIGHT + GTA SEARCH
  const gamesNav = page.locator('aside button[aria-label=\"Games\"]').first();
  const gn = await boxCenter(gamesNav);
  await glide(gn.x, gn.y, 6, 'nav_games', 15);
  await page.mouse.click(gn.x, gn.y);
  logEv('click_games', true, 'CLICK_GAMES');
  await page.waitForSelector('#games-search-input', { timeout: 8000 });
  await page.waitForTimeout(750);
  await snap('games_spotlight', 'SNAP_GAMES');

  const gSearch = page.locator('#games-search-input');
  const gs = await boxCenter(gSearch);
  await glide(gs.x, gs.y, 6, 'games_search_move', 15);
  await page.mouse.click(gs.x, gs.y);
  logEv('click_games_search', true, 'SEARCH_GTA');
  await page.keyboard.type('GTA', { delay: 60 });
  await page.waitForTimeout(900);
  await snap('games_gta_results', 'SNAP_GTA');

  // PHASE 4B: MUSIC STUDIO + 3D DOME + PLAY PROMO MIX
  const musicNav = page.locator('aside button[aria-label=\"Music\"]').first();
  const mn = await boxCenter(musicNav);
  await glide(mn.x, mn.y, 6, 'nav_music', 15);
  await page.mouse.click(mn.x, mn.y);
  logEv('click_music', true, 'CLICK_MUSIC');
  await page.waitForTimeout(700);

  const promoMixBtn = page.locator('button:has-text(\"Play Promo Mix\")').first();
  if (await promoMixBtn.isVisible().catch(() => false)) {
    const pm = await boxCenter(promoMixBtn);
    await glide(pm.x, pm.y, 5, 'music_promo_move', 15);
    await page.mouse.click(pm.x, pm.y);
    logEv('click_promo_mix', true, 'PLAY_PROMO_MIX');
    await page.waitForTimeout(600);
  }
  await glide(700, 440, 6, 'music_dome', 20);
  await snap('music_dome', 'SNAP_MUSIC');
  await hold(550, 'music_dome');

  // PHASE 4C: SETTINGS + 8-BIT CAT LAB
  const setNav = page.locator('aside button[aria-label=\"Settings\"]').first();
  const sn = await boxCenter(setNav);
  await glide(sn.x, sn.y, 6, 'nav_settings', 15);
  await page.mouse.click(sn.x, sn.y);
  logEv('click_settings', true, 'CLICK_SETTINGS');
  await page.waitForTimeout(450);
  const catPreview = page.locator('h3:has-text(\"8-Bit Purple Cat\")').first();
  if (await catPreview.isVisible().catch(() => false)) {
    await catPreview.scrollIntoViewIfNeeded();
  }
  await glide(640, 360, 6, 'settings_cat', 20);
  await snap('settings_cat', 'SNAP_SETTINGS');

  // PHASE 5: HOME FINALE
  const logoHome = page.locator('header button[aria-label=\"Return Home\"]').first();
  const lh = await boxCenter(logoHome);
  await glide(lh.x, lh.y, 6, 'return_home', 15);
  await page.mouse.click(lh.x, lh.y);
  logEv('click_home', true, 'CLICK_HOME');
  await page.waitForSelector('h1:has-text(\"Lux Unblocker\")', { timeout: 8000 });
  await page.evaluate(() => window.scrollTo({ top: 320, behavior: 'smooth' }));
  await glide(640, 460, 7, 'finale_home', 20);
  await page.waitForTimeout(450);
  await snap('finale_home', 'SNAP_FINALE');
  await hold(500, 'finale_home');
  logEv('phase_end', false, 'END_HOME');

  recording = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await Promise.all(pendingUploads);

  frames.sort((a, b) => a.t - b.t);

  await fetch('http://127.0.0.1:39111/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width: 1280, height: 720, totalFrames: frameIdx, frames, events }),
  });
}"
