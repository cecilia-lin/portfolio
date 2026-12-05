import * as THREE from '../vendor/three/three.module.min.js';

export function createCats(parent, kit) {
  const definitions = [
    { name: 'CatGray', color: '#98989b', position: [-1.90, 1.94, 0.67], scale: 0.88 },
    { name: 'CatTabby', color: '#a18463', position: [1.62, 1.94, 0.60], scale: 0.86 },
    { name: 'CatGolden', color: '#d99a4f', position: [1.22, 0.07, 0.85], scale: 1.18 },
  ];
  return definitions.map(({ name, color, position, scale }) => {
    const cat = new THREE.Group(); cat.name = name; cat.position.set(...position); cat.scale.setScalar(scale); parent.add(cat);
    const body = kit.ball(cat, [0.48, 0.28, 0.34], color, [-0.10, 0.27, 0]);
    kit.ball(cat, [0.30, 0.25, 0.24], color, [0.22, 0.29, 0.25]);
    kit.ball(cat, [0.21, 0.18, 0.09], '#f5ebdc', [0.23, 0.20, 0.435]);
    for (const x of [0.05, 0.36]) kit.ball(cat, [0.12, 0.095, 0.16], '#f6ecdf', [x, 0.095, 0.37]);
    const ears = [];
    for (const x of [0.03, 0.40]) {
      const ear = kit.mesh(cat, kit.geometry('cat-ear', () => new THREE.ConeGeometry(0.13, 0.23, 3)), color, [x, 0.53, 0.25]);
      ear.rotation.y = Math.PI; ear.rotation.z = x < 0.2 ? 0.20 : -0.20; ears.push(ear);
      kit.ball(cat, [0.055, 0.065, 0.018], '#dcafa1', [x, 0.53, 0.305]);
      const eyeX = x < 0.2 ? 0.11 : 0.33;
      kit.curve(cat, [[eyeX - 0.055, 0.31, 0.465], [eyeX, 0.335, 0.483], [eyeX + 0.055, 0.31, 0.465]], 0.012, '#483c37');
    }
    kit.ball(cat, [0.035, 0.022, 0.018], '#cb9385', [0.22, 0.235, 0.533]);
    const tail = kit.curve(cat, [[-0.40, 0.25, -0.16], [-0.58, 0.18, 0.08], [-0.36, 0.14, 0.37], [-0.05, 0.12, 0.35]], 0.09, color);
    if (name === 'CatTabby') {
      for (const x of [-0.35, -0.13, 0.08]) {
        kit.curve(cat, [[x, 0.37, -0.24], [x - 0.03, 0.53, -0.02], [x + 0.01, 0.43, 0.20]], 0.028, '#5d483b');
      }
      for (const x of [0.10, 0.23, 0.36]) kit.curve(cat, [[x, 0.47, 0.40], [x - 0.02, 0.40, 0.45]], 0.016, '#5d483b');
    }
    if (name === 'CatGolden') {
      for (let i = 0; i < 7; i++) kit.ball(cat, [0.16, 0.12, 0.14], color, [-0.44 + i * 0.09, 0.29 + Math.sin(i) * 0.03, -0.22]);
    }
    return { cat, body, ears, tail };
  });
}
