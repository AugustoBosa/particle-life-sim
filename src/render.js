import * as THREE from 'three';

import { CORES, CORES_LARGA, DALTONICAS, paleta, FUNDO, ACENTO, ATRAI, REPELE } from './cores';
import { createCamera } from './camera.js';

const BG = new THREE.Color(FUNDO);
const PALETAS = new Map([CORES, CORES_LARGA, ...DALTONICAS].map((p) => [p, p.map((h) => new THREE.Color(h))]));

// sprite redondo com borda suave para os pontos 3D
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.7, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Renderer WebGL do caminho de CPU: lê state.pos (física em physics.js) e desenha com Three.js.
export function createRenderer(canvas, dims) {
  const is3d = dims === 3;
  // rastro: em vez de limpar, cada frame pinta um preto semitransparente por cima do anterior
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.autoClear = false;
  const fadeMaterial = new THREE.MeshBasicMaterial({ color: BG, transparent: true, depthTest: false, depthWrite: false });
  const fadeScene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMaterial));
  const fadeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  renderer.setClearColor(BG);
  const scene = new THREE.Scene();
  const cam = createCamera(canvas, dims);
  const { camera } = cam;
  const material = is3d
    ? new THREE.PointsMaterial({ size: 0.02, vertexColors: true, map: dotTexture(), transparent: true, depthWrite: false })
    : new THREE.PointsMaterial({ size: 3, vertexColors: true, sizeAttenuation: false });

  // 2D: o mundo é um toro, 3×3 cópias do mesmo geometry preenchem telas não quadradas sem distorcer.
  // 3D: uma cópia só, dentro do cubo.
  const offsets = is3d ? [[0, 0]] : [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y]));
  const tiles = offsets.map(([x, y]) => {
    const t = new THREE.Points(new THREE.BufferGeometry(), material);
    t.position.set(x, y, 0);
    t.frustumCulled = false; // as posições mudam todo frame; bounding sphere ficaria velha
    scene.add(t);
    return t;
  });

  if (is3d) {
    scene.fog = new THREE.Fog(BG, 1.8, 4.2); // partículas distantes somem no fundo
    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: ACENTO, transparent: true, opacity: 0.4 }),
    );
    box.position.set(0.5, 0.5, 0.5);
    scene.add(box);
  }

  // indicador do ponteiro: círculo (2D) ou esfera de arame (3D), verde atrai, rosa repele
  const indicador = is3d
    ? new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1, 1)), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35, fog: false }))
    : new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 48 }, (_, k) => new THREE.Vector3(Math.cos((k / 48) * Math.PI * 2), Math.sin((k / 48) * Math.PI * 2), 0))),
      new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6 }),
    );
  indicador.visible = false;
  scene.add(indicador);

  function resize() {
    renderer.setPixelRatio(window.devicePixelRatio); // muda com o zoom da página
    renderer.setSize(window.innerWidth, window.innerHeight);
    cam.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  let coresDe = null, paletaDe = null; // state.color e paleta já copiados para o buffer (reset cria um state.color novo)
  return {
    draw(state, { colors, trail = 0, glow = false, dt = 0, fracao = 1 }) {
      const atraso = dt * (1 - fracao); // câmera lenta: posição entre dois passos
      let geo = tiles[0].geometry;
      if (geo.attributes.position?.count !== state.count) {
        coresDe = null;
        geo.dispose();
        geo = new THREE.BufferGeometry();
        for (const t of tiles) t.geometry = geo;
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(state.count * 3), 3));
        geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(state.count * 3), 3));
      }
      const p = geo.attributes.position.array, c = geo.attributes.color.array, { dims } = state;
      const PALETTE = PALETAS.get(paleta(colors)), novasCores = coresDe !== state.color || paletaDe !== PALETTE;
      for (let i = 0; i < state.count; i++) {
        for (let d = 0; d < dims; d++) p[i * 3 + d] = state.pos[i * dims + d] - state.vel[i * dims + d] * atraso;
        if (novasCores) PALETTE[state.color[i]].toArray(c, i * 3);
      }
      if (novasCores) { geo.attributes.color.needsUpdate = true; coresDe = state.color; paletaDe = PALETTE; }
      geo.attributes.position.needsUpdate = true;
      cam.update();
      material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
      fadeMaterial.opacity = 1 - trail; // trail 0 = limpa tudo
      renderer.render(fadeScene, fadeCamera);
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
    cam,
    paraMundo: cam.paraMundo,
    interagir(ponteiro) {
      cam.travar(!!ponteiro);
      indicador.visible = !!ponteiro;
      if (!ponteiro) return;
      indicador.position.set(ponteiro.vx, ponteiro.vy, ponteiro.z);
      indicador.scale.setScalar(ponteiro.raio);
      indicador.material.color.set(ponteiro.sinal > 0 ? ATRAI : REPELE);
    },
    resetCamera: cam.reset,
    // a tela do simulador desmonta ao trocar de página
    dispose() {
      window.removeEventListener('resize', resize);
      cam.dispose();
      tiles[0].geometry.dispose();
      renderer.dispose();
    },
  };
}
