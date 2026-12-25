import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { menosMovimento } from './acesso';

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
    controls.autoRotate = !menosMovimento(); // gira devagar até o usuário pegar o cubo
    controls.autoRotateSpeed = 0.8;
    controls.keyRotateSpeed = 8; // Shift+setas: ~4° por toque
    controls.listenToKeyEvents(canvas);
    controls.addEventListener('start', () => { controls.autoRotate = false; });
  }
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), alvo = new THREE.Vector3();

  return {
    camera,
    resize(w, h) {
      const a = w / h;
      if (is3d) {
        // desktop: centra o cubo na área livre, à esquerda do painel de vidro
        const x = document.querySelector('.sim-painel:not(.recolhido)')?.offsetLeft ?? 0; // offsetLeft: ignora a animação
        const ocupado = x > w / 2 ? w - x : 0;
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
      if (controls && menosMovimento()) controls.autoRotate = false;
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
    // ponto do mundo → pixels CSS da janela (null se está atrás da câmera)
    paraTela(p) {
      alvo.set(p[0], p[1], p[2]).project(camera);
      if (alvo.z > 1) return null;
      return [((alvo.x + 1) / 2) * canvas.clientWidth, ((1 - alvo.y) / 2) * canvas.clientHeight];
    },
    // direções "direita" e "para cima" da tela no mundo: projetam qualquer vetor em 2D
    eixos() {
      const e = camera.matrixWorld.elements;
      return [[e[0], e[1], e[2]], [e[4], e[5], e[6]]];
    },
    // pixels por unidade do mundo na profundidade de p
    escala(p) {
      if (!is3d) return canvas.clientWidth / (camera.right - camera.left);
      const z = -alvo.set(p[0], p[1], p[2]).applyMatrix4(camera.matrixWorldInverse).z;
      return (canvas.clientHeight * camera.projectionMatrix.elements[5]) / 2 / Math.max(z, 0.01);
    },
    // índice da partícula sob o cursor. 2D: a mais próxima (com wrap). 3D: a mais próxima da linha do cursor;
    // entre as que estão praticamente sobre a linha, a da frente.
    escolher(clientX, clientY, pos, passo) {
      const w = this.paraMundo(clientX, clientY);
      let melhor = -1, menor = Infinity;
      for (let i = 0; i * passo < pos.length; i++) {
        const x = pos[i * passo], y = pos[i * passo + 1];
        let nota;
        if (is3d) {
          alvo.set(x, y, pos[i * passo + 2]);
          const d2 = raycaster.ray.distanceSqToPoint(alvo);
          nota = d2 < 0.0001 ? alvo.distanceTo(camera.position) - 100 : d2;
        } else {
          const dx = x - w.x, dy = y - w.y;
          nota = (dx - Math.round(dx)) ** 2 + (dy - Math.round(dy)) ** 2;
        }
        if (nota < menor) { menor = nota; melhor = i; }
      }
      return melhor;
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
      controls.autoRotate = !menosMovimento();
    },
    // teclado: f < 1 aproxima, f > 1 afasta (o controle limita a distância)
    aproximar(f) {
      controls?.object.position.sub(controls.target).multiplyScalar(f).add(controls.target);
    },
    dispose: () => controls?.dispose(),
  };
}
