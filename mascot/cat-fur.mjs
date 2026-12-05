import * as THREE from '../vendor/three/three.module.min.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const smooth = (a, b, x) => smoothstep(x, a, b);
const detailByKit = new WeakMap();
const tau = Math.PI * 2;

function texture(data, width, height, region, color = false) {
  const map = new THREE.DataTexture(data, width, height);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  // S unwraps sphere longitude, or length along a tubular tail.
  map.wrapS = region === 'tail' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  map.wrapT = region === 'tail' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Sample tapered, overlapping hairs in UV space. Torso hairs sweep back over the
// flanks, facial hairs fan out from the nose, and tail hairs follow its length.
function combFibers(region, width, height) {
  const field = new Float32Array(width * height);
  let seed = 374231;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < width * height / 3; i++) {
    const sx = random() * width, sy = random() * height;
    const u = sx / width, v = sy / height;
    const side = u - 0.25 - Math.round(u - 0.25);
    let dx = Math.cos(tau * side), dy = -0.55 - 0.35 * Math.sin(tau * v);
    if (region === 'head') {
      dx = Math.sin(tau * side) * 1.7;
      dy = (v - 0.48) * 2.4 - 0.18;
    } else if (region === 'tail') {
      dx = 1;
      dy = 0.20 * Math.sin(tau * v + u * 4);
    } else if (region === 'paw') {
      dx = 0.30 * Math.sin(tau * side);
      dy = -1;
    }
    const angle = Math.atan2(dy, dx) + (random() - 0.5) * 0.65;
    const stepX = Math.cos(angle), stepY = Math.sin(angle);
    const length = 2.8 + random() * 5.1, value = random() - 0.46;
    for (let j = 0; j < length; j++) {
      const x = sx + j * stepX, y = sy + j * stepY;
      const left = Math.floor(x), bottom = Math.floor(y);
      const fx = x - left, fy = y - bottom;
      const weight = value * Math.sin((j + 0.5) * Math.PI / (length + 0.5));
      for (let row = 0; row <= 1; row++) {
        const offset = ((bottom + row + height) % height) * width;
        const w = weight * (row ? fy : 1 - fy);
        field[offset + ((left + width) % width)] += w * (1 - fx);
        field[offset + ((left + width + 1) % width)] += w * fx;
      }
    }
  }
  return field;
}

function makeDetails(region) {
  const width = region === 'paw' ? 160 : 384;
  const height = width / 2;
  const field = combFibers(region, width, height);
  const normals = new Uint8Array(width * height * 4);
  const roughness = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x, k = 4 * i;
      const dx = field[y * width + (x + 1) % width] - field[y * width + (x + width - 1) % width];
      const dy = field[((y + 1) % height) * width + x] - field[((y + height - 1) % height) * width + x];
      const edge = Math.hypot(dx, dy, 1);
      normals[k] = 127.5 * (1 - dx / edge);
      normals[k + 1] = 127.5 * (1 - dy / edge);
      normals[k + 2] = 127.5 * (1 + 1 / edge);
      normals[k + 3] = 255;
      const matte = Math.round(clamp(236 + 16 * field[i], 215, 253));
      roughness[k] = roughness[k + 1] = roughness[k + 2] = matte;
      roughness[k + 3] = 255;
    }
  }
  return { width, height, field, normal: texture(normals, width, height, region), roughness: texture(roughness, width, height, region) };
}

const palettes = {
  golden: { ground: [217, 158, 99], tipping: [125, 89, 65], cream: [250, 237, 217], bridge: [197, 125, 74] },
  tabby: { ground: [129, 121, 99], tipping: [44, 40, 34], cream: [247, 240, 224], bridge: [168, 118, 69] },
  gray: { ground: [120, 126, 136], tipping: [71, 77, 86], cream: [243, 240, 231] },
};

// The golden's shaded mantle is uninterrupted across the flanks. Only the
// crown carries gently pencilled guard hairs. Cream wraps into the cheek ruff.
function goldenPattern(region, x, y, z, u, v) {
  const front = smooth(-0.18, 0.70, z);
  const ripple = 0.07 * Math.sin(x * 4.3 + z * 3.2) * Math.sin(y * 4.5 - z);
  if (region === 'head') {
    const crown = smooth(0.14, 0.96, y + ripple) * (0.40 + 0.50 * (1 - front));
    const cheek = Math.abs(x);
    const browTrace = Math.min(Math.abs(cheek - (0.105 + 0.12 * y)), Math.abs(cheek - (0.24 + 0.23 * y)));
    const pencil = (1 - smooth(0.012, 0.065, browTrace)) * smooth(0.31, 0.57, y)
      * (1 - smooth(0.70, 0.94, y)) * front;
    const cheekRuff = smooth(0.14, 0.91, (0.62 - 1.06 * y + 0.18 * cheek) * (0.26 + 0.74 * front));
    const bridge = Math.exp(-((x / 0.18) ** 2 + ((y - 0.015) / 0.32) ** 2)) * front;
    return [crown + 0.46 * pencil, cheekRuff * (1 - 0.91 * bridge), 0.79 * bridge];
  }
  if (region === 'tail') {
    const dorsal = 0.5 + 0.5 * Math.cos(tau * v + 0.4 * Math.sin(u * 3));
    return [0.10 + 0.42 * dorsal * smooth(0.70, 1, u), 0.08 + (1 - dorsal) * 0.41];
  }
  if (region === 'paw') return [0, 0.87 + 0.10 * front];
  const mantle = smooth(-0.18, 0.96, y - 0.19 * z + ripple);
  const bib = Math.max(smooth(0.1, 0.77, -y + z * 0.46 + ripple), smooth(0.52, 0.94, -x - 0.21 * y));
  return [0.10 + 0.50 * mantle, 0.12 + 0.85 * bib];
}

// The gray's small white locket starts below the nose and narrows into its
// throat. The socks sit on the toes, leaving the back of each foreleg gray.
function grayPattern(region, x, y, z, u, v) {
  const front = smooth(0.10, 0.72, z);
  if (region === 'head') {
    const cheek = Math.abs(x);
    const blaze = 0.29 * Math.exp(-(((x - 0.23) / 0.21) ** 2));
    const chin = -y + blaze - 0.38 * cheek * cheek + 0.07 * x;
    const brow = Math.min(Math.abs(cheek - 0.19 - 0.07 * y), Math.abs(cheek - 0.35 - 0.14 * y));
    const pencil = (1 - smooth(0.01, 0.070, brow)) * smooth(0.20, 0.55, y) * front;
    const collar = smooth(0.58, 0.82, cheek) * (1 - smooth(-0.48, -0.30, y));
    return [0.12 + 0.33 * smooth(-0.10, 0.96, y) + 0.33 * pencil + 0.19 * collar,
      front * smooth(0.15, 0.34, chin)];
  }
  if (region === 'paw') return [0.18, smooth(-0.18, 0.20, z + (0.05 - y) * 0.16)];
  if (region === 'tail') return [0.12 + 0.52 * smooth(0.55, 1, u) + 0.14 * Math.cos(tau * v), 0];
  const locket = x - 0.23 * y - 0.15 * Math.abs(z - 0.14);
  const chest = Math.max(smooth(0.57, 0.86, locket), smooth(0.65, 1.02, -y + 0.19 * x));
  return [0.12 + 0.31 * smooth(-0.2, 0.94, y), chest];
}

// Individual locks spread from the crown toward the eyes. Narrow ends fade
// into the tawny brow, leaving breaks of lighter fur between adjacent forks.
function crownLock(cheek, y, root, tip, end, bend) {
  const t = clamp((y - end) / (1 - end), 0, 1);
  const center = lerp(tip, root, t) + bend * Math.sin(Math.PI * t);
  const width = 0.012 + 0.037 * Math.sqrt(t);
  return (1 - smooth(width * 0.15, width + 0.025, Math.abs(cheek - center))) * smooth(0, 0.20, t);
}

function tabbyHead(x, y, z, grain) {
  const front = smooth(0.05, 0.75, z), cheek = Math.abs(x);
  const strands = cheek + 0.011 * Math.sin(y * 23 + x * 8) + 0.012 * grain;
  const locks = Math.max(crownLock(strands, y, 0.095, 0.07, 0.31, 0.050),
    crownLock(strands, y, 0.16, 0.34, 0.37 + 0.028 * x, 0.045),
    0.77 * crownLock(strands, y, 0.25, 0.56, 0.30, 0.063));
  const temple = smooth(0.54, 0.78, cheek);
  const bar = -0.24 + (cheek - 0.56) * 0.58 + 0.045 * Math.sin(9 * cheek);
  const cheeks = temple * (1 - smooth(0.018, 0.064, Math.min(Math.abs(y - bar), Math.abs(y - bar - 0.24))));
  const nape = (1 - front) * smooth(-0.05, 0.40, y) * smooth(0.48, 0.91, Math.cos(13 * x + 1.2 * z));
  const socket = 0.17 - 1.10 * (cheek - 0.41) ** 2;
  const mascara = (1 - smooth(0.012, 0.073, Math.abs(y - socket))) * smooth(0.11, 0.25, cheek)
    * (1 - smooth(0.68, 0.81, cheek)) * front;
  const dark = Math.max(0.97 * locks * smooth(-0.40, 0.54, z), 0.88 * cheeks, 0.77 * nape, 0.84 * mascara);
  const chin = -y + 0.08 * Math.exp(-20 * x * x) - 0.38 * x * x;
  const bridge = Math.exp(-((x / 0.20) ** 2 + ((y - 0.015) / 0.39) ** 2)) * front;
  const cream = front * smooth(0.080, 0.50, chin) * (1 - 0.85 * bridge);
  return [0.09 + 0.91 * dark, cream, 0.79 * bridge];
}

function tabbyPattern(region, x, y, z, u, v, grain) {
  if (region === 'head') return tabbyHead(x, y, z, grain);
  if (region === 'paw') {
    const wristBars = smooth(0.33, 0.88, Math.cos((z + 0.07 * x) * 16));
    const sock = smooth(0.48, 0.73, z - 0.15 * y + 0.075 * Math.sin(9 * x + 2 * y) + 0.025 * grain);
    const toeSpot = Math.exp(-(((x - 0.17) / 0.14) ** 2 + ((z - 0.83) / 0.16) ** 2))
      * smooth(-0.16, 0.25, y) * (0.83 + 0.14 * grain);
    return [0.18 + 0.55 * wristBars, sock * (1 - toeSpot)];
  }
  if (region === 'tail') {
    const phase = u * 29 + 0.28 * Math.sin(tau * v + u * 8) + 0.45 * Math.sin(u * 11);
    const rings = smooth(0.05, 0.62, Math.cos(phase));
    return [0.11 + 0.88 * Math.max(rings, smooth(0.63, 0.82, u)), 0];
  }
  // The narrow stripes descend from a darker spinal line. Their width, angle
  // and lower endpoint vary across the shoulder, waist and haunch.
  const fall = 1 - y;
  const station = x + 0.09 * fall * Math.sin(3.5 * x + 1.3 * z) + 0.04 * Math.sin(5 * y - 2 * z);
  const phase = 39 * station + 0.78 * Math.sin(5 * station + z) + 0.39 * grain;
  const taper = smooth(-0.50, 0.27, y + 0.19 * Math.sin(13 * x + z));
  const bars = smooth(0.49 - 0.35 * taper, 1.01 - 0.13 * taper, Math.cos(phase)) * taper;
  const spine = smooth(0.28, 0.75, y) * (1 - smooth(0.08, 0.27, Math.abs(z + 0.05 * Math.sin(7 * x))));
  const bib = Math.max(smooth(0.49, 0.76, x - 0.19 * y - 0.18 * Math.abs(z)),
    smooth(0.59, 1.02, -y + 0.17 * x));
  const ticking = 0.11 * (0.5 + 0.5 * Math.sin(24 * x + 4.3 * Math.cos(6 * z) + 12 * y));
  return [0.12 + ticking + 0.70 * Math.max(bars, spine), bib];
}

const patterns = { golden: goldenPattern, tabby: tabbyPattern, gray: grayPattern };

export function createCatFur(kit, variant, region) {
  const palette = palettes[variant], pattern = patterns[variant];
  if (!palette) throw new RangeError('Unknown cat coat: ' + variant);
  const paint = kit.material('#ffffff', { name: 'fur-' + variant + '-' + region, roughness: 1, metalness: 0 });
  if (paint.map) return paint;
  if (!detailByKit.has(kit)) detailByKit.set(kit, new Map());
  const shared = detailByKit.get(kit);
  if (!shared.has(region)) {
    const details = makeDetails(region);
    shared.set(region, details);
    // The kit disposes all its materials together. Exactly one material per
    // region owns the normal and roughness textures shared across coats.
    paint.addEventListener('dispose', () => { details.normal.dispose(); details.roughness.dispose(); });
  }
  const { width, height, field, normal, roughness } = shared.get(region);
  const colors = new Uint8Array(width * height * 4);
  // The shorter blue-gray coat scatters light more evenly than the golden plush.
  const fiberContrast = { gray: 8, golden: 13, tabby: 21 }[variant];
  for (let row = 0; row < height; row++) {
    const v = (row + 0.5) / height;
    const y = -Math.cos(Math.PI * v), ring = Math.sin(Math.PI * v);
    for (let col = 0; col < width; col++) {
      const u = (col + 0.5) / width, i = row * width + col;
      const x = -Math.cos(tau * u) * ring, z = Math.sin(tau * u) * ring;
      const grain = clamp(field[i], -1.2, 1.2);
      const [tipping, cream, bridge = 0] = pattern(region, x, y, z, u, v, grain);
      const fiber = grain * fiberContrast;
      for (let c = 0; c < 3; c++) {
        const hair = lerp(palette.ground[c], palette.tipping[c], tipping);
        const shaded = lerp(hair, palette.cream[c], cream);
        const albedo = bridge ? lerp(shaded, palette.bridge[c], bridge) : shaded;
        colors[4 * i + c] = Math.round(clamp(albedo + fiber, 0, 255));
      }
      colors[4 * i + 3] = 255;
    }
  }
  const coat = texture(colors, width, height, region, true);
  paint.map = coat;
  paint.normalMap = normal;
  paint.normalScale.setScalar(variant === 'gray' ? 0.044 : 0.075);
  paint.roughnessMap = roughness;
  paint.addEventListener('dispose', () => coat.dispose());
  return paint;
}
