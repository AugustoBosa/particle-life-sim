import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const CAM_INICIAL = [1.7, 1.3, 2.6]; // visão 3/4: o volume lê como cubo
const CENTRO = new THREE.Vector3(0.5, 0.5, 0.5);

// Câmera do simulador, comum aos renderers WebGL (CPU) e WebGPU.
// 2D: ortográfica mostrando o quadrado [0,1]² inteiro. 3D: perspectiva + OrbitControls em volta do cubo.
export function createCamera(canvas, dims) {
  const is3d = dims === 3;
  const camera = is3d ? new THREE.PerspectiveCamera(50, 1, 0.01, 20) : new THREE.OrthographicCamera();
  let controls = null;
  if (is3d) {
    camera.position.set(...CAM_INICIAL);
    controls = new OrbitControls(camera, canvas);
    controls.target.copy(CENTRO);
    controls.enableDamping = true;
    controls.minDistance = 1.2;
    controls.maxDistance = 5;
    controls.autoRotate = true; // gira devagar até o usuário pegar o cubo
    controls.autoRotateSpeed = 0.8;
    controls.addEventListener('start', () => { controls.autoRotate = false; });
  }
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), alvo = new THREE.Vector3();

  return {
    camera,
    resize(w, h) {
      const a = w / h;
      if (is3d) {
        // desktop: centra o cubo na área livre, à esquerda do painel de vidro
        const r = document.querySelector('.sim-painel')?.getBoundingClientRect();
        const ocupado = r && r.left > w / 2 ? w - r.left : 0;
        camera.setViewOffset(w, h, ocupado / 2, 0, w, h);
        camera.aspect = a;
        // em tela vertical, mantém o campo horizontal de 50° para o cubo caber na largura
        camera.fov = a < 1 ? (2 * Math.atan(Math.tan((25 * Math.PI) / 180) / a) * 180) / Math.PI : 50;
      } else {
        const sx = Math.max(a, 1) / 2, sy = Math.max(1 / a, 1) / 2;
        Object.assign(camera, { left: 0.5 - sx, right: 0.5 + sx, top: 0.5 + sy, bottom: 0.5 - sy, near: -1, far: 1 });
      }
      camera.updateProjectionMatrix();
    },
    update() {
      controls?.update();
      camera.updateMatrixWorld();
    },
    // 2D: cópias do toro (deslocamentos) que aparecem na tela; 3D: só a original
    tiles() {
      if (is3d) return [[0, 0]];
      const out = [];
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++)
        if (x + 1 > camera.left && x < camera.right && y + 1 > camera.bottom && y < camera.top) out.push([x, y]);
      return out;
    },
    // ponto do mundo sob o cursor. 2D: desprojeta e dá a volta no toro. 3D: ponto do raio da câmera mais perto
    // do centro do cubo, preso dentro do cubo. vx/vy: onde desenhar o indicador (sem dar a volta).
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
    travar(sim) {
      if (!controls) return;
      controls.enabled = !sim;
      if (sim) controls.autoRotate = false;
    },
    reset() {
      if (!controls) return;
      camera.position.set(...CAM_INICIAL);
      controls.target.copy(CENTRO);
      controls.autoRotate = true;
    },
    dispose: () => controls?.dispose(),
  };
}
