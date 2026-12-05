import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';
import { createCatFur } from './cat-fur.mjs';
import { addGoldenCheekFur } from './cat-furnishings.mjs';
import { curledBody, loafBody, foreleg } from './cat-shapes.mjs';

function smooth(low, high, value) {
  const t = THREE.MathUtils.clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

function earGeometry(kit, name) {
  return kit.geometry(`sculpted-ear-${name}`, () => {
    const edge = new THREE.CatmullRomCurve3([[-0.11,-0.060],[-0.079,0.053],[-0.031,0.146],
      [-0.021,0.161],[-0.011,0.165],[0.002,0.158],[0.082,0.047],[0.113,-0.056],[0.036,-0.083],
      [-0.076,-0.082]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
    const outside = new THREE.Color({ gray: '#655f60', tabby: '#765e49', golden: '#ceab7e' }[name]);
    const inside = new THREE.Color({gray:'#ad9187',tabby:'#c79b84',golden:'#e8b7a3'}[name]);
    const deep = new THREE.Color({gray:'#75665f',tabby:'#8b6756',golden:'#c79385'}[name]);
    const rim = outside.clone().lerp(new THREE.Color('#f5deca'), 0.35);
    const rings = [[0.01,-0.050,outside],[0.74,-0.038,outside],[1.00,-0.008,outside],
      [0.98,0.022,outside],[0.80,0.047,rim],[0.61,0.032,inside],[0.35,0.014,deep],[0.005,0.009,deep]];
    const points = [], colors = [], indices = [], sides = 30;
    rings.forEach(([scale, z, tint], i) => {
      for (let j = 0; j < sides; j++) {
        const p = edge.getPoint(j / sides);
        // The apex bends back and the raised rim casts a crescent into the concha.
        const height = 0.013 + (p.y - 0.013) * scale;
        const tip = smooth(0.015, 0.17, height);
        points.push(p.x * scale, height, z * (1.45 - 0.88 * tip) - 0.033 * tip);
        colors.push(tint.r, tint.g, tint.b);
        const a = i * sides + j, b = i * sides + (j + 1) % sides;
        if (i) indices.push(a - sides, a, b, a - sides, b, b - sides);
      }
    });
    // Tapered hairs climb the inner wall from the lower fold; the longer ear
    // furnishings are particularly distinctive on the fluffy golden cat.
    const tuft = new THREE.Color(name === 'golden' ? '#f5e3c7' : '#c6b9a3');
    for (let i = 0; i < 13; i++) {
      const row = i % 2, side = i % 3 === 0 ? -1 : 1;
      const x = side * (0.014 + 0.016 * (i % 4));
      const y = -0.035 + 0.011 * (i % 5), length = (0.030 + 0.010 * (i % 3)) * (name === 'golden' ? 1.5 : 0.9);
      const z = 0.037 + 0.002 * row, start = points.length / 3;
      points.push(x - 0.005,y,z,x + 0.005,y,z,x + side * (0.011 + 0.005 * row),y + length,z + 0.002);
      for (let k = 0; k < 3; k++) colors.push(tuft.r,tuft.g,tuft.b);
      indices.push(start,start+1,start+2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  });
}

function cheekWidth(y, plush) {
  const cheek = Math.exp(-((y + 0.19) ** 2) / 0.24);
  return 1 + (plush ? 0.167 : 0.115) * cheek - (plush ? 0.14 : 0) * smooth(0.42, 0.95, -y);
}
function muzzleDepth(x, y, plush) {
  const pad = Math.exp(-((Math.abs(x) - 0.23) ** 2 / 0.050 + (y + 0.235) ** 2 / 0.073));
  const bridge = Math.exp(-(x * x / 0.022 + (y + 0.025) ** 2 / 0.12));
  const chin = Math.exp(-(x * x / 0.15 + (y + 0.57) ** 2 / 0.058));
  return 1 + (plush ? 0.29 : 0.18) * pad + (plush ? 0.09 : 0) * (bridge + chin);
}

/** Sample the same skull surface as the mesh, so the lid follows the brow. */
function faceDepth(x, y, plush = false) {
  const v = y / 0.263, u = x / (0.315 * cheekWidth(v, plush));
  return 0.26 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * muzzleDepth(u, v, plush);
}

function eyelid(kit, plush) {
  return kit.geometry('cat-closed-lid-' + plush, () => {
    const line = new THREE.CatmullRomCurve3([[0.051,0.015],[0.086,0.036],[0.127,0.047],
      [0.168,0.044],[0.211,0.027]].map(([x,y]) => new THREE.Vector3(x,y,faceDepth(x,y,plush) + 0.0015)));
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

function sleepyFace(kit, head, name) {
  // Flatten the bridge and broaden the cheeks, with the two muzzle pads sculpted
  // directly into the head surface for a continuous fur-to-muzzle transition.
  const golden = name === 'golden';
  const skull = kit.geometry('cat-skull-' + golden, () => {
    const g = new THREE.SphereGeometry(1, 36, 24);
    const positions = g.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      positions.setXYZ(i, x * cheekWidth(y, golden), y, z > 0 ? z * muzzleDepth(x, y, golden) : z);
    }
    g.computeVertexNormals();
    return g;
  });
  const face = kit.mesh(head, skull, createCatFur(kit, name, 'head'));
  face.name = head.name + 'Surface';
  face.scale.set(0.315, 0.263, 0.26);
  if (golden) addGoldenCheekFur(kit, face);
  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * (golden ? 0.183 : 0.194), golden ? 0.155 : 0.159, -0.002);
    ear.rotation.z = -side * (golden ? 0.19 : 0.14);
    ear.scale.set(golden ? 0.94 : 0.93, golden ? 1.15 : name === 'tabby' ? 1.48 : 1.38, 0.97);
    head.add(ear);
    ear.rotation.y = side * 0.36;
    kit.mesh(ear, earGeometry(kit, name), kit.material('#ffffff', {vertexColors:true})).scale.x = side;
    ears.push(ear);

    kit.mesh(head, eyelid(kit, golden), '#4c3d36').scale.x = side;
    const lip = golden ? [[0,-0.061],[0.004,-0.079],[0.030,-0.089],[0.065,-0.077]]
      : [[0,-0.062],[0.002,-0.081],[0.024,-0.086],[0.056,-0.083]];
    kit.curve(head, lip.map(([x,y]) => [side*x,y,faceDepth(x,y,golden) - 0.0005]), 0.0031,
      name === 'gray' ? '#5a514e' : name === 'tabby' ? '#635044' : '#92735e');
    const whiskers = kit.geometry('whiskers-' + golden, () => {
      const vertices = [], indices = [];
      for (let w = 0; w < 3; w++) {
        const y = -0.057 - w * 0.017, start = vertices.length / 3;
        const stroke = new THREE.CatmullRomCurve3([[0.125,y,faceDepth(0.125,y,golden) - 0.002],
          [0.235,y + 0.010 - w * 0.005,0.276],[0.395 - w * 0.028,y + 0.023 - w * 0.022,0.218 + w * 0.004]]
          .map(p => new THREE.Vector3(...p)));
        for (let k = 0; k <= 8; k++) {
          const t = k / 8, point = stroke.getPoint(t), radius = 0.00175 * (1 - t * 0.9);
          for (let j = 0; j < 4; j++) {
            vertices.push(point.x,point.y + radius * Math.sin(j*Math.PI/2),point.z + radius * Math.cos(j*Math.PI/2));
            const a = start + 4*k + j, b = start + 4*k + (j+1)%4;
            if (k) indices.push(a - 4,b - 4,b,a - 4,b,a);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    });
    const fan = kit.mesh(head, whiskers, name === 'gray' ? '#d4cdca' : '#d9cbb9');
    fan.scale.x = side;
    fan.castShadow = fan.receiveShadow = false;
  }
  const noseShape = kit.geometry('soft-triangle-cat-nose-' + name, () => {
    const g = new THREE.SphereGeometry(1, 24, 14), p = g.attributes.position;
    const leather = new THREE.Color({golden:'#c99278',gray:'#564746',tabby:'#b97650'}[name]);
    const edge = new THREE.Color({golden:'#71544a',gray:'#382f32',tabby:'#45352e'}[name]);
    const colors = [], tint = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nostril = Math.exp(-((Math.abs(x) - 0.72) ** 2 / 0.018 + (y + 0.025) ** 2 / 0.09));
      p.setXYZ(i, x * (0.81 + 0.48 * y), y - 0.09 * Math.exp(-16*x*x) * Math.max(y,0), z*(1-0.20*nostril));
      tint.copy(edge).lerp(leather, smooth(0.09,0.56,z) * (1 - 0.93*nostril));
      colors.push(tint.r,tint.g,tint.b);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return g;
  });
  const nose = kit.mesh(head, noseShape, kit.material('#ffffff', {vertexColors:true,roughness:0.74}),
    [0,-0.045,faceDepth(0,-0.045,golden) + 0.001]);
  nose.scale.set(name === 'gray' ? 0.045 : 0.052, golden ? 0.024 : 0.026, 0.016);
  return ears;
}

const poses = [
  {
    name: 'CatGray', coat: 'gray', position: [-1.95, config.tabletop, 0.68], scale: 1, yaw: -0.38,
    headAt: [0.154,0.248,0.219], headTurn: [0.025,0.085,-0.138], headSize: [0.89,0.98,1.02],
    paws: [[0.077,0.049,0.350,0.30],[0.233,0.052,0.338,-0.16]],
    tail: [[-0.35,0.214,-0.19],[-0.512,0.131,-0.058],[-0.485,0.110,0.155],
      [-0.363,0.104,0.306],[-0.189,0.093,0.338],[-0.073,0.101,0.318]], tailWidth: 0.106,
  }, {
    name: 'CatTabby', coat: 'tabby', position: [1.54, config.tabletop, 0.60], scale: 0.98, yaw: -0.67,
    headAt: [0.101,0.412,0.185], headTurn: [-0.145,-0.233,0.091], headSize: [0.906,1.01,1.03],
    paws: [[0.018,0.046,0.354,0.19],[0.171,0.046,0.303,-0.10]],
    tail: [[-0.375,0.215,-0.209],[-0.516,0.131,-0.069],[-0.506,0.111,0.115],
      [-0.394,0.097,0.236],[-0.217,0.096,0.278],[-0.123,0.102,0.260]], tailWidth: 0.095,
  }, {
    name: 'CatGolden', coat: 'golden', position: [1.28, 0.075, 0.93], scale: 1.30, yaw: -0.50,
    headAt: [-0.255,0.290,0.203], headTurn: [-0.085,0.11,0.125], headSize: [1.04,1,1],
    paws: [[-0.325,0.050,0.372,0.30],[-0.141,0.051,0.370,-0.30]],
    tail: [[0.37,0.21,-0.18],[0.56,0.146,-0.01],[0.51,0.133,0.255],
      [0.32,0.130,0.355],[0.11,0.130,0.40],[-0.052,0.128,0.396]], tailWidth: 0.155,
  },
];

function curledTail(kit, pose) {
  return kit.geometry('tail-' + pose.coat, () => {
    const path = new THREE.CatmullRomCurve3(pose.tail.map(p => new THREE.Vector3(...p)));
    const steps = 40, sides = 14, plush = pose.coat === 'golden';
    const shape = new THREE.TubeGeometry(path, steps, pose.tailWidth, sides, false);
    const p = shape.attributes.position, vertex = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, center = path.getPointAt(t);
      const radius = Math.sqrt(Math.max(0.0001, 1 - Math.pow(t, plush ? 3.6 : 5)));
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        const variation = plush ? 1 + 0.015 * Math.sin(t * 47 + j * 8 * Math.PI / sides) : 1;
        vertex.fromBufferAttribute(p,k).sub(center).multiplyScalar(radius * variation).add(center);
        p.setXYZ(k,vertex.x, Math.max(0.003,vertex.y),vertex.z);
      }
    }
    // Rotate at the attachment to the rump so the base stays in the coat.
    shape.translate(...pose.tail[0].map(v => -v));
    shape.computeVertexNormals();
    return shape;
  });
}

export function createCats(parent, kit) {
  return poses.filter(pose => pose.coat === 'golden').map(pose => {
    const cat = new THREE.Group();
    cat.name = pose.name;
    cat.position.set(...pose.position);
    cat.scale.setScalar(pose.scale);
    cat.rotation.y = pose.yaw;
    parent.add(cat);

    const golden = pose.coat === 'golden', tabby = pose.coat === 'tabby';
    const coat = createCatFur(kit, pose.coat, 'body');
    const body = kit.mesh(cat, golden ? curledBody(kit) : loafBody(kit, tabby), coat);
    const head = new THREE.Group();
    head.name = pose.name + 'Head';
    head.position.set(...pose.headAt);
    head.rotation.set(...pose.headTurn);
    head.scale.set(...pose.headSize);
    cat.add(head);
    const ears = sleepyFace(kit, head, pose.coat);

    pose.paws.forEach(([x,y,z,yaw], i) => {
      const paw = kit.mesh(cat, foreleg(kit), createCatFur(kit, pose.coat, 'paw'), [x,y,z]);
      paw.name = pose.name + 'Paw' + (i+1);
      paw.scale.set(tabby ? 0.091 : golden ? 0.098 : 0.094, golden ? 0.091 : 0.085, tabby ? 0.216 : golden ? 0.208 : 0.180);
      paw.rotation.y = yaw;
    });
    const tail = kit.mesh(cat, curledTail(kit, pose), createCatFur(kit, pose.coat, 'tail'), pose.tail[0]);
    return { cat, body, ears, tail };
  });
}

function twitch(time, period, width) {
  const phase = time % period;
  return phase < width ? Math.sin(Math.PI * phase / width) ** 2 * Math.sin(2 * Math.PI * phase / width) : 0;
}

export function updateCats(cats, time) {
  cats.forEach(({ body, ears, tail }, index) => {
    body.scale.y = 1 + Math.sin(time * 1.7 + index) * 0.018;
    ears[0].rotation.x = 0.091 * twitch(time + index*2.2, 8.9, 0.56);
    tail.rotation.y = 0.035 * twitch(time + 1.6 + index*2.5, 12.4, 1.8);
  });
}
