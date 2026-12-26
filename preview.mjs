import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  mode: "preview-test",
  server: { port: 5195 },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 660 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const demo = process.env.DEMO;
  if (demo) {
    // Freeze precisely before the meet while allowing the normal physics to run.
    await page.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        "last = now;",
        `
        last=now;
        if(window.demoWeather)train.weather=window.demoWeather;
        if(train.time>=310&&train.time<324){
          dt=Math.min(dt,Math.max(0,322.69-train.time));
          if(!dt)document.body.dataset.atBridge='true'
        }`,
      );
      assert.ok(body.includes("atBridge"));
      await route.fulfill({ response, body });
    });
  }
  const sites = process.env.SITES;
  const scenic = process.env.VIEWS;
  const portals = process.env.PORTALS;
  const custom = portals || sites || scenic || process.env.SCENERY;
  const shots = portals
    ? [6530, 6590, 6720, 7560, 8290, 20930, 38930, 47730, 14500, 28700]
    : scenic
      ? [15490, 15555, 15610, 6300, 5400, 3560]
      : sites
        ? [11280, 11431, 14570, 14726, 11200]
        : [
            290, 6530, 7080, 8260, 61790, 30980, 30620, 61390, 61973, 12000,
            170, 11200,
          ];
  if (custom) {
    await page.route("**/train.js*", async (route) => {
      const response = await route.fetch();
      const body =
        (await response.text()) +
        "\nstarts.push(..." +
        JSON.stringify(shots) +
        ".map(s=>({s,speed:s===30980?310:0,elapsed:s===30980?538:s>15000&&s<16000?323:0})));";
      await route.fulfill({ response, body });
    });
  }
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("output:not(:empty)", { timeout: 10000 });
  if (custom)
    await page.evaluate((shots) => {
      for (let i = 0; i < shots.length; i++)
        document
          .querySelector("select")
          .add(
            new Option(shots[i] === 30980 ? "中間駅　通過" : shots[i] + " m"),
          );
    }, shots);
  for (let n of custom ? shots.map((_, i) => i + 7) : [0, 1, 3, 4, 2]) {
    await page.selectOption("#start", { index: n });
    if (scenic) {
      await page.selectOption(
        "#scenario",
        "express-" +
          (n === 6 || n === 9
            ? "evening"
            : n === 7 || n === 10
              ? "wet"
              : "day"),
      );
      await page.keyboard.press("KeyH");
    }
    if (n === 0 && process.env.CABIN) {
      await page.keyboard.press("KeyH");
      await page.mouse.move(550, 320);
      await page.mouse.down();
      await page.mouse.move(26, 207, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(400);
      await page.screenshot({ path: ".previewalign.jpg" });
      await page.mouse.dblclick(550, 320);
      await page.keyboard.press("KeyH");
    }
    if (n === 0) {
      for (let i = 0; i < 4; i++) await page.keyboard.press("KeyZ");
      await page.keyboard.press("ArrowDown");
      await page.waitForFunction(
        () => document.querySelector("output").textContent === "B0 · P1",
      );
    }
    if (n === 0) {
      await page.keyboard.press("ArrowUp");
      await page.waitForFunction(
        () => document.querySelector("output").textContent === "B0 · P0",
      );
    }
    if (n === 0) {
      await page.mouse.move(797, 485);
      await page.mouse.down();
      await page.mouse.move(797, 529, { steps: 3 });
      await page.mouse.up();
      await page.waitForFunction(
        () =>
          /^B0 · P[5-7]$/.test(document.querySelector("output").textContent),
        null,
        { timeout: 4000 },
      );
      await page.keyboard.press("KeyC");
    }
    if (n === 1) {
      await page.keyboard.press("KeyD");
      await page.waitForFunction(() =>
        document.querySelector("output").textContent.startsWith("定速"),
      );
      await page.keyboard.press("KeyC");
      await page.waitForFunction(
        () => document.querySelector("output").textContent === "B0 · P0",
      );
    }
    if (sites) {
      await page.mouse.dblclick(550, 320);
      if (n === 6 || n === 8) {
        await page.mouse.down();
        await page.mouse.move(n === 6 ? 1000 : 100, 265, { steps: 5 });
        await page.mouse.up();
      }
    }
    await page.waitForTimeout(550);
    await page.screenshot({
      path:
        ".preview" +
        (portals
          ? "portal"
          : scenic
            ? "view"
            : sites
              ? "site"
              : process.env.SCENERY
                ? "track"
                : "") +
        n +
        ".jpg",
    });
    if (scenic) await page.keyboard.press("KeyH");
  }
  if (!custom && !demo) {
    await page.selectOption("#scenario", "local-night");
    await page.selectOption("#start", { index: 5 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: ".preview-night-extension.jpg" });
    await page.selectOption("#scenario", "short-day");
    assert.equal(
      await page.locator("#start").evaluate((s) => s.selectedIndex),
      0,
    );
    await page.selectOption("#scenario", "express-wet");
    await page.waitForTimeout(800);
    await page.screenshot({ path: ".preview-wiper.jpg" });
    await page.selectOption("#scenario", "local-snow");
    await page.waitForTimeout(550);
    await page.screenshot({ path: ".preview-snow-station.jpg" });
    await page.selectOption("#scenario", "short-day");
  }
  if (demo) {
    await page.setViewportSize({ width: 1600, height: 960 });
    await page.selectOption("#start", { index: 1 });
    await page.keyboard.press("KeyD");
    await page.keyboard.press("KeyH");
    await page.waitForSelector("body[data-at-bridge]", { timeout: 155000 });
    for (const condition of ["day", "dusk", "rain"]) {
      await page.evaluate((value) => {
        window.demoWeather = value;
      }, condition);
      await page.waitForTimeout(700);
      await page.screenshot({
        path: ".preview-" + condition + ".jpg",
        quality: 95,
      });
    }
    await page.keyboard.press("KeyH");
  }
  if (process.env.CABIN) {
    await page.keyboard.press("KeyH");
    await page.mouse.dblclick(550, 320);
    for (const x of [1030, 880]) {
      await page.mouse.move(550, 320);
      await page.mouse.down();
      await page.mouse.move(x, 420, { steps: 4 });
      await page.mouse.up();
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: ".previewrear.jpg" });
    for (const [i, x, y] of [
      [8, 26, 202],
      [9, 551, 525],
      [10, 550, 112],
      [11, 1030, 308],
    ]) {
      await page.mouse.dblclick(550, 320);
      await page.mouse.move(550, 320);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 3 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      await page.screenshot({ path: ".preview" + i + ".jpg" });
    }
    await page.keyboard.press("KeyH");
  }
  await page.selectOption("#start", { index: 0 });
  await page.click("#restart");
  await page.waitForFunction(
    () => document.querySelector("output").textContent === "B4 · P0",
  );
  await page.keyboard.press("KeyP");
  await page.waitForSelector("#pause:has-text('再開')");
  const prior = await page.locator("output").textContent();
  await page.keyboard.press("KeyA");
  await page.waitForTimeout(230);
  assert.equal(await page.locator("output").textContent(), prior);
  await page.keyboard.press("KeyP");
  assert.equal(await page.locator('[data-key="eb"]').count(), 0);
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  assert.equal(await page.locator("output").textContent(), prior);
  for (const state of ["B5", "B6", "B7", "非常"]) {
    await page.keyboard.press("KeyA");
    await page.waitForFunction(
      (s) => document.querySelector("output").textContent === s + " · P0",
      state,
    );
  }
  await page.keyboard.press("KeyR");
  await page.waitForFunction(
    () => document.querySelector("output").textContent === "B7 · P0",
  );
  await page.setViewportSize({ width: 1100, height: 660 });
  for (let i = 0; i < 7; i++) await page.keyboard.press("KeyZ");
  await page.waitForFunction(
    () => document.querySelector("output").textContent === "B0 · P0",
  );
  await page.mouse.move(303, 485);
  await page.mouse.down();
  await page.mouse.move(303, 592, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(
    () => document.querySelector("output").textContent === "非常 · P0",
    null,
    { timeout: 4000 },
  );
  await page.screenshot({ path: ".preview-brake.jpg" });
  const audio = await page.evaluate(async () => {
    const { createEngine } = await import("/sound.js");
    const { Train } = await import("/train.js");
    const ac = new OfflineAudioContext(1, 48000 * 8, 48000);
    const play = createEngine(ac);
    const t = new Train();
    t.b = 0;
    t.p = 13;
    for (let i = 0; i < 160; i++) {
      t.v = i * 0.5;
      t.s = 15400 + i * 2;
      t.time = 318 + i / 20;
      t.weather = i > 70 ? "rain" : "day";
      play(t, i >= 140, i / 20);
    }
    const samples = (await ac.startRendering()).getChannelData(0);
    return {
      peak: samples.reduce((a, v) => Math.max(a, Math.abs(v)), 0),
      paused: samples
        .slice(-1000)
        .reduce((a, v) => Math.max(a, Math.abs(v)), 0),
    };
  });
  console.log("Offline audio", audio);
  const chimes = await page.evaluate(async () => {
    const { createEngine } = await import("/sound.js");
    const { Train } = await import("/train.js");
    const ctx = new OfflineAudioContext(1, 48000 * 8, 48000);
    const play = createEngine(ctx),
      train = new Train();
    for (const [i, s] of [0, 700, 2400, 5100].entries()) {
      train.s = s;
      play(train, false, i * 2);
      play(train, false, i * 2 + 0.2);
    }
    const samples = (await ctx.startRendering()).getChannelData(0);
    function amplitude(t, hz) {
      let x = 0,
        y = 0;
      for (let i = 0; i < 9600; i++) {
        const a = (i * 2 * Math.PI * hz) / 48000,
          v = samples[Math.round(t * 48000) + i];
        x += v * Math.cos(a);
        y += v * Math.sin(a);
      }
      return Math.hypot(x, y) / 4800;
    }
    return [0, 2, 4, 6].map((t) => [
      amplitude(t + 0.05, 3432),
      amplitude(t + 0.05, 2604),
      amplitude(t + 0.66, 2604),
    ]);
  });
  assert.ok(chimes[0].every((v) => v < 0.001));
  for (const [high, earlyLow, low] of chimes.slice(1))
    assert.ok(high > 0.003 && earlyLow < 0.001 && low > 0.005);
  assert.ok(audio.peak > 0.01 && audio.peak < 1 && audio.paused < 0.001);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
