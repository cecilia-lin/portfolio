import * as THREE from '../vendor/three/three.module.min.js';

/** A closed skin around a curved anatomical axis. Warping the sphere keeps its
 * UVs intact as the shoulder, waist and hindquarters turn in different directions. */
function loft(kit, name, spine, crossSection) {
  return kit.geometry(name, () => {
    const axis = new THREE.CatmullRomCurve3(spine.map(p => new THREE.Vector3(...p)));
    const geometry = new THREE.SphereGeometry(1, 36, 22);
    const vertices = geometry.attributes.position;
    const center = new THREE.Vector3(), tangent = new THREE.Vector3();
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
      const t = (x + 1) / 2;
      axis.getPoint(t, center);
      axis.getTangent(t, tangent);
      const length = Math.hypot(tangent.x, tangent.z);
      const [height, width] = crossSection(t, y, z);
      vertices.setXYZ(i, center.x - tangent.z / length * z * width,
        center.y + y * height, center.z + tangent.x / length * z * width);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
}

export function curledBody(kit) {
  return loft(kit, 'curled-cat-torso', [
    [-0.265,0.183,0.125],[-0.245,0.219,-0.050],[-0.089,0.249,-0.172],
    [0.107,0.268,-0.199],[0.332,0.288,-0.142],[0.522,0.264,-0.012],[0.602,0.210,0.119],
  ], (t, y, z) => {
    const haunch = Math.exp(-((t - 0.75) ** 2) / 0.023);
    const shoulder = Math.exp(-((t - 0.21) ** 2) / 0.016);
    const hock = Math.max(0,z) * Math.exp(-((t - 0.72) ** 2) / 0.025 - ((y + 0.41) ** 2) / 0.15);
    // The folded hock widens the low flank behind the tail without a joint seam.
    return [y < 0 ? 0.26 : 0.23 + 0.105 * haunch + 0.055 * shoulder,
      0.243 + 0.143 * haunch + 0.058 * shoulder + 0.085 * hock];
  });
}

export function loafBody(kit, upright) {
  const spine = upright ? [
    [-0.564,0.170,-0.058],[-0.433,0.237,-0.105],[-0.249,0.248,-0.110],
    [-0.074,0.251,-0.087],[0.061,0.277,0.007],[0.113,0.256,0.118],[0.105,0.156,0.258],
  ] : [
    [-0.560,0.173,-0.053],[-0.446,0.213,-0.127],[-0.243,0.227,-0.158],
    [-0.052,0.208,-0.119],[0.096,0.188,-0.041],[0.204,0.177,0.060],[0.203,0.161,0.182],
  ];
  return loft(kit, 'cat-loaf-' + upright, spine, (t,y) => {
    const thigh = Math.exp(-((t - 0.22) ** 2) / 0.043);
    const shoulder = Math.exp(-((t - 0.73) ** 2) / 0.042);
    return [y < 0 ? (upright ? 0.246 : 0.210) : 0.211 + 0.077 * thigh + (upright ? 0.108 : 0.057) * shoulder,
      0.235 + 0.108 * thigh + 0.050 * shoulder];
  });
}

/** A foreleg all the way from the elbow to the toes, with a flattened sole,
 * narrowing wrist and a soft cleft that joins the three central toe lobes. */
export function foreleg(kit) {
  return kit.geometry('resting-cat-foreleg', () => {
    const geometry = new THREE.SphereGeometry(1, 30, 18);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const sock = Math.exp(-((z - 0.63) ** 2) / 0.106);
      const crease = Math.exp(-((Math.abs(x) - (0.30 + 0.07*z)) ** 2) / 0.009) * Math.max(0, z) ** 1.65;
      const elbow = Math.max(0, -z);
      const knuckle = Math.exp(-((z - 0.55) ** 2) / 0.09);
      p.setXYZ(i, x * (0.74 + 0.27 * sock) - 0.14 * elbow,
        Math.max(-0.63, y) * (0.65 + 0.12 * sock) + 1.1 * elbow
          + Math.max(0,y) * (0.1*knuckle - 0.47*crease),
        z - 0.065 * crease);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
}
