import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';
import { blinkAt } from './animation.mjs';
import { keySurface, keyTrio, laptopYaw } from './keyboard.mjs';
import { sampleStroke } from './typing.mjs';

const down = new THREE.Vector3(0, -1, 0);
const up = new THREE.Vector3(0, 1, 0);
const bodyYaw = 0.54;

function group(parent, name, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Horizontal rings describe the silhouette, so each garment has a hem, waist and shoulder.
function textile(kit, parent, name, profile, material) {
  const geometry = kit.geometry(name, () => new THREE.LatheGeometry(
    profile.map(([radius, height]) => new THREE.Vector2(radius, height)), 32));
  return kit.mesh(parent, geometry, material);
}

function garmentMaterial(kit) {
  const cloth = kit.material('#493347', { roughness: 0.92 });
  // A small repeating knit relief yields fine thread highlights with one material and no asset fetch.
  const size = 32;
  const pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const course = (y % 8) / 8;
      const wale = (x + ((y >> 3) % 2) * 2) % 8 / 8;
      const thread = Math.cos(2 * Math.PI * (wale + Math.abs(course - 0.5) * 0.9));
      pixels[y * size + x] = 128 + Math.round(42 * thread);
    }
  }
  const knit = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
  knit.magFilter = knit.minFilter = THREE.LinearFilter;
  knit.repeat.set(6, 4);
  knit.needsUpdate = true;
  cloth.bumpMap = knit;
  cloth.bumpScale = 0.0023;
  cloth.addEventListener('dispose', () => knit.dispose());
  return cloth;
}

function makeHoodie(kit, chest, cloth, c) {
  const knitTrim = '#503a4e';
  const body = textile(kit, chest, 'hoodie-bodice',
    [[0, -0.45], [0.40, -0.45], [0.45, -0.42], [0.47, -0.33],
      [0.51, -0.27], [0.53, -0.08], [0.52, 0.14], [0.47, 0.29], [0.36, 0.40], [0, 0.43]], cloth);
  body.scale.set(1.16, 1, 0.79);
  const waistband = textile(kit, chest, 'hoodie-waistband',
    [[0.43, -0.45], [0.46, -0.435], [0.46, -0.36], [0.45, -0.347]], knitTrim);
  waistband.scale.set(1.16, 1, 0.79);
  kit.ball(chest, [0.55, 0.27, 0.29], cloth, [0, 0.34, -0.21]);
  // Rolled edge follows the neckline and dips between the two eyelets.
  kit.curve(chest, [[-0.43,0.38,-0.19],[-0.45,0.43,0.03],[-0.35,0.39,0.21],[-0.14,0.28,0.32],
    [0,0.25,0.35],[0.22,0.32,0.29],[0.39,0.40,0.17],[0.44,0.42,-0.06],[0.36,0.36,-0.20]], 0.082, knitTrim);
  const pocket = kit.box(chest, [0.60, 0.21, 0.092], 0.044, knitTrim, [0, -0.245, 0.379]);
  pocket.rotation.x = -0.11;
  for (const sign of [-1, 1]) {
    const x = sign * 0.175;
    kit.ball(chest, [0.038,0.037,0.016], '#332730', [x,0.29,0.363]);
    kit.curve(chest, [[x,0.29,0.374],[x,0.19,0.399],[x,0.076,0.421],[x,-0.062,0.43]], 0.018, c.ivory);
    kit.ball(chest, [0.022,0.028,0.022], '#e8dac6', [x,-0.075,0.43]);
    kit.curve(chest, [[sign*0.21,-0.151,0.427],[sign*0.247,-0.197,0.432],[sign*0.285,-0.264,0.424]], 0.009, '#635064');
  }
}

function makeHead(kit, head, c) {
  const clay = kit.material(c.yellow, { roughness: 0.68 });
  kit.box(head, [1.36, 1.18, 1.06], 0.21, clay, [0, 0.635, 0]);
  const eyePaint = kit.material('#241b19', { roughness: 0.52 });
  const eyes = [-0.21, 0.21].map((x, i) => {
    const eye = kit.mesh(head, kit.geometry('eye-pill', () => new THREE.CapsuleGeometry(0.066, 0.10, 6, 18)), eyePaint, [x, 0.645, 0.535]);
    eye.scale.z = 0.40;
    eye.name = i ? 'EyeRight' : 'EyeLeft';
    return eye;
  });
  const headphones = group(head, 'Headphones');
  const metal = kit.material('#c7beb4', { metalness: 0.27, roughness: 0.42 });
  const gasket = '#8e8179';
  const yoke = [[-0.724,0.62,0],[-0.718,0.94,0],[-0.60,1.20,0],[-0.36,1.345,0],[0,1.385,0],
    [0.36,1.345,0],[0.60,1.20,0],[0.718,0.94,0],[0.724,0.62,0]];
  const band = kit.curve(headphones, yoke, 0.072, '#ebd9c6');
  band.scale.z = 1.85;
  for (const sign of [-1, 1]) {
    kit.ball(headphones, [0.12, 0.315, 0.255], gasket, [sign*0.657, 0.635, 0.02]);
    kit.ball(headphones, [0.14, 0.31, 0.255], metal, [sign*0.726, 0.635, 0.025]);
    kit.ball(headphones, [0.051, 0.255, 0.202], metal, [sign*0.829, 0.635, 0.025]);
    kit.cylinder(headphones, 0.027, 0.032, 0.13, metal, [sign*0.725,0.949,0]);
  }
  return eyes;
}

// Sculpt the cloth as one surface along the limb, including the bend and cuff.
// The real arm joints still control the path, but their meeting point has no visible seam.
function clothShell(kit, name, parent, materials, rings, profilePower = 1) {
  const seams = 20;
  const geometry = kit.geometry(name, () => {
    const result = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(rings.length * (seams + 1) * 3), 3);
    const uv = [];
    const faces = [];
    let groupStart = 0;
    let groupMaterial = 0;
    for (let row = 0; row < rings.length; row++) {
      const material = rings[row][3] ?? 0;
      if (material !== groupMaterial) {
        result.addGroup(groupStart, faces.length - groupStart, groupMaterial);
        groupStart = faces.length;
        groupMaterial = material;
      }
      for (let col = 0; col <= seams; col++) {
        uv.push(col / seams, rings[row][0]);
        if (row === rings.length - 1 || col === seams) continue;
        const a = row * (seams + 1) + col;
        faces.push(a, a + 1, a + seams + 1, a + 1, a + seams + 2, a + seams + 1);
      }
    }
    result.addGroup(groupStart, faces.length - groupStart, groupMaterial);
    result.setIndex(faces);
    result.setAttribute('position', positions);
    result.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return result;
  });
  const mesh = kit.mesh(parent, geometry, materials);
  const x = new THREE.Vector3();
  const z = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const before = new THREE.Vector3();
  const center = new THREE.Vector3();
  const points = geometry.attributes.position;
  const circle = Array.from({ length: seams + 1 }, (_, col) => {
    const angle = col / seams * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [Math.sign(cos) * Math.abs(cos) ** profilePower,
      Math.sign(sin) * Math.abs(sin) ** profilePower, Math.cos(12 * angle)];
  });
  function shape(sample) {
    rings.forEach(([t, width, depth, material], row) => {
      sample(t, center);
      sample(Math.max(0, t - 0.002), before);
      sample(Math.min(1, t + 0.002), tangent).sub(before).normalize();
      x.set(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
      z.crossVectors(tangent, x);
      circle.forEach(([cos, sin, rib], col) => {
        const ease = material === 1 ? 1 + 0.018 * rib : 1;
        const w = cos * width * ease;
        const d = sin * depth * ease;
        points.setXYZ(row * (seams + 1) + col,
          center.x + x.x * w + z.x * d,
          center.y + x.y * w + z.y * d,
          center.z + x.z * w + z.z * d);
      });
    });
    points.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  }
  return { mesh, shape };
}

function buildArm(kit, parent, side, cloth, c) {
  const sign = side === 'left' ? -1 : 1;
  const label = side === 'left' ? 'Left' : 'Right';
  const shoulder = group(parent, 'Shoulder' + label);
  shoulder.position.set(sign * 0.46, 0, 0).applyAxisAngle(up, bodyYaw).add(new THREE.Vector3(-0.65,2.45,-0.8));
  const elbow = group(shoulder, 'Elbow' + label);
  const hand = group(elbow, 'Hand' + label);
  const sleeve = clothShell(kit, 'TailoredSleeve' + label, parent, [cloth, kit.material('#60485d')], [
    [0,0.004,0.004], [0.019,0.095,0.091], [0.055,0.16,0.16], [0.11,0.194,0.197],
    [0.18,0.204,0.209], [0.27,0.190,0.195], [0.35,0.175,0.175],
    [0.41,0.164,0.170], [0.46,0.165,0.171], [0.52,0.171,0.175],
    [0.59,0.168,0.173], [0.66,0.166,0.168], [0.72,0.163,0.155],
    [0.765,0.172,0.163], [0.805,0.153,0.147], [0.84,0.159,0.150],
    [0.858,0.144,0.136], [0.873,0.129,0.125,1], [0.90,0.127,0.121,1],
    [0.96,0.118,0.113,1], [0.982,0.115,0.110,1], [1,0.096,0.095,1],
  ]);
  sleeve.mesh.name = 'Sleeve' + label;
  const mitten = kit.geometry('typing-mitten', () => {
    const geometry = new THREE.SphereGeometry(1, 48, 32);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
      // Two shallow furrows sculpt three rounded fingers into the palm.
      const front = THREE.MathUtils.smoothstep(z, 0.25, 0.85);
      const grooves = Math.exp(-(((x - 0.31) / 0.10) ** 2))
        + Math.exp(-(((x + 0.31) / 0.10) ** 2));
      vertices.setXYZ(i, x, y - 0.12 * grooves * front * Math.max(0, y + 0.4),
        z - 0.08 * grooves * front);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
  const palm = kit.mesh(hand, mitten, c.yellow, [0,0.008,0.025]);
  palm.scale.set(0.153,0.098,0.155);
  palm.rotation.z = -sign * 0.055;
  const indexX = -sign * 0.088;
  const index = group(hand, 'Index' + label, indexX, 0, 0.077);
  // The pad is horizontal at contact. The marker is its lower pole and hits the key surface exactly.
  kit.ball(index, [0.055,0.050,0.071], c.yellow, [0,0.008,0.039]);
  const contact = group(index, 'IndexContact' + label, 0,-0.042,0.039);
  const thumb = kit.ball(hand, [0.055,0.055,0.070],c.yellow,[-sign*0.115,0.013,0.035]);
  thumb.rotation.y = -sign * 0.43;
  const fist = kit.ball(hand, [0.135,0.12,0.125], c.yellow, [0,0.012,0.015]);
  fist.scale.setScalar(0.001);
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const anchor = new THREE.Vector3();
  const prior = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  const elbowPos = new THREE.Vector3();
  const indexOffset = new THREE.Vector3();
  const turn = new THREE.Quaternion().setFromAxisAngle(up, laptopYaw);
  const thinkingTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.10, 0.42, 0.21, 'YXZ'));
  const handRotation = new THREE.Quaternion();
  const parked = new THREE.Vector3();
  keySurface(keyTrio[side][1], 0, parked);

  const neck = new THREE.Vector3();
  const bendIn = new THREE.Vector3();
  const bendOut = new THREE.Vector3();
  const end = new THREE.Vector3();
  function sleevePath(t, result) {
    if (t < 0.35) return result.lerpVectors(neck, bendIn, t / 0.35);
    if (t > 0.64) return result.lerpVectors(bendOut, end, (t - 0.64) / 0.36);
    const s = (t - 0.35) / 0.29;
    return result.copy(bendIn).multiplyScalar((1 - s) ** 2)
      .addScaledVector(elbowPos, 2 * s * (1 - s))
      .addScaledVector(bendOut, s * s);
  }
  function update(stroke, thinking) {
    const w = side === 'right' ? thinking : 0;
    palm.scale.set(0.153 * (1 - w), 0.098 * (1 - w), 0.155 * (1 - w));
    index.scale.setScalar(Math.max(0.001, 1 - w));
    thumb.scale.set(0.055 * (1 - w), 0.055 * (1 - w), 0.070 * (1 - w));
    fist.scale.set(0.135 * w, 0.12 * w, 0.125 * w);
    // Matching the keyboard's coordinate frame keeps fingertip and cap together at full travel.
    keySurface(stroke.previousKey,0,prior);
    keySurface(stroke.key,stroke.depression,anchor);
    anchor.lerp(prior,1-stroke.travel).lerp(parked,thinking);
    anchor.y += stroke.lift + 0.026 * thinking;
    const keyFingerHeight = -0.048 - (1 - Math.min(1,stroke.lift / 0.065)) * 0.026;
    index.position.y = THREE.MathUtils.lerp(keyFingerHeight, -0.012, w);
    index.rotation.x = 0.54 * w;
    indexOffset.copy(index.position).add(contact.position).applyQuaternion(turn);
    wrist.copy(anchor).sub(indexOffset);
    wrist.lerp(point.set(-0.59,2.67,-0.20),w);
    elbowPos.set(shoulder.position.x + 0.11, 2.115 + stroke.lift * 0.18, -0.16 - sign * 0.16);
    if (w > 0) elbowPos.lerp(point.set(-0.17,config.tabletop+0.13,-0.14),w);
    direction.subVectors(elbowPos,shoulder.position);
    const upperLength = direction.length();
    shoulder.quaternion.setFromUnitVectors(down,direction.normalize());
    elbow.position.set(0,-upperLength,0);
    inverse.copy(shoulder.quaternion).invert();
    direction.subVectors(wrist,elbowPos);
    const forearmLength = direction.length();
    elbow.quaternion.setFromUnitVectors(down,direction.normalize().applyQuaternion(inverse));
    hand.position.set(0,-forearmLength,0);
    neck.lerpVectors(shoulder.position, elbowPos, -0.18);
    bendIn.lerpVectors(elbowPos, shoulder.position, 0.23);
    bendOut.lerpVectors(elbowPos, wrist, 0.23);
    end.copy(wrist).addScaledVector(direction.subVectors(elbowPos, wrist).normalize(), 0.059);
    sleeve.shape(sleevePath);
    handRotation.copy(turn).slerp(thinkingTurn,w);
    hand.quaternion.copy(shoulder.quaternion).multiply(elbow.quaternion).invert().multiply(handRotation);
  }
  return { shoulder, elbow, hand, contact, update };
}

function makeTrousers(kit, person, c) {
  const legs = group(person,'Trousers',-0.65,0,-0.8);
  legs.rotation.y = bodyYaw;
  kit.box(legs,[0.96,0.40,0.64],0.18,c.cream,[0,1.53,0]);
  const cotton = kit.material(c.cream);
  const hem = kit.material('#d7c9b8');
  for (const sign of [-1,1]) {
    const x = sign * 0.252;
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x,1.49,-0.19), new THREE.Vector3(x,1.49,0.14),
      new THREE.Vector3(x*1.02,1.39,0.43), new THREE.Vector3(x*1.06,1.21,0.58),
      new THREE.Vector3(x*1.09,0.90,0.69), new THREE.Vector3(x*1.12,0.61,0.80),
      new THREE.Vector3(x*1.16,0.36,0.91),
    ]);
    const leg = clothShell(kit, 'TrouserLeg' + sign, legs, [cotton, hem], [
      [0,0.185,0.17], [0.06,0.221,0.20], [0.16,0.239,0.214],
      [0.24,0.242,0.216], [0.32,0.234,0.214], [0.40,0.235,0.221],
      [0.48,0.236,0.222], [0.56,0.230,0.214], [0.66,0.222,0.206],
      [0.75,0.216,0.207], [0.83,0.223,0.211], [0.88,0.221,0.209],
      [0.925,0.208,0.195], [0.96,0.212,0.202], [0.985,0.206,0.198,1],
      [1,0.185,0.176,1],
    ], 0.77);
    leg.shape((t, result) => path.getPoint(t, result));
    const shoe = kit.box(legs,[0.49,0.36,0.69],0.133,c.yellow,[x*1.18,0.24,1.04]);
    shoe.name = sign < 0 ? 'ShoeLeft' : 'ShoeRight';
    shoe.rotation.y = sign * 0.075;
  }
}

export function createCharacter(parent, kit) {
  const c = config.colors;
  const person = group(parent,'Developer');
  const cloth = garmentMaterial(kit);
  const chest = group(person,'Chest',-0.65,2.19,-0.8);
  chest.rotation.y = bodyYaw;
  makeHoodie(kit,chest,cloth,c);
  const head = group(person,'HeadPivot',-0.65,2.59,-0.8);
  const eyes = makeHead(kit,head,c);
  const left = buildArm(kit,person,'left',cloth,c);
  const right = buildArm(kit,person,'right',cloth,c);
  makeTrousers(kit,person,c);
  return {
    head, eyes, left, right,
    update(time, pose, eyeOffset) {
      const w = pose.thinking;
      head.rotation.set(0.12 - w*0.18,bodyYaw,w*0.065,'YXZ');
      chest.scale.y = 1 + Math.sin(time*1.5)*0.006;
      const scale = blinkAt(time);
      eyes.forEach((eye,i) => { eye.position.x = (i ? 0.21 : -0.21) + eyeOffset; eye.scale.y = scale; });
      const strokes = { left: sampleStroke(time,w,'left'), right: sampleStroke(time,w,'right') };
      left.update(strokes.left,w);
      right.update(strokes.right,w);
      return strokes;
    },
  };
}
