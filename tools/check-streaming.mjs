import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  mode: "preview-test",
  server: { port: 5196 },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\nwindow.probe={scene,move,train,renderer,camera};",
    });
  });
  await page.route("**/line.js*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      "const job = pending?.x",
      "window.prefetched = pending?.x === x && !!pending.group; const job = pending?.x",
    );
    await route.fulfill({ response, body });
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.probe);
  const results = await page.evaluate(() => {
    const { scene, move, train } = window.probe;
    const tiles = () => scene.children.filter((g) => g.userData.lod);
    return [0, 11200, 7000, 0].map((start) => {
      train.s = start;
      move(train, 0);
      const original = tiles();
      const batches = original.flatMap((g) => g.userData.lod);
      const saved = batches.reduce(
        (n, b) =>
          n + ((b.full - b.mesh.count) * b.mesh.geometry.index.count) / 3,
        0,
      );
      const full = original
        .flatMap((g) => g.children)
        .reduce(
          (n, m) =>
            n +
            ((m.geometry.index?.count ?? m.geometry.attributes.position.count) /
              3) *
              (m.isInstancedMesh ? m.instanceMatrix.count : 1),
          0,
        );
      const target = original[7];
      const wasFar = target.userData.distant;
      for (let i = 1; i <= 85; i++) {
        train.s = start + (100 * i) / 85;
        move(train, 1 / 72);
      }
      return {
        start,
        prefetched: window.prefetched,
        saved,
        full,
        tiles: tiles().length,
        retained: tiles().filter((g) => original.includes(g)).length,
        restored:
          wasFar &&
          !target.userData.distant &&
          target.userData.lod.every((b) => b.mesh.count === b.full),
      };
    });
  });
  const uploaded = await page.evaluate(() => {
    const { scene, move, train, renderer, camera } = window.probe;
    train.s = 3500;
    for (let i = 0; i < 85; i++) {
      move(train, 1 / 72);
      const mesh = scene.children.find(
        (m) => m.isInstancedMesh && !m.material.visible,
      );
      if (!mesh) continue;
      let transferred = false,
        drawn = false;
      mesh.instanceMatrix.onUpload(() => {
        transferred = true;
      });
      mesh.onBeforeRender = () => {
        drawn = true;
      };
      renderer.render(scene, camera);
      move(train, 1 / 72);
      const map = mesh.parent.userData.shadeMap;
      return (
        transferred && !drawn && mesh.material.visible && mesh.parent !== scene &&
        !!map && renderer.properties.get(map).__version === map.version
      );
    }
    return false;
  });
  assert.ok(
    uploaded,
    "Staged geometry and terrain mask must upload before the first draw",
  );
  console.table(results);
  for (const r of results) {
    assert.equal(r.tiles, 15);
    assert.equal(r.retained, 14);
    assert.ok(r.restored);
    assert.ok(r.prefetched);
  }
  assert.ok(results.some((r) => r.saved > 0));
} finally {
  await browser?.close();
  await server.close();
}
