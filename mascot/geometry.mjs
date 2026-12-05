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
      const result = new THREE.BoxGeometry(...size, 8, 8, 8);
      const vertices = result.attributes.position;
      const normals = result.attributes.normal;
      const point = new THREE.Vector3();
      const core = new THREE.Vector3();
      const normal = new THREE.Vector3();
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i);
        core.set(...size.map((length, axis) => THREE.MathUtils.clamp(point.getComponent(axis), -length / 2 + radius, length / 2 - radius)));
        normal.copy(point).sub(core).normalize();
        point.copy(core).addScaledVector(normal, radius);
        vertices.setXYZ(i, point.x, point.y, point.z);
        normals.setXYZ(i, normal.x, normal.y, normal.z);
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
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = kind === 'wood' ? '#e1bb96' : '#e8dbc7'; context.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 600; i++) {
      const seed = Math.sin(i * 91.17) * 43758.5;
      const x = (seed - Math.floor(seed)) * 128;
      const y = ((i * 73) % 127);
      context.fillStyle = i % 2 ? '#a58d7120' : '#fff9e925';
      context.fillRect(x, y, kind === 'wood' ? 30 : 1.5, 0.8);
    }
    const result = new THREE.CanvasTexture(canvas); result.colorSpace = THREE.SRGBColorSpace;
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
