import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';
import { createCats as createRefinedCats, updateCats as updateRefinedCats } from './golden-cat.mjs';

const coats = {
  gray: { base: [153, 151, 153], stripe: [104, 102, 107], cream: [248, 239, 227], marking: 0.15 },
  tabby: { base: [155, 118, 82], stripe: [61, 49, 43], cream: [248, 230, 200], marking: 0.92 },
  golden: { base: [217, 142, 68], stripe: [173, 100, 58], cream: [251, 223, 185], marking: 0.60 },
};

function smooth(low, high, value) {
  const t = THREE.MathUtils.clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Paint the coat in sphere coordinates. The tabby's stripes follow its volume
 * around the back and taper into its white bib without additional mesh seams. */
function coatMaterial(kit, palette, face) {
  const width = 192, height = 128;
  const pixels = new Uint8Array(width * height * 4);
  const { base, stripe, cream, marking } = palette;
  for (let row = 0; row < height; row++) {
    const latitude = Math.PI * (1 - (row + 0.5) / height);
    const y = Math.cos(latitude), ring = Math.sin(latitude);
    for (let col = 0; col < width; col++) {
      const longitude = 2 * Math.PI * (col + 0.5) / width;
      const x = -Math.cos(longitude) * ring, z = Math.sin(longitude) * ring;
      const front = smooth(-0.1, 0.7, z);
      const phase = face
        ? Math.abs(x) * 16.0 - y * 2.7 + Math.sin(y * 3)
        : x * 15.0 + y * 2 + Math.sin(z * 5 + x * 5) * 1.1;
      const stripeBody = smooth(0.43, 0.94, Math.cos(phase));
      const stripeMask = stripeBody * marking * (face
        ? smooth(0.08, 0.61, y + 0.6 * Math.abs(x) ** 2) * (0.35 + 0.65 * front)
        : smooth(-0.44, 0.42, y));
      const muzzle = 1 - smooth(0.65, 1.1, ((Math.abs(x) - 0.21) / 0.43) ** 2 + ((y + 0.29) / 0.45) ** 2);
      const blaze = (1 - smooth(0.05, 0.28, Math.abs(x))) * (1 - smooth(-0.1, 0.38, y)) * 0.8;
      const white = face
        ? Math.max(muzzle, blaze, smooth(0.05, 0.71, -y + 0.16 * Math.cos(x * 4.7))) * front
        : smooth(0.23, 0.72, -y + Math.max(0, z) * 0.24 + 0.12 * Math.sin(longitude * 2));
      // Small, irregular follicles on each whisker pad stay attached to the fur.
      const cheekX = Math.abs(x);
      const follicles = face ? front * Math.max(
        Math.exp(-950 * ((cheekX - 0.30) ** 2 + (y + 0.22) ** 2)),
        Math.exp(-1050 * ((cheekX - 0.42) ** 2 + (y + 0.27) ** 2)),
        Math.exp(-1100 * ((cheekX - 0.24) ** 2 + (y + 0.33) ** 2))) : 0;
      const fiber = Math.sin(longitude * 113 + 2.3 * Math.sin(latitude * 15)) * Math.sin(latitude * 59) * 3;
      const warmth = smooth(-0.4, 0.8, y) * 3 + fiber;
      const offset = 4 * (row * width + col);
      for (let channel = 0; channel < 3; channel++) {
        const fur = THREE.MathUtils.lerp(base[channel], stripe[channel], stripeMask);
        pixels[offset + channel] = Math.round(THREE.MathUtils.lerp(fur, cream[channel], white) + warmth - 83 * follicles);
      }
      pixels[offset + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = kit.material('#ffffff', { name: `coat-${base[0]}-${face ? 'face' : 'body'}`, roughness: 0.96 });
  material.map = map;
  material.bumpMap = map;
  material.bumpScale = 0.012;
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

function earGeometry(kit, name, coat) {
  return kit.geometry(`sculpted-ear-${name}`, () => {
    const edge = new THREE.CatmullRomCurve3([[-0.11,-0.060],[-0.079,0.053],[-0.026,0.150],
      [-0.011,0.169],[0.006,0.157],[0.082,0.047],[0.113,-0.056],[0.036,-0.083],
      [-0.076,-0.082]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
    const outside = new THREE.Color(...coat.base.map(c => c / 255)).convertSRGBToLinear();
    const inside = new THREE.Color('#cf9689'), deep = new THREE.Color('#ad776f');
    const rim = outside.clone().lerp(new THREE.Color('#f5deca'), 0.35);
    const rings = [[0.01,-0.050,outside],[0.74,-0.038,outside],[1.00,-0.008,outside],
      [0.98,0.022,outside],[0.80,0.047,rim],[0.61,0.032,inside],[0.35,0.014,deep],[0.005,0.009,deep]];
    const points = [], colors = [], indices = [], sides = 30;
    rings.forEach(([scale, z, tint], i) => {
      for (let j = 0; j < sides; j++) {
        const p = edge.getPoint(j / sides);
        // The apex bends back and the raised rim casts a crescent into the concha.
        points.push(p.x * scale, 0.013 + (p.y - 0.013) * scale, z - 0.20 * Math.max(p.y * scale, 0));
        colors.push(tint.r, tint.g, tint.b);
        const a = i * sides + j, b = i * sides + (j + 1) % sides;
        if (i) indices.push(a - sides, a, b, a - sides, b, b - sides);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  });
}

const cheekWidth = y => 1 + 0.18 * Math.exp(-((y + 0.20) ** 2) / 0.42);
const muzzleDepth = (x, y) => 1 + 0.18 * Math.exp(-((Math.abs(x) - 0.23) ** 2 / 0.06 + (y + 0.23) ** 2 / 0.14));

/** Sample the same skull surface as the mesh, so the lid follows the brow. */
function faceDepth(x, y) {
  const v = y / 0.263, u = x / (0.315 * cheekWidth(v));
  return 0.26 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * muzzleDepth(u, v);
}

function eyelid(kit) {
  return kit.geometry('cat-closed-lid', () => {
    const line = new THREE.CatmullRomCurve3([[0.051,0.015],[0.086,0.036],[0.127,0.047],
      [0.168,0.044],[0.211,0.027]].map(([x,y]) => new THREE.Vector3(x,y,faceDepth(x,y) + 0.003)));
    const shape = new THREE.TubeGeometry(line, 16, 0.011, 7, false);
    const p = shape.attributes.position, vertex = new THREE.Vector3();
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, center = line.getPointAt(t), radius = 0.12 + 0.88 * Math.sin(Math.PI * t) ** 0.62;
      for (let side = 0; side <= 7; side++) {
        const j = i * 8 + side;
        vertex.fromBufferAttribute(p, j).sub(center).multiplyScalar(radius).add(center);
        p.setXYZ(j, vertex.x, vertex.y, vertex.z);
      }
    }
    shape.computeVertexNormals();
    return shape;
  });
}

function sleepyFace(kit, head, coat, name) {
  // Flatten the bridge and broaden the cheeks, with the two muzzle pads sculpted
  // directly into the head surface for a continuous fur-to-muzzle transition.
  const skull = kit.geometry('cat-skull', () => {
    const g = new THREE.SphereGeometry(1, 32, 20);
    const positions = g.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      positions.setXYZ(i, x * cheekWidth(y), y, z > 0 ? z * muzzleDepth(x, y) : z);
    }
    g.computeVertexNormals();
    return g;
  });
  const face = kit.mesh(head, skull, coatMaterial(kit, coat, true));
  face.scale.set(0.315, 0.263, 0.26);
  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.205, 0.183, -0.005);
    ear.rotation.z = -side * 0.21;
    head.add(ear);
    ear.rotation.y = side * 0.14;
    kit.mesh(ear, earGeometry(kit, name, coat), kit.material('#ffffff', {vertexColors:true})).scale.x = side;
    ears.push(ear);

    kit.mesh(head, eyelid(kit), '#4c3d36').scale.x = side;
    kit.curve(head, [[0, -0.061, 0.293], [side * 0.031, -0.085, 0.289],
      [side * 0.073, -0.080, 0.283]], 0.005, '#a7836c');
  }
  kit.ball(head, [0.036, 0.022, 0.019], '#ba8075', [0, -0.039, 0.291]);
  return ears;
}

export function createCats(parent, kit) {
  const definitions = [
    { name: 'CatGray', pattern: 'gray', position: [-1.95, config.tabletop, 0.68], scale: 1.00, angle: -0.38 },
    { name: 'CatTabby', pattern: 'tabby', position: [1.54, config.tabletop, 0.60], scale: 0.98, angle: -0.67 },
  ];
  const cats = definitions.map(({ name, pattern, position, scale, angle }) => {
    const cat = new THREE.Group();
    cat.name = name;
    cat.position.set(...position);
    cat.scale.setScalar(scale);
    cat.rotation.y = angle;
    parent.add(cat);
    const coat = coats[pattern];
    const curled = pattern === 'golden';
    const upright = pattern === 'tabby';
    const body = kit.ball(cat, [curled ? 0.58 : 0.48, 0.28, curled ? 0.39 : 0.32],
      coatMaterial(kit, coat, false), [curled ? 0.11 : -0.06, upright ? 0.30 : 0.252, -0.02]);
    body.rotation.z = upright ? -0.18 : 0.05;
    const head = new THREE.Group();
    cat.add(head);
    if (upright) {
      // The tabby loafs with its ruff lifted, elbows beneath it, gazing toward the laptop.
      head.position.set(0.05, 0.48, 0.18);
      head.rotation.set(-0.20, -0.28, 0.13);
      kit.ball(cat, [0.238, 0.26, 0.19], '#deceb7', [0.045, 0.27, 0.19]);
    } else if (curled) {
      // The ginger cat sleeps on one side, cheek toward its chest and tail looped across the belly.
      head.position.set(-0.25, 0.268, 0.19);
      head.rotation.set(0.02, 0.30, 0.47);
    } else {
      head.position.set(0.17, 0.255, 0.22);
      head.rotation.set(0.08, 0.10, -0.21);
      head.scale.set(0.90, 1.04, 1);
    }
    const ears = sleepyFace(kit, head, coat, pattern);
    const pawGeometry = kit.geometry('tucked-cat-paw', () => {
      const g = new THREE.SphereGeometry(1, 32, 16);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const crease = Math.exp(-((Math.abs(x) - 0.34) ** 2) / 0.008) * Math.max(z, 0) ** 2;
        p.setXYZ(i, x * (0.85 + 0.18 * z), y - 0.29 * crease, z - 0.11 * crease);
      }
      g.computeVertexNormals();
      return g;
    });
    const pawColor = {gray:'#e9dfd5', tabby:'#ead9c1', golden:'#ebcda3'}[pattern];
    const paws = upright ? [[-0.065, 0.102, 0.315], [0.17, 0.105, 0.285]]
      : curled ? [[-0.21, 0.105, 0.322], [-0.094, 0.115, 0.294]]
        : [[0.077, 0.086, 0.36], [0.24, 0.078, 0.34]];
    for (const [i, pos] of paws.entries()) {
      const paw = kit.mesh(cat, pawGeometry, pawColor, pos);
      paw.scale.set(curled ? 0.087 : 0.10, upright ? 0.10 : 0.079, upright ? 0.19 : 0.174);
      paw.rotation.set(upright ? -0.25 : -0.07, (i ? -1 : 1) * (curled ? 0.75 : 0.20), 0);
    }
    const points = curled
      ? [[0.21, 0.24, -0.24], [0.57, 0.22, -0.02], [0.53, 0.17, 0.26], [0.31, 0.16, 0.38], [0.028, 0.17, 0.40], [-0.09, 0.21, 0.37]]
      : upright
        ? [[-0.34,0.24,-0.24],[-0.47,0.13,-0.08],[-0.43,0.10,0.20],[-0.25,0.12,0.28],[-0.12,0.12,0.25]]
        : [[-0.33,0.25,-0.19],[-0.52,0.17,0.02],[-0.43,0.14,0.26],[-0.24,0.13,0.34],[-0.055,0.14,0.32]];
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const shape = kit.geometry(`cat-tail-${pattern}`, () => {
      const geometry = new THREE.TubeGeometry(path, 40, curled ? 0.155 : 0.103, 14, false);
      const vertex = new THREE.Vector3();
      const tint = new THREE.Color(), colors = [];
      const positions = geometry.attributes.position;
      const base = new THREE.Color({ tabby:'#a17b52', gray:'#8e898e', golden:'#ce8a47' }[pattern]);
      const stripe = new THREE.Color({ tabby:'#554537', gray:'#817f83', golden:'#b67640' }[pattern]);
      const tip = new THREE.Color(curled ? '#ead0a6' : '#ab9b93');
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, center = path.getPointAt(t);
        const radius = Math.sqrt(Math.max(0.0001, 1 - Math.pow(t, curled ? 3.6 : 5)));
        for (let side = 0; side <= 14; side++) {
          const index = i * 15 + side;
          const angle = 2 * Math.PI * side / 14;
          const irregularity = curled ? 1 + 0.035 * Math.sin(t * 62 + angle * 4) : 1;
          vertex.fromBufferAttribute(positions, index).sub(center).multiplyScalar(radius * irregularity).add(center);
          positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
          const band = smooth(0.35, 1, Math.cos((t + 0.016 * Math.sin(angle)) * 30));
          tint.copy(base).lerp(stripe, band * (curled ? 0.38 : 0.75)).lerp(tip, smooth(0.67,1,t) * (curled ? 0.93 : 0.3));
          colors.push(tint.r, tint.g, tint.b);
        }
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      return geometry;
    });
    const tail = kit.mesh(cat, shape, kit.material('#ffffff', {name:'tipped-tail', vertexColors:true}));
    return { cat, body, ears, tail };
  });
  return [...cats, ...createRefinedCats(parent, kit)];
}

export function updateCats(cats, time) {
  cats.slice(0, 2).forEach(({ body, ears, tail }, i) => {
    body.scale.y = 0.28 * (1 + Math.sin(time * 1.7 + i) * 0.018);
    ears[0].rotation.x = Math.sin(time * 0.71 + i * 2) ** 18 * 0.08;
    tail.rotation.y = Math.sin(time * 0.45 + i) * 0.018;
  });
  updateRefinedCats(cats.slice(2), time);
}
