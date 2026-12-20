import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { MARK_PATH } from "@/lib/logo-paths";

/**
 * The landing film, rendered live. One set of small blocks takes four shapes as
 * `progress` goes from 0 to 1:
 *   the scorpion -> loose workers -> a floor of workers -> a 24-hour ring
 */
const GREEN = new THREE.Color("#32fa00");
const DARK = new THREE.Color("#1b241a");
const WHITE = new THREE.Color("#f2fff0");
const CX = 198; // centre of the mark in logo units
const CY = 104;
const SCALE = 1 / 42;

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, t) => a + (b - a) * t;
const noise = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Grid points that fall inside the scorpion. */
function pointsInMark(step) {
  const ratio = 3;
  const canvas = document.createElement("canvas");
  canvas.width = 230 * ratio;
  canvas.height = 140 * ratio;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.scale(ratio, ratio);
  ctx.translate(-84, -34);
  ctx.fill(new Path2D(MARK_PATH), "evenodd");
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const points = [];
  for (let y = 36; y < 172; y += step) {
    for (let x = 86; x < 312; x += step) {
      const px = Math.round((x - 84) * ratio);
      const py = Math.round((y - 34) * ratio);
      if (data[(py * canvas.width + px) * 4 + 3] > 128) points.push([(x - CX) * SCALE, (CY - y) * SCALE]);
    }
  }
  return points;
}

function buildTargets(small) {
  const step = small ? 3.5 : 2.7;
  const layers = [-0.17, 0, 0.17];
  const mark = pointsInMark(step).flatMap(([x, y]) => layers.map((z) => [x, y, z]));
  const count = mark.length;
  const size = step * SCALE * 0.92;
  const cloud = [];
  const floor = [];
  const ring = [];
  const hours = [];

  const cols = Math.ceil(Math.sqrt(count * 0.8));
  const perHour = Math.ceil(count / 24);
  const across = 5;
  const deep = Math.ceil(perHour / across);
  // Shuffled, so the scorpion scatters instead of sliding across in rows.
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => noise(a, 9) - noise(b, 9));

  for (let i = 0; i < count; i++) {
    const [x, y, z] = mark[i];
    cloud.push([x * 1.15 + 0.45 + (noise(i, 1) - 0.5) * 1.5, y * 1.35 + (noise(i, 2) - 0.5) * 1.8, z * 4 + (noise(i, 3) - 0.5) * 3.4]);
    const k = order[i];
    floor.push([((k % cols) - cols / 2) * 0.46, -1.35, 5 - Math.floor(k / cols) * 0.52]);
    const hour = Math.floor(k / perHour);
    const n = k % perHour;
    const angle = -((hour + 0.14 + ((n % across) / (across - 1)) * 0.72) / 24) * Math.PI * 2 + Math.PI / 2;
    const radius = 1.75 + (Math.floor(n / across) / deep) * 1.05;
    ring.push([Math.cos(angle) * radius, Math.sin(angle) * radius, (noise(i, 5) - 0.5) * 0.1]);
    hours.push(hour);
  }
  return { count, size, mark, cloud, floor, ring, hours };
}

export function createStage(canvas, { reduced = false } = {}) {
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.75);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#000000");
  scene.fog = new THREE.Fog("#000000", 9, 20);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();

  const key = new THREE.DirectionalLight("#ffffff", 2.6);
  key.position.set(-3, 5, 6);
  const rim = new THREE.DirectionalLight("#b9ffa8", 3);
  rim.position.set(5, -1, -4);
  scene.add(key, rim);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const group = new THREE.Group();
  scene.add(group);

  // The solid scorpion: the real logo shape, extruded.
  const parsed = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${MARK_PATH}"/></svg>`);
  const shapes = parsed.paths.flatMap((path) => SVGLoader.createShapes(path));
  const solidGeometry = new THREE.ExtrudeGeometry(shapes, { depth: 13, bevelEnabled: true, bevelThickness: 2.4, bevelSize: 1.1, bevelOffset: -0.6, bevelSegments: 5, curveSegments: 10 });
  solidGeometry.translate(-CX, -CY, -6.5);
  solidGeometry.rotateX(Math.PI); // SVG y points down; a half turn keeps the faces the right way out
  solidGeometry.scale(SCALE, SCALE, SCALE);
  const clip = new THREE.Plane();
  const solidMaterial = new THREE.MeshPhysicalMaterial({ color: GREEN, metalness: 0.25, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide, clippingPlanes: [clip] });
  const solid = new THREE.Mesh(solidGeometry, solidMaterial);
  group.add(solid);

  // The workers.
  const target = buildTargets(small);
  const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
  const cubeMaterial = new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.34 });
  const cubes = new THREE.InstancedMesh(cubeGeometry, cubeMaterial, target.count);
  cubes.frustumCulled = false;
  for (let i = 0; i < target.count; i++) cubes.setColorAt(i, GREEN);
  group.add(cubes);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const color = new THREE.Color();

  let width = 1;
  let height = 1;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  }
  resize();

  let goal = 0;
  let p = 0;
  let pointerX = 0;
  let pointerY = 0;
  let easedX = 0;
  let easedY = 0;
  let time = 0;
  let slow = 0;

  /** Lowers the render resolution in steps when the device cannot keep up. */
  function adapt(dt) {
    slow = dt > 0.036 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 24 || ratio <= 0.7) return;
    slow = 0;
    ratio = Math.max(0.7, ratio * 0.8);
    renderer.setPixelRatio(ratio);
    resize();
  }

  function draw(dt) {
    adapt(dt);
    time += reduced ? 0 : dt;
    p = reduced ? goal : mix(p, goal, 1 - Math.exp(-dt * 6));
    easedX = mix(easedX, pointerX, 1 - Math.exp(-dt * 4));
    easedY = mix(easedY, pointerY, 1 - Math.exp(-dt * 4));

    const toCloud = smooth(0.07, 0.27, p);
    const toFloor = smooth(0.34, 0.5, p);
    const toRing = smooth(0.62, 0.82, p);
    const entrance = reduced ? 1 : smooth(0, 1.6, time);

    // Camera: in front of the mark, low across the floor, then back in front of the ring.
    const portrait = camera.aspect < 0.95;
    const front = portrait ? 7.6 / Math.max(camera.aspect, 0.42) + 2 : 9.4;
    const fly = smooth(0.4, 0.66, p);
    const onFloor = toFloor * (1 - toRing);
    camera.position.set(easedX * 0.35, mix(0.15, 0.55, onFloor) - easedY * 0.2, mix(front, mix(8.5, 4.2, fly), onFloor));
    camera.lookAt(0, mix(0, -0.75, onFloor), mix(0, -5, onFloor));
    // Leaves room for the words: to the left on wide screens, below on phones.
    const shift = (1 - onFloor) * 0.19;
    if (portrait) camera.setViewOffset(width, height, 0, height * shift, width, height);
    else camera.setViewOffset(width, height, -width * shift, 0, width, height);
    // Far objects fade out, measured from wherever the camera stands.
    scene.fog.near = front + 1;
    scene.fog.far = front + 12;

    const still = 1 - toCloud;
    group.rotation.y = still * (mix(-1.5, -0.32, entrance) + Math.sin(time * 0.5) * 0.16 + easedX * 0.25) + toCloud * (1 - toFloor) * (p - 0.2) * 1.6 - toRing * 0.28;
    group.rotation.x = still * (0.1 + easedY * 0.12) + toRing * -0.22;
    group.updateMatrixWorld();

    // A cut travels along the scorpion: solid on one side, workers on the other.
    const cut = mix(2.9, -2.9, smooth(0.015, 0.16, p));
    clip.normal.set(-1, 0, 0);
    clip.constant = cut;
    clip.applyMatrix4(group.matrixWorld);
    solid.visible = cut > -2.85;

    const hand = reduced ? 9 : (time * 1.6) % 24;
    cubes.visible = p > 0.012;
    if (cubes.visible) {
      for (let i = 0; i < target.count; i++) {
        const m = target.mark[i];
        const c = target.cloud[i];
        const f = target.floor[i];
        const r = target.ring[i];
        const lag = noise(i, 4);
        const freed = smooth(0, 0.35, (m[0] - cut) / 2.4 - lag * 0.15);
        const a = freed * smooth(0.04 + lag * 0.05, 0.24 + lag * 0.05, p);
        const b = smooth(0.33 + lag * 0.06, 0.45 + lag * 0.06, p);
        const d = smooth(0.62 + lag * 0.08, 0.76 + lag * 0.08, p);
        const bob = Math.sin(time * 0.9 + i) * 0.07 * a * (1 - b);
        const wave = Math.sin(f[2] * 0.9 + time * 1.4) * Math.cos(f[0] * 0.7) * 0.1;
        position.set(mix(mix(mix(m[0], c[0], a), f[0], b), r[0], d), mix(mix(mix(m[1], c[1], a) + bob, f[1] + wave, b), r[1], d), mix(mix(mix(m[2], c[2], a), f[2], b), r[2], d));
        const spin = a * (1 - b) + Math.sin(d * Math.PI) * 0.6;
        euler.set(spin * (lag * 5 + time * 0.3), spin * (lag * 7), 0);
        turn.setFromEuler(euler);
        scale.setScalar(m[0] > cut ? target.size * mix(mix(1, 1.5 + lag, a), 2.9, b * (1 - d)) * mix(1, 1.15, d) : 0);
        matrix.compose(position, turn, scale);
        cubes.setMatrixAt(i, matrix);

        // On the floor workers light up as they finish jobs; on the ring the current hour leads.
        const blink = Math.pow(Math.max(0, Math.sin(time * (0.6 + lag) + lag * 40)), 10);
        const trail = ((hand - target.hours[i] + 24) % 24) / 24;
        color.copy(GREEN);
        if (b > 0) color.lerp(DARK, b * (1 - d) * (1 - blink) * (lag > 0.72 ? 0.25 : 0.94));
        if (d > 0) color.lerp(DARK, d * clamp(trail * 1.5) * 0.9);
        if (d > 0 && trail < 1 / 24) color.lerp(WHITE, d * 0.75);
        cubes.setColorAt(i, color);
      }
      cubes.instanceMatrix.needsUpdate = true;
      cubes.instanceColor.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  return {
    resize,
    draw,
    setProgress: (value) => {
      goal = clamp(value);
    },
    setPointer: (x, y) => {
      pointerX = x;
      pointerY = y;
    },
    dispose() {
      solidGeometry.dispose();
      solidMaterial.dispose();
      cubeGeometry.dispose();
      cubeMaterial.dispose();
      cubes.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
