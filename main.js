import * as T from "three";
import { diagrams, serviceNames } from "./service.js";
import { Train, emergencyNotch } from "./train.js";
import { cab } from "./cab.js";
import { line } from "./line.js";
import { sound, activate } from "./sound.js";
const $ = (s) => document.querySelector(s);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.xr.addEventListener(
  "sessionstart",
  () => (renderer.shadowMap.enabled = false),
);
renderer.xr.addEventListener(
  "sessionend",
  () => (renderer.shadowMap.enabled = true),
);
renderer.xr.setReferenceSpaceType("local");
renderer.xr.setFramebufferScaleFactor(0.95);
renderer.xr.setFoveation(0.5);
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  rig = new T.Group(),
  head = new T.Group();
scene.add(rig);
rig.add(head);
head.position.y = 3.25;
const camera = new T.PerspectiveCamera(67, 1, 0.032, 2200);
head.add(camera);
// Give the stereo depth buffer more precision for distant, overlapping
// surfaces while keeping the desk and controllers in reach.
const desktopNear = camera.near;
function setNear(distance) {
  camera.near = distance;
  camera.updateProjectionMatrix();
}
renderer.xr.addEventListener("sessionstart", () => setNear(0.09));
renderer.xr.addEventListener("sessionend", () => setNear(desktopNear));
let zoom = 1,
  idleScene = null,
  idleView = null;
function resize() {
  idleScene = idleView = null;
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.min(101, Math.max(64, 95 / camera.aspect));
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
onresize = resize;
renderer.domElement.addEventListener("webglcontextrestored", resize);
resize();
const desk = cab(rig),
  move = line(scene, rig, renderer);
const scenario = $("#scenario");
const runs = {
  express: [
    ["day", "09:20 晴天・標準", "standard"],
    ["morning", "07:10 晴天・高速", "morning"],
    ["wet", "13:45 雨天・余裕あり", "wet"],
    ["evening", "17:30 夕景・準高速", "evening"],
    ["night", "21:20 夜間・標準", "standard", "night"],
    ["snow", "09:20 雪・標準", "standard", "snow"],
  ],
  local: [
    ["snow", "09:20 雪・標準", "standard", "snow"],
    ["night", "21:20 夜間・標準", "standard", "night"],
  ],
  short: [
    ["day", "09:20 晴天・標準", "standard"],
    ["morning", "07:10 晴天・高速", "morning"],
  ],
};
const scenarios = new Map();
for (const [service, choices] of Object.entries(runs)) {
  const group = document.createElement("optgroup");
  group.label =
    serviceNames[service] +
    (service === "short" ? "　中央駅行き 62 km" : "　盆地駅行き 80 km");
  for (const [id, label, diagram, weather] of choices) {
    const key = service + "-" + id;
    scenarios.set(key, {
      service,
      diagram,
      weather: weather ?? diagrams[diagram].weather,
    });
    group.append(new Option(serviceNames[service] + "　" + label, key));
  }
  scenario.append(group);
}
function selectedTrain(index) {
  const { service, diagram, weather } = scenarios.get(scenario.value);
  const t = new Train(index, service, diagram);
  t.weather = weather;
  return t;
}
let train = selectedTrain(0),
  paused = false,
  hold = null,
  next = 0;
function pause(value) {
  idleScene = idleView = null;
  paused = value;
  if (value) document.body.classList.remove("clean");
  $("#pause").textContent = value ? "再開" : "一時停止";
  hold = null;
  pointerGrip = null;
  dragging = false;
}
function restart() {
  const short = scenarios.get(scenario.value).service === "short";
  const start = $("#start");
  for (const option of Array.from(start.options).slice(5, 7))
    option.disabled = short;
  if (start.selectedOptions[0].disabled) start.selectedIndex = 0;
  train = selectedTrain(start.selectedIndex);
  scenario.blur();
  $("#start").blur();
  pause(false);
  activate();
}
function hideControls() {
  if (!paused) document.body.classList.toggle("clean");
}
$("#restore").onclick = hideControls;
$("#restart").onclick = restart;
$("#start").onchange = restart;
scenario.onchange = restart;
$("#pause").onclick = () => pause(!paused);
$("#guide").onclick = () => $("dialog").showModal();
$("#close").onclick = () => $("dialog").close();
const keys = {
  KeyA: "apply",
  KeyZ: "release",
  ArrowUp: "down",
  ArrowDown: "up",
  KeyC: "cut",
  KeyD: "cruise",
  KeyR: "reset",
};
function press(key) {
  activate();
  if (!paused) {
    train.control(key);
    hold = ["apply", "release", "up", "down"].includes(key) ? key : null;
    next = performance.now() + 360;
  }
}
window.addEventListener("keydown", (e) => {
  if ($("dialog").open || e.target.matches("select")) return;
  if (keys[e.code]) {
    e.preventDefault();
    if (!e.repeat) press(keys[e.code]);
  }
  if (e.code === "KeyH" && !e.repeat) hideControls();
  if (e.code === "BracketLeft" || e.code === "BracketRight")
    head.position.y = T.MathUtils.clamp(
      head.position.y + (e.code === "BracketRight" ? 0.015 : -0.015),
      3.13,
      3.37,
    );
  if (e.code === "KeyP" && !e.repeat) pause(!paused);
});
window.addEventListener("keyup", (e) => {
  if (keys[e.code] === hold) hold = null;
});
for (let b of document.querySelectorAll("[data-key]"))
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key);
  };
let dragging = false,
  pointerGrip = null;
function pointAtDesk(e) {
  if (renderer.xr.isPresenting || paused || $("dialog").open) return;
  ray.setFromCamera(
    {
      x: (2 * e.clientX) / innerWidth - 1,
      y: 1 - (2 * e.clientY) / innerHeight,
    },
    camera,
  );
  return pick();
}
function selectDesk(state, hit, start) {
  const key = hit.object.userData.key ?? hit.object.parent.userData.key;
  if (key) {
    train.control(key);
    pulse(state.source);
    return;
  }
  state.grip = hit.object.parent;
  state.z = start;
  state.start = state.grip === desk.handles[0] ? train.b : train.p;
}
function setNotch(state, travel) {
  const left = state.grip === desk.handles[0],
    n = left ? emergencyNotch : 13;
  const delta =
    T.MathUtils.clamp(state.start + Math.round(travel * n), 0, n) -
    (left ? train.b : train.p);
  for (let i = 0; i < Math.abs(delta); i++)
    train.control(
      left ? (delta > 0 ? "apply" : "release") : delta > 0 ? "up" : "down",
    );
}
window.onpointerup =
  window.onpointercancel =
  window.onblur =
    () => {
      hold = null;
      dragging = false;
      pointerGrip = null;
      renderer.domElement.style.cursor = "";
    };
renderer.domElement.onpointerdown = (e) => {
  activate();
  if (!e.isPrimary || renderer.xr.isPresenting) return;
  renderer.domElement.setPointerCapture(e.pointerId);
  const hit = pointAtDesk(e);
  if (hit) {
    pointerGrip = {};
    selectDesk(pointerGrip, hit, e.clientY);
    if (pointerGrip.grip) renderer.domElement.style.cursor = "grabbing";
  } else dragging = true;
};
function center() {
  camera.position.set(0, 0, 0);
  camera.rotation.set(-0.23, 0, 0, "YXZ");
}
center();
renderer.domElement.ondblclick = (e) => {
  if (renderer.xr.isPresenting || pointAtDesk(e)) return;
  zoom = 1;
  head.position.y = 3.25;
  center();
  resize();
};
renderer.domElement.onwheel = (e) => {
  if (renderer.xr.isPresenting) return;
  zoom = T.MathUtils.clamp(zoom * Math.exp(-0.001 * e.deltaY), 0.82, 2.15);
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
};
renderer.domElement.onpointermove = (e) => {
  if (pointerGrip?.grip && !paused) {
    setNotch(
      pointerGrip,
      (e.clientY - pointerGrip.z) / Math.min(125, innerHeight * 0.144),
    );
    return;
  }
  if (!dragging) {
    const hit = pointAtDesk(e);
    renderer.domElement.style.cursor = hit
      ? desk.handles.includes(hit.object.parent)
        ? "grab"
        : "pointer"
      : "";
  }
  if (dragging) {
    camera.rotation.y -= e.movementX * 0.003;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.003,
      -1.36,
      1,
    );
  }
};
const xr = renderer.xr,
  vr = $("#vr");
// Desktop rendering should never wait for the headset runtime.
async function checkHeadset() {
  let available = false;
  try {
    available = await navigator.xr?.isSessionSupported("immersive-vr");
  } catch {
    /* Browser policy can disable immersive sessions. */
  }
  vr.textContent = available ? "VR 開始" : "VR 未接続";
  vr.disabled = !available;
}
vr.disabled = true;
checkHeadset();
navigator.xr?.addEventListener("devicechange", checkHeadset);
vr.onclick = async () => {
  try {
    activate();
    const session = await navigator.xr.requestSession("immersive-vr");
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    camera.rotation.set(0, 0, 0);
    await xr.setSession(session);
    pause(false);
  } catch (e) {
    center();
    resize();
    alert("VR 開始エラー " + e.message);
  }
};
xr.addEventListener("sessionend", () => {
  center();
  resize();
  pause(true);
});
const ray = new T.Raycaster();
function pick() {
  // The grip is a group, so retain its child hit. Pushbuttons have decorative rims.
  return ray.intersectObjects([...desk.buttons, ...desk.handles])[0];
}
function pulse(source) {
  const motor = source?.gamepad?.hapticActuators?.[0];
  motor?.pulse?.(0.32, 29)?.catch(() => {});
}
const controllers = [0, 1].map((i) => {
  const c = xr.getController(i);
  head.add(c);
  const beam = new T.Line(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(),
      new T.Vector3(0, 0, -1),
    ]),
    new T.LineBasicMaterial({ color: 0x5effdf }),
  );
  c.add(beam);
  const state = { c, beam, time: 0 };
  c.addEventListener("connected", (e) => (state.source = e.data));
  c.addEventListener("disconnected", () => {
    state.source = null;
    state.grip = null;
  });
  c.addEventListener("selectstart", () => {
    ray.setFromXRController(c);
    const hit = pick();
    if (hit && !paused) selectDesk(state, hit, c.position.z);
  });
  c.addEventListener("selectend", () => (state.grip = null));
  return state;
});
function input(now) {
  for (const state of controllers) {
    const { source, c, beam, grip } = state;
    if (!source) continue;
    ray.setFromXRController(c);
    beam.scale.z = pick()?.distance ?? 0.77;
    const old = train.b * 16 + train.p;
    if (grip) {
      setNotch(state, (c.position.z - state.z) / 0.24);
      if (old !== train.b * 16 + train.p) pulse(source);
      continue;
    }
    const axes = source.gamepad?.axes,
      y = axes?.[3] ?? axes?.[1] ?? 0;
    if (Math.abs(y) < 0.4) state.time = 0;
    else if (Math.abs(y) > 0.65 && now > state.time) {
      train.control(
        source.handedness === "left"
          ? y > 0
            ? "apply"
            : "release"
          : y > 0
            ? "up"
            : "down",
      );
      if (old !== train.b * 16 + train.p) pulse(source);
      state.time = now + (state.time ? 145 : 360);
    }
  }
}
let last = 0,
  refresh = -1,
  glassMoving = false;
renderer.setAnimationLoop((now) => {
  let dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  const stopped = paused || $("dialog").open;
  const weatherStep = stopped ? 0 : dt;
  let waiting = false;
  if (!stopped) {
    if (xr.isPresenting) input(now);
    if (hold && now >= next) {
      train.control(hold);
      next = now + 120;
    }
    waiting = train.time === 0 && train.b === 4 && !train.eb;
    if (waiting) dt = 0;
    while (dt > 0) {
      let step = Math.min(dt, 1 / 100);
      train.step(step);
      dt -= step;
    }
  }
  // On desktop a paused view or an untouched departure can stay on screen.
  // Keep polling controls and audio. Weather, a returning blade and headset
  // poses still need frames, as do camera moves and the async seat model.
  const frozen = stopped || waiting;
  const state = frozen
    ? [stopped, train.weather, train.s, train.time, train.resetUntil].join("/")
    : null;
  const sameScene = frozen && state === idleScene;
  idleScene = state;
  const idle = !xr.isPresenting && (stopped || (waiting && !glassMoving));
  const view = idle
    ? [
        camera.rotation.x,
        camera.rotation.y,
        camera.zoom,
        head.position.y,
        rig.children.length,
      ].join("/")
    : null;
  const sameView = idle && view === idleView;
  idleView = view;
  if (now > refresh || (frozen && !sameScene)) {
    sound(train, stopped);
    refresh = now + 65;
    if (!sameScene) {
      desk.refresh(train);
      $("output").toggleAttribute("data-emergency", train.eb);
      $("output").textContent = train.cruise
        ? "定速 " + train.cruise
        : (train.eb ? "非常" : "B" + train.b) + " · P" + train.p;
      $('[data-key="cruise"]').setAttribute(
        "aria-pressed",
        String(!!train.cruise),
      );
    }
  }
  if (sameScene && sameView) return;
  desk.refreshSide(train);
  // Snow, rain and the driver's gaze do not move any shadow casters.
  renderer.shadowMap.autoUpdate = !sameScene;
  const windowLight = move(train, weatherStep, sameScene);
  glassMoving = desk.weather(train, weatherStep, windowLight);
  renderer.render(scene, camera);
});
