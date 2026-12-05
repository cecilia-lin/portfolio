import * as THREE from '../vendor/three/three.module.min.js';

export const laptopPosition = [0.02, 1.98, 0.32];
export const laptopYaw = 0.66;
export const keyTravel = 0.026;
export const keyTrio = {
  left: ['D', 'F', 'R'],
  right: ['J', 'K', 'I'],
};

const capWidth = 0.083;
const capDepth = 0.071;
const capHeight = 0.021;
const top = 0.061;
const layout = [];

function row(names, z, widths = []) {
  const space = 0.014;
  const rowWidth = names.reduce((sum, _, index) => sum + (widths[index] ?? capWidth) + space, -space);
  let start = -rowWidth / 2;
  names.forEach((name, index) => {
    const width = widths[index] ?? capWidth;
    layout.push({ name, x: start + width / 2, z, width });
    start += width + space;
  });
}

// A developer sits behind the deck on the -Z side. The space bar is nearest them.
row([...'`1234567890-='], 0.232);
row([...'QWERTYUIOP[]'], 0.144);
row([...'ASDFGHJKL;'], 0.056);
row([...'ZXCVBNM,./'], -0.032);
row(['Fn', 'Alt', 'Cmd', 'Space', 'RightCmd', 'Option', 'Left', 'Right'], -0.120,
  [0.082, 0.092, 0.095, 0.43, 0.095, 0.092, 0.073, 0.073]);

const indexByName = new Map(layout.map((key, index) => [key.name, index]));
const axisY = new THREE.Vector3(0, 1, 0);
const origin = new THREE.Vector3(...laptopPosition);

/** World-space upper surface of the key, including the physical keystroke. */
export function keySurface(name, depression = 0, result = new THREE.Vector3()) {
  const key = layout[indexByName.get(name)];
  if (!key) throw new RangeError(`Unknown laptop key: ${name}`);
  return result.set(key.x, top - depression * keyTravel, key.z).applyAxisAngle(axisY, laptopYaw).add(origin);
}

// Key legends share an atlas and a single mesh. Its four vertices per key follow
// the cap during a press, so lettering never floats above a depressed key.
function buildLegends(laptop, kit) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const columns = 8, cell = 48;
  const rows = Math.ceil(layout.length / columns);
  canvas.width = columns * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = '500 23px system-ui, sans-serif';
  ctx.fillStyle = '#ece4d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const positions = [], uvs = [], indices = [];
  for (const [i, key] of layout.entries()) {
    const row = Math.floor(i / columns), column = i % columns;
    const legend = key.name.length === 1 ? key.name : '';
    ctx.fillText(legend, (column + 0.5) * cell, (row + 0.5) * cell);
    // Letters face the typist, looking toward +Z.
    for (const [sx, sz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
      positions.push(key.x + sx * 0.030, top + 0.001, key.z + sz * 0.030);
      uvs.push((column + (1 - sx) / 2) / columns, 1 - (row + (1 - sz) / 2) / rows);
    }
    const n = i * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = kit.geometry('key-legends', () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const paint = kit.material('#ffffff', { name: 'printed-key-legends', transparent: true, depthWrite: false });
  paint.map = map;
  paint.addEventListener('dispose', () => map.dispose());
  const legendMesh = kit.mesh(laptop, geometry, paint);
  legendMesh.castShadow = false;
  return geometry.attributes.position;
}

export function buildKeyboard(laptop, kit) {
  // One instanced draw for all keycaps. Fractionally beveled tops catch the studio light.
  const cap = kit.geometry('laptop-keycap', () => {
    const shape = new THREE.Shape();
    const w = capWidth / 2 - 0.003, h = capDepth / 2 - 0.003, r = 0.010;
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: capHeight - 0.006, bevelEnabled: true, bevelThickness: 0.003,
      bevelSize: 0.003, bevelSegments: 1, curveSegments: 2,
    });
    geometry.rotateX(-Math.PI / 2).translate(0, -capHeight + 0.003, 0);
    return geometry;
  });
  const caps = new THREE.InstancedMesh(cap, kit.material('#535457'), layout.length);
  // The renderer owns an instance buffer in addition to the shared geometry.
  cap.addEventListener('dispose', () => caps.dispose());
  caps.name = 'Keycaps'; caps.receiveShadow = true;
  caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  laptop.add(caps);
  const legendPositions = buildLegends(laptop, kit);
  const pose = new THREE.Object3D();
  const previous = new Float64Array(layout.length).fill(-1);
  function setKey(index, depth) {
    if (previous[index] === depth) return;
    const key = layout[index];
    pose.position.set(key.x, top - depth * keyTravel, key.z);
    pose.scale.x = key.width / capWidth;
    pose.updateMatrix();
    caps.setMatrixAt(index, pose.matrix);
    caps.instanceMatrix.needsUpdate = true;
    if (legendPositions) {
      for (let corner = 0; corner < 4; corner++) legendPositions.setY(4 * index + corner, pose.position.y + 0.001);
      legendPositions.needsUpdate = true;
    }
    previous[index] = depth;
  }
  layout.forEach((_, index) => setKey(index, 0));
  const activeKeys = new Set();
  return function updateKeys(leftStroke, rightStroke) {
    for (const key of activeKeys) {
      if (key !== leftStroke.key && key !== rightStroke.key) {
        setKey(indexByName.get(key), 0);
        activeKeys.delete(key);
      }
    }
    for (const stroke of [leftStroke, rightStroke]) {
      setKey(indexByName.get(stroke.key), stroke.depression);
      activeKeys.add(stroke.key);
    }
  };
}
