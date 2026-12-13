#!/usr/bin/env bash
set -euo pipefail
mkdir -p .playwright-cli tmp/live_bot
rm -f tmp/live_bot/*.jpg tmp/live_bot/telemetry.json

node tmp/rx_server.mjs >tmp/rx_server.log 2>&1 &
RX_PID=$!
trap 'kill $RX_PID 2>/dev/null || true; playwright-cli close 2>/dev/null || true' EXIT
sleep 0.5

playwright-cli open http://localhost:3000
playwright-cli resize 1280 720
playwright-cli run-code "async page => {
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    localStorage.setItem('lux_cutscene_seen_v1', '1');
    localStorage.setItem('lux_intro_seen_v1', '1');
    localStorage.setItem('lux_welcome_seen_v1', '1');
    localStorage.setItem('lux_welcome_seen_v2', '1');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);

  // Dismiss any visible onboarding modal cleanly
  for (let pass = 0; pass < 4; pass++) {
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
        await page.waitForTimeout(450);
      }
    }
    if (!clicked) break;
  }

  await page.locator('nav[aria-label=\"Quick Launch Dock\"]').waitFor({ state: 'visible', timeout: 8000 });

  let frameIdx = 0;
  const telemetry = [];
  let cx = 640;
  let cy = 360;

  async function postFrame(name, buf) {
    await fetch('http://127.0.0.1:39111/frame?name=' + encodeURIComponent(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: buf,
    });
  }

  async function snap(scene, isClick = false, note = '') {
    const res = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    const bin = Uint8Array.from(atob(res.data), c => c.charCodeAt(0));
    const fname = 'f_' + String(frameIdx).padStart(4, '0') + '.jpg';
    await postFrame(fname, bin);
    telemetry.push({ i: frameIdx, f: fname, x: Math.round(cx), y: Math.round(cy), scene, isClick, note });
    frameIdx++;
  }

  async function glide(tx, ty, steps, scene, settleMs = 20) {
    const sx = cx;
    const sy = cy;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cx = sx + (tx - sx) * e;
      cy = sy + (ty - sy) * e;
      await page.mouse.move(cx, cy);
      await page.waitForTimeout(settleMs);
      await snap(scene, false);
    }
  }

  async function hold(count, scene, waitMs = 30) {
    for (let k = 0; k < count; k++) {
      await page.waitForTimeout(waitMs);
      await snap(scene, false);
    }
  }

  async function boxCenter(locator) {
    const b = await locator.boundingBox();
    if (!b) return { x: cx, y: cy };
    return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
  }

  // SCENE 1: HOME HERO + 8-BIT PURPLE CAT CHASING CURSOR + LIGHT/DARK SWITCH
  await page.mouse.move(cx, cy);
  await hold(5, 'home', 35);
  await glide(920, 250, 10, 'home', 28);
  await glide(380, 410, 12, 'home', 28);

  const themeBtn = page.locator('header button[aria-label*=\"Light\"], header button[aria-label*=\"Dark\"]').first();
  const tb = await boxCenter(themeBtn);
  await glide(tb.x, tb.y, 9, 'home_theme', 24);
  await page.mouse.click(tb.x, tb.y);
  await snap('home_light', true, 'THEME_LIGHT');
  await hold(10, 'home_light', 32);

  await page.mouse.click(tb.x, tb.y);
  await snap('home_dark', true, 'THEME_DARK');
  await hold(6, 'home_dark', 30);

  // CLICK 'Movies' IN QUICK DOCK
  const moviesDock = page.locator('nav[aria-label=\"Quick Launch Dock\"] button', { hasText: 'Movies' }).first();
  const md = await boxCenter(moviesDock);
  await glide(md.x, md.y, 10, 'home_to_movies', 24);
  await page.mouse.click(md.x, md.y);
  await page.waitForSelector('h2:has-text(\"Lux Cinema\")', { timeout: 10000 });
  const watchTrailerBtn = page.locator('button', { hasText: 'Watch Trailer' }).first();
  await watchTrailerBtn.waitFor({ state: 'visible', timeout: 12000 });
  await page.waitForTimeout(750);
  await hold(8, 'movies_hero', 35);

  // SCENE 2: SUSPENSE GLIDE + TIGHT ZOOM ONTO 'Watch Trailer' BUTTON
  const wt = await boxCenter(watchTrailerBtn);
  await glide(wt.x - 150, wt.y - 80, 10, 'movies_approach', 28);
  await glide(wt.x, wt.y, 18, 'trailer_zoom_in', 32);
  await hold(8, 'trailer_hover_lock', 35);

  // CLICK 'WATCH TRAILER' -> BOOM!!
  await page.mouse.click(wt.x, wt.y);
  await snap('trailer_click_boom', true, 'BOOM_TRAILER');

  await page.waitForSelector('[aria-labelledby=\"trailer-preview-title\"]', { timeout: 8000 });
  for (let k = 0; k < 18; k++) {
    await page.waitForTimeout(85);
    await snap('trailer_modal', false);
  }
  await page.screenshot({ path: '.playwright-cli/verify_trailer_fixed.png', type: 'png' });

  // CLICK 'Launch Full Streaming Player'
  const launchBtn = page.locator('button', { hasText: 'Launch Full Streaming Player' });
  const lb = await boxCenter(launchBtn);
  await glide(lb.x, lb.y, 12, 'trailer_to_player', 24);
  await page.mouse.click(lb.x, lb.y);
  await snap('player_click', true, 'LAUNCH_PLAYER');
  await page.waitForSelector('button:has-text(\"Back to Cinema\")', { timeout: 8000 });
  await hold(14, 'stream_player', 45);

  // SCENE 4: GAMES (GTA SEARCH) -> MUSIC STUDIO -> LINKGEN -> SETTINGS (CAT LAB)
  const gamesNav = page.locator('aside button[aria-label=\"Games\"]').first();
  const gn = await boxCenter(gamesNav);
  await glide(gn.x, gn.y, 8, 'nav_games', 22);
  await page.mouse.click(gn.x, gn.y);
  await page.waitForSelector('#games-search-input', { timeout: 8000 });
  await hold(5, 'games_view', 30);
  const gSearch = page.locator('#games-search-input');
  const gs = await boxCenter(gSearch);
  await glide(gs.x, gs.y, 8, 'games_search', 22);
  await page.mouse.click(gs.x, gs.y);
  await page.keyboard.type('GTA', { delay: 55 });
  await hold(12, 'games_gta', 35);

  const musicNav = page.locator('aside button[aria-label=\"Music\"]').first();
  const mn = await boxCenter(musicNav);
  await glide(mn.x, mn.y, 8, 'nav_music', 22);
  await page.mouse.click(mn.x, mn.y);
  await page.waitForTimeout(450);
  await glide(720, 400, 9, 'music_studio', 28);
  await hold(10, 'music_studio', 35);

  const linkNav = page.locator('aside button[aria-label=\"Linkgen\"]').first();
  const ln = await boxCenter(linkNav);
  await glide(ln.x, ln.y, 8, 'nav_linkgen', 22);
  await page.mouse.click(ln.x, ln.y);
  await page.waitForTimeout(450);
  await glide(680, 380, 9, 'linkgen_view', 28);
  await hold(10, 'linkgen_view', 35);

  const setNav = page.locator('aside button[aria-label=\"Settings\"]').first();
  const sn = await boxCenter(setNav);
  await glide(sn.x, sn.y, 8, 'nav_settings', 22);
  await page.mouse.click(sn.x, sn.y);
  await page.waitForTimeout(450);
  const catPreview = page.locator('h3:has-text(\"8-Bit Purple Cat\")').first();
  if (await catPreview.isVisible().catch(() => false)) {
    await catPreview.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
  }
  await glide(640, 360, 10, 'settings_cat', 28);
  await hold(10, 'settings_cat', 35);

  // SCENE 5: RETURN HOME FINALE
  const logoHome = page.locator('header button[aria-label=\"Return Home\"]').first();
  const lh = await boxCenter(logoHome);
  await glide(lh.x, lh.y, 8, 'return_home', 22);
  await page.mouse.click(lh.x, lh.y);
  await page.waitForSelector('h1:has-text(\"Lux Unblocker\")', { timeout: 8000 });
  await glide(640, 320, 10, 'finale_home', 28);
  await hold(10, 'finale_home', 35);

  await fetch('http://127.0.0.1:39111/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ totalFrames: frameIdx, width: 1280, height: 720, events: telemetry }),
  });
}"
playwright-cli console error
