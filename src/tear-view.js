// WebGL view of the sheet while it is being torn.
//
// At rest the calendar is plain 2D canvases (crisp text, zero GPU work). Only while you
// interact with the sheet does this full-window transparent WebGL overlay draw the
// simulated sheet, so the paper can curl towards you and fall past the edge of the pad
// without being clipped. The renderer is created when the pointer first hovers the sheet
// (so it is ready before the click) and released a short while after the last tear,
// which hands its GPU memory back to the system.
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Mesh,
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
} from 'three';

const LIGHT = 'vec3(-0.35, 0.5, 0.8)';

const sheetVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Lambert-style shading normalised so that a flat sheet facing the viewer renders exactly
// like the 2D canvas (shade == 1): swapping between the two is seamless. The back of the
// sheet is plain paper with the front's ink faintly showing through, mirrored.
const sheetFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a < 0.5) discard;
    vec3 L = normalize(${LIGHT});
    vec3 n = normalize(vNormal);
    vec3 col = c.rgb;
    if (!gl_FrontFacing) {
      n = -n;
      float ink = 1.0 - dot(c.rgb, vec3(0.299, 0.587, 0.114));
      col = vec3(0.945, 0.918, 0.85) * (1.0 - 0.12 * ink);
    }
    float shade = clamp(1.0 + 0.75 * (dot(n, L) - L.z), 0.6, 1.12);
    gl_FragColor = vec4(col * shade, 1.0);
  }`;

// The lifted sheet's shadow on the pad: the same mesh flattened onto z = 0, offset away
// from the light in proportion to height, and darker the higher the paper is.
const shadowVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vUv = uv;
    vec3 p = position;
    float h = max(p.z, 0.0);
    p.x += h * 0.32;
    p.y -= h * 0.48;
    p.z = 0.0;
    vAlpha = clamp(h / 45.0, 0.0, 1.0) * 0.2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const shadowFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    if (texture2D(map, vUv).a < 0.5) discard;
    gl_FragColor = vec4(0.16, 0.11, 0.05, vAlpha);
  }`;

export function createTearView({ onContextLost } = {}) {
  let renderer = null;
  let scene;
  let camera;
  let geometry = null;
  let texture = null;
  let sheetMat;
  let shadowMat;
  let sourceCanvas = null;
  let releaseTimer = null;
  let size = [0, 0];
  let releasing = false;

  const view = { visible: false };

  view.ensure = () => {
    clearTimeout(releaseTimer);
    if (renderer) return true;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (e) {
      console.warn('WebGL unavailable; tearing without animation.', e);
      renderer = null;
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    const el = renderer.domElement;
    el.id = 'tearLayer';
    el.style.display = 'none'; // three.js sets display:block; stay hidden until a tear starts
    el.setAttribute('aria-hidden', 'true');
    el.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      if (releasing || !renderer) return; // our own forceContextLoss() during release
      view.release();
      onContextLost?.();
    });
    document.body.append(el);
    scene = new Scene();
    camera = new PerspectiveCamera(30, 1, 1, 10000);
    sheetMat = new ShaderMaterial({
      uniforms: { map: { value: null } },
      vertexShader: sheetVertex,
      fragmentShader: sheetFragment,
      side: 2, // DoubleSide
    });
    shadowMat = new ShaderMaterial({
      uniforms: { map: { value: null } },
      vertexShader: shadowVertex,
      fragmentShader: shadowFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: 2,
    });
    return true;
  };

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === size[0] && h === size[1]) return;
    size = [w, h];
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    // A perspective camera whose z = 0 plane maps 1:1 onto CSS pixels (y up, so y = -top).
    camera.aspect = w / h;
    camera.position.set(w / 2, -h / 2, h / 2 / Math.tan((15 * Math.PI) / 180));
    camera.lookAt(w / 2, -h / 2, 0);
    camera.updateProjectionMatrix();
  }

  // Use `canvas` (a rendered sheet) on a mesh with the simulation's grid resolution.
  view.setSheet = (canvas, cols, rows) => {
    if (!renderer) return;
    if (!geometry || geometry.parameters.widthSegments !== cols) {
      if (geometry) {
        scene.clear();
        geometry.dispose();
      }
      geometry = new PlaneGeometry(1, 1, cols, rows);
      const shadow = new Mesh(geometry, shadowMat);
      const sheet = new Mesh(geometry, sheetMat);
      shadow.renderOrder = 0;
      sheet.renderOrder = 1;
      shadow.frustumCulled = sheet.frustumCulled = false;
      scene.add(shadow, sheet);
    }
    if (canvas !== sourceCanvas) {
      texture?.dispose();
      texture = new CanvasTexture(canvas);
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      sheetMat.uniforms.map.value = shadowMat.uniforms.map.value = texture;
      sourceCanvas = canvas;
    }
  };

  view.show = () => {
    if (!renderer) return;
    renderer.domElement.style.display = 'block';
    view.visible = true;
  };

  view.hide = () => {
    if (!renderer) return;
    renderer.clear();
    renderer.domElement.style.display = 'none';
    view.visible = false;
  };

  // Copy simulated positions (sheet px, y down) into the mesh at the paper's screen rect.
  view.draw = (sim, rect) => {
    if (!renderer || !geometry) return;
    resize();
    const arr = geometry.attributes.position.array;
    const p = sim.pos;
    for (let i = 0; i < sim.count; i++) {
      const o = i * 3;
      arr[o] = rect.left + p[o];
      arr[o + 1] = -(rect.top + p[o + 1]);
      arr[o + 2] = p[o + 2];
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    renderer.render(scene, camera);
  };

  // Free the GPU context after `ms` of not tearing.
  view.scheduleRelease = (ms = 20000) => {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(view.release, ms);
  };

  view.release = () => {
    clearTimeout(releaseTimer);
    if (!renderer) return;
    releasing = true;
    texture?.dispose();
    geometry?.dispose();
    sheetMat?.dispose();
    shadowMat?.dispose();
    renderer.dispose();
    renderer.forceContextLoss?.();
    renderer.domElement.remove();
    renderer = geometry = texture = sourceCanvas = null;
    size = [0, 0];
    view.visible = false;
    releasing = false;
  };

  view.ready = () => !!renderer;
  return view;
}
