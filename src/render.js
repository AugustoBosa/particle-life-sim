import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { CORES, FUNDO, ACENTO, ATRAI, REPELE } from './cores';

const BG = new THREE.Color(FUNDO);
const PALETTE = CORES.map((h) => new THREE.Color(h));
const CAM_INICIAL = [1.7, 1.3, 2.6]; // visão 3/4: o volume lê como cubo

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

export function createRenderer(canvas, dims) {
  const is3d = dims === 3;
  // rastro: em vez de limpar, cada frame pinta um preto semitransparente por cima do anterior
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.autoClear = false;
  const fadeMaterial = new THREE.MeshBasicMaterial({ color: BG, transparent: true, depthTest: false, depthWrite: false });
  const fadeScene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMaterial));
  const fadeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(BG);
  const scene = new THREE.Scene();
  const camera = is3d ? new THREE.PerspectiveCamera(50, 1, 0.01, 20) : new THREE.OrthographicCamera();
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

  let controls = null;
  if (is3d) {
    camera.position.set(...CAM_INICIAL);
    controls = new OrbitControls(camera, canvas);
    controls.target.set(0.5, 0.5, 0.5);
    controls.enableDamping = true;
    controls.minDistance = 1.2;
    controls.maxDistance = 5;
    controls.autoRotate = true; // gira devagar até o usuário pegar o cubo
    controls.autoRotateSpeed = 0.8;
    controls.addEventListener('start', () => { controls.autoRotate = false; });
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
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), alvo = new THREE.Vector3(), CENTRO = new THREE.Vector3(0.5, 0.5, 0.5);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, a = w / h;
    renderer.setSize(w, h);
    if (is3d) {
      // desktop: centra o cubo na área livre, à esquerda do painel de vidro
      const painel = document.querySelector('.sim-painel');
      const r = painel?.getBoundingClientRect();
      const ocupado = r && r.left > w / 2 ? w - r.left : 0;
      camera.setViewOffset(w, h, ocupado / 2, 0, w, h);
      camera.aspect = a;
      // em tela vertical, mantém o campo horizontal de 50° para o cubo caber na largura
      camera.fov = a < 1 ? (2 * Math.atan(Math.tan((25 * Math.PI) / 180) / a) * 180) / Math.PI : 50;
    } else {
      // mostra o quadrado [0,1]² inteiro, centralizado, sem distorcer
      const sx = Math.max(a, 1) / 2, sy = Math.max(1 / a, 1) / 2;
      Object.assign(camera, { left: 0.5 - sx, right: 0.5 + sx, top: 0.5 + sy, bottom: 0.5 - sy, near: -1, far: 1 });
    }
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let coresDe = null; // array state.color já copiado para o buffer (reset cria um novo)
  return {
    draw(state, { trail = 0, glow = false } = {}) {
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
      const novasCores = coresDe !== state.color;
      for (let i = 0; i < state.count; i++) {
        for (let d = 0; d < dims; d++) p[i * 3 + d] = state.pos[i * dims + d];
        if (novasCores) PALETTE[state.color[i]].toArray(c, i * 3);
      }
      if (novasCores) { geo.attributes.color.needsUpdate = true; coresDe = state.color; }
      geo.attributes.position.needsUpdate = true;
      controls?.update();
      material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
      fadeMaterial.opacity = 1 - trail; // trail 0 = limpa tudo
      renderer.render(fadeScene, fadeCamera);
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
    // ponto do mundo sob o cursor. 2D: desprojeta e dá a volta no toro. 3D: ponto do raio da câmera mais perto
    // do centro do cubo, preso dentro do cubo.
    paraMundo(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      const u = (clientX - r.left) / r.width, v = (clientY - r.top) / r.height;
      if (!is3d) {
        const x = camera.left + u * (camera.right - camera.left), y = camera.top - v * (camera.top - camera.bottom);
        return { x: x - Math.floor(x), y: y - Math.floor(y), z: 0, vx: x, vy: y };
      }
      ndc.set(u * 2 - 1, 1 - v * 2);
      raycaster.setFromCamera(ndc, camera);
      raycaster.ray.closestPointToPoint(CENTRO, alvo).clampScalar(0, 1);
      return { x: alvo.x, y: alvo.y, z: alvo.z, vx: alvo.x, vy: alvo.y };
    },
    // durante o gesto de puxar/empurrar a câmera não gira
    interagir(ponteiro) {
      if (controls) controls.enabled = !ponteiro;
      indicador.visible = !!ponteiro;
      if (!ponteiro) return;
      indicador.position.set(ponteiro.vx, ponteiro.vy, ponteiro.z);
      indicador.scale.setScalar(ponteiro.raio);
      indicador.material.color.set(ponteiro.sinal > 0 ? ATRAI : REPELE);
      if (controls) controls.autoRotate = false;
    },
    resetCamera() {
      if (!controls) return;
      camera.position.set(...CAM_INICIAL);
      controls.target.set(0.5, 0.5, 0.5);
      controls.autoRotate = true;
    },
    // a tela do simulador desmonta ao trocar de página
    dispose() {
      window.removeEventListener('resize', resize);
      controls?.dispose();
      tiles[0].geometry.dispose();
      renderer.dispose();
    },
  };
}
