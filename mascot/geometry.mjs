import * as THREE from '../vendor/three/three.module.min.js';

/** Shared geometry/materials keep a procedural scene small and make disposal explicit. */
export function createKit({ textures = true } = {}) {
  const geometries = new Map();
  const materials = new Map();
  const ownedTextures = [];
  const geometry = (key, create) => {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key);
  };
  function material(color, options = {}) {
    const key = color + JSON.stringify(options);
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.88, ...options }));
    return materials.get(key);
  }
  function mesh(parent, shape, paint, position = [0, 0, 0]) {
    const object = new THREE.Mesh(shape, typeof paint === 'string' ? material(paint) : paint);
    object.position.set(...position);
    object.castShadow = true; object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function box(parent, size, radius, color, position) {
    const key = `box:${size}:${radius}`;
    const shape = geometry(key, () => {
      // Sample each bevel evenly. A regular grid on a thin desk or laptop lid
      // otherwise spends almost all of its vertices on the flat face.
      const segments = 7;
      const result = new THREE.BoxGeometry(2, 2, 2, segments, segments, segments);
      const vertices = result.attributes.position;
      const normals = result.attributes.normal;
      const uv = result.attributes.uv;
      const point = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const flatSpan = size.map(length => Math.max(0, length / 2 - radius));
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i);
        for (let axis = 0; axis < 3; axis++) {
          const coordinate = point.getComponent(axis);
          normal.setComponent(axis, Math.sign(coordinate) * Math.max(0, Math.abs(coordinate) - 1 / segments));
        }
        normal.normalize();
        vertices.setXYZ(i,
          Math.sign(point.x) * flatSpan[0] + radius * normal.x,
          Math.sign(point.y) * flatSpan[1] + radius * normal.y,
          Math.sign(point.z) * flatSpan[2] + radius * normal.z);
        normals.setXYZ(i, normal.x, normal.y, normal.z);
        const face = Math.floor(i / (segments + 1) ** 2);
        const x = vertices.getX(i) / size[0];
        const y = vertices.getY(i) / size[1];
        const z = vertices.getZ(i) / size[2];
        // Planar UVs keep grain continuous across the wide part of each face.
        if (face < 2) uv.setXY(i, 0.5 + (face === 0 ? -z : z), 0.5 + y);
        else if (face < 4) uv.setXY(i, 0.5 + x, 0.5 + (face === 2 ? -z : z));
        else uv.setXY(i, 0.5 + (face === 4 ? x : -x), 0.5 + y);
      }
      return result;
    });
    return mesh(parent, shape, color, position);
  }
  function ball(parent, scale, color, position) {
    const result = mesh(parent, geometry('sphere', () => new THREE.SphereGeometry(1, 20, 14)), color, position);
    result.scale.set(...scale);
    return result;
  }
  function cylinder(parent, radiusTop, radiusBottom, height, color, position) {
    return mesh(parent, geometry(`cylinder:${radiusTop}:${radiusBottom}:${height}`, () => new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 24)), color, position);
  }
  function curve(parent, points, radius, color) {
    const shape = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 20, radius, 7, false);
    geometries.set(Symbol('curve'), shape);
    return mesh(parent, shape, color);
  }
  function texture(kind) {
    if (!textures || typeof document === 'undefined') return null;
    const wood = kind === 'wood';
    const canvas = document.createElement('canvas');
    canvas.width = wood ? 512 : 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const pixels = context.createImageData(canvas.width, canvas.height);
    let seed = 91;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const speck = seed / 4294967296 - 0.5;
        const phase = x * Math.PI * 2 / canvas.width;
        const grain = y + 2.6 * Math.sin(phase + 0.028 * y) + 1.1 * Math.sin(phase * 2 - y * 0.047);
        const weave = (x % 4 < 2) === (y % 4 < 2) ? 3 : -3;
        const shade = wood
          ? Math.sin(grain * 0.36) * 2.8 + Math.sin(grain * 1.25) * 1.4 + speck * 4
          : weave + speck * 23;
        const index = (y * canvas.width + x) * 4;
        pixels.data[index] = (wood ? 217 : 237) + shade;
        pixels.data[index + 1] = (wood ? 169 : 224) + shade;
        pixels.data[index + 2] = (wood ? 122 : 203) + shade;
        pixels.data[index + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    ownedTextures.push(result);
    return result;
  }
  return {
    mesh, material, geometry, box, ball, cylinder, curve, texture,
    dispose() {
      for (const resource of geometries.values()) resource.dispose();
      for (const resource of materials.values()) resource.dispose();
      ownedTextures.forEach(resource => resource.dispose());
    },
  };
}
