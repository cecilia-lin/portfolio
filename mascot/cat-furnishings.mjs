import * as THREE from '../vendor/three/three.module.min.js';

// Comb fine, opaque fibers out of the golden cat's sideburns. Both cheeks share
// a draw call and sample the coat immediately below them, including its markings.
export function addGoldenCheekFur(kit, face) {
  const geometry = kit.geometry('golden-cheek-fibers', () => {
    const source = face.geometry;
    const { widthSegments, heightSegments } = source.parameters;
    const points = [], normals = [], uvs = [], indices = [];
    const root = new THREE.Vector3(), normal = new THREE.Vector3();
    const tangent = new THREE.Vector3(), width = new THREE.Vector3();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    let seed = 7165;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    // Interpolate the deformed skull, which is broader at the cheeks than the
    // sphere used to start the sculpt. The fibers stay embedded at their roots.
    function sample(attribute, x, y, output) {
      const col = Math.floor(x), row = Math.floor(y);
      const i = row * (widthSegments + 1) + col, j = i + widthSegments + 1;
      output.fromBufferAttribute(attribute, i).lerp(a.fromBufferAttribute(attribute, i + 1), x - col);
      b.fromBufferAttribute(attribute, j).lerp(c.fromBufferAttribute(attribute, j + 1), x - col);
      return output.lerp(b, y - row);
    }
    for (const side of [-1, 1]) {
      for (let layer = 0; layer < 6; layer++) {
        for (let tuft = 0; tuft < 11; tuft++) {
          const sweep = (tuft + 0.78 * random()) / 11;
          // Keep the parting behind the plane of the cheeks. Only the lowest
          // layer turns slightly under the jaw, leaving the broad face clear.
          const longitude = -0.17 + 0.177 * sweep + 0.030 * (layer / 5) ** 2;
          const u = THREE.MathUtils.euclideanModulo(side < 0 ? longitude : 0.5 - longitude, 1);
          const v = 0.50 - (layer + random() * 0.76) * 0.050;
          const x = u * widthSegments, y = (1 - v) * heightSegments;
          sample(source.attributes.position, x, y, root);
          sample(source.attributes.normal, x, y, normal).normalize();
          tangent.set(side * (0.28 + 0.22 * sweep), -0.86, -0.47 + 0.13 * random());
          tangent.addScaledVector(normal, -tangent.dot(normal)).normalize();
          width.crossVectors(tangent, normal).normalize();
          const length = (0.089 + 0.092 * random()) * (0.89 + 0.25 * Math.sin(Math.PI * v));
          const breadth = 0.0048 + 0.0065 * random();
          const lift = 0.026 + 0.024 * random();
          const first = points.length / 3;
          function vertex(t, across) {
            const along = length * t;
            const above = -0.017 + lift * t * t;
            a.copy(root).addScaledVector(tangent, along).addScaledVector(normal, above)
              .addScaledVector(width, across * breadth);
            points.push(a.x, a.y, a.z);
            normals.push(normal.x, normal.y, normal.z);
            uvs.push(u - side * across * 0.0014, v - 0.016 * t);
          }
          vertex(0, -1); vertex(0, 1);
          vertex(0.55, -0.62); vertex(0.55, 0.62);
          vertex(1, 0);
          indices.push(first, first+1, first+2, first+1, first+3, first+2, first+2, first+3, first+4);
        }
      }
    }
    const fibers = new THREE.BufferGeometry();
    fibers.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    fibers.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    fibers.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    fibers.setIndex(indices);
    return fibers;
  });
  const fur = kit.mesh(face, geometry, face.material);
  fur.name = 'CatGoldenCheekFur';
  fur.castShadow = false;
}
