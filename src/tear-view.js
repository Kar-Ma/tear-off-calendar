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
import { scaleOf } from './tear.js';

const LIGHT = 'vec3(-0.35, 0.5, 0.8)';

const sheetVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec2 vScreen;
  void main() {
    vUv = uv;
    vNormal = normal;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vScreen = clip.xy / clip.w; // -1..1 across the window
    gl_Position = clip;
  }`;

// Lambert-style shading normalised so that a flat sheet facing the viewer renders exactly
// like the 2D canvas (shade == 1): swapping between the two is seamless. The range is kept
// narrow: calendar paper is matte, and strong light/dark bands read as fabric sheen. The
// back of the sheet is plain, opaque paper (printed ink showing through read as
// translucent in the first hand test). Near the window's edges the sheet fades out, so a
// sheet thrown off the window leaves softly instead of being cut off by the edge.
const sheetFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 viewport; // CSS px
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec2 vScreen;
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a < 0.5) discard;
    vec3 L = normalize(${LIGHT});
    vec3 n = normalize(vNormal);
    vec3 col = c.rgb;
    if (!gl_FrontFacing) {
      n = -n;
      col = vec3(0.945, 0.878, 0.79);
    }
    float shade = clamp(1.0 + 0.5 * (dot(n, L) - L.z), 0.78, 1.06);
    vec2 edge = (1.0 - abs(vScreen)) * 0.5 * viewport; // px to the nearest edge, per axis
    float fade = smoothstep(0.0, 22.0, min(edge.x, edge.y));
    if (fade <= 0.0) discard;
    gl_FragColor = vec4(col * shade, fade);
  }`;

// The lifted sheet's shadow on the pad: the same mesh flattened onto z = 0, offset away
// from the light in proportion to height and fainter the higher the paper is (a soft,
// spread shadow). It is clipped to the pad, since the page around it is much further
// back, and fades out once the sheet is torn off (strength).
const shadowVertex = /* glsl */ `
  uniform float strength;
  varying vec2 vUv;
  varying float vAlpha;
  varying vec2 vFlat;
  void main() {
    vUv = uv;
    vec3 p = position;
    float h = max(p.z, 0.0);
    p.x += h * 0.25;
    p.y -= h * 0.4;
    p.z = 0.0;
    vFlat = p.xy;
    vAlpha = smoothstep(0.0, 40.0, h) * (1.0 - smoothstep(60.0, 220.0, h)) * 0.14 * strength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const shadowFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 pad; // left, top, right, bottom in CSS px (y down)
  varying vec2 vUv;
  varying float vAlpha;
  varying vec2 vFlat;
  void main() {
    vec2 q = vec2(vFlat.x, -vFlat.y);
    if (q.x < pad.x || q.x > pad.z || q.y < pad.y || q.y > pad.w) discard;
    if (vAlpha <= 0.0 || texture2D(map, vUv).a < 0.5) discard;
    gl_FragColor = vec4(0.16, 0.11, 0.05, vAlpha);
  }`;

// `stage` (optional) puts the layer in another window that contains this one: the website
// embeds the calendar in a frame, and a sheet drawn in the frame would be cut off at the
// frame's edge, so there the layer is the whole web page (owner, 2 Jan 2027).
// `stage.win` is that window and `stage.offset()` is where this window sits in it.
export function createTearView({ onContextLost, stage = null } = {}) {
  const win = stage?.win ?? window;
  const offset = () => stage?.offset() ?? { left: 0, top: 0 };
  let renderer = null;
  let scene;
  let camera;
  let releaseTimer = null;
  let size = [0, 0];
  let releasing = false;
  // Two sheets can be on screen at once: the one in your hand (or on the pad) and the one
  // you just tore off, still falling. Each has its own mesh, materials and texture.
  let slots = null;

  const view = { visible: false };

  function makeSlot() {
    const sheetMat = new ShaderMaterial({
      uniforms: { map: { value: null }, viewport: { value: [1, 1] } },
      vertexShader: sheetVertex,
      fragmentShader: sheetFragment,
      side: 2, // DoubleSide
      transparent: true, // only for the fade at the window's edges
    });
    const shadowMat = new ShaderMaterial({
      uniforms: { map: { value: null }, strength: { value: 1 }, pad: { value: [0, 0, 0, 0] } },
      vertexShader: shadowVertex,
      fragmentShader: shadowFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: 2,
    });
    return {
      sheetMat,
      shadowMat,
      geometry: null,
      sheet: null,
      shadow: null,
      texture: null,
      source: null,
    };
  }

  function disposeSlot(slot) {
    slot.texture?.dispose();
    slot.geometry?.dispose();
    slot.sheetMat.dispose();
    slot.shadowMat.dispose();
  }

  view.ensure = () => {
    clearTimeout(releaseTimer);
    if (renderer) return true;
    try {
      renderer = new WebGLRenderer({
        canvas: win.document.createElement('canvas'),
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch (e) {
      console.warn('WebGL unavailable; tearing without animation.', e);
      renderer = null;
      return false;
    }
    renderer.setPixelRatio(Math.min(win.devicePixelRatio || 1, 2));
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
    // The other window has none of this page's styles.
    if (stage) el.style.cssText += 'position:fixed;inset:0;pointer-events:none;z-index:2147483000';
    win.document.body.append(el);
    scene = new Scene();
    camera = new PerspectiveCamera(30, 1, 1, 10000);
    slots = { active: makeSlot(), falling: makeSlot() };
    return true;
  };

  function resize() {
    const w = win.innerWidth;
    const h = win.innerHeight;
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

  // Use `canvas` (a rendered sheet) for the sheet in hand, on a mesh with the
  // simulation's grid resolution.
  view.setSheet = (canvas, cols, rows) => {
    if (!renderer) return;
    const slot = slots.active;
    if (!slot.geometry || slot.geometry.parameters.widthSegments !== cols) {
      if (slot.geometry) {
        scene.remove(slot.sheet, slot.shadow);
        slot.geometry.dispose();
      }
      slot.geometry = new PlaneGeometry(1, 1, cols, rows);
      slot.shadow = new Mesh(slot.geometry, slot.shadowMat);
      slot.sheet = new Mesh(slot.geometry, slot.sheetMat);
      slot.shadow.renderOrder = 0;
      slot.sheet.renderOrder = 2;
      slot.shadow.frustumCulled = slot.sheet.frustumCulled = false;
      slot.sheet.visible = slot.shadow.visible = false;
      scene.add(slot.shadow, slot.sheet);
    }
    if (canvas !== slot.source) {
      slot.texture?.dispose();
      slot.texture = new CanvasTexture(canvas);
      slot.texture.minFilter = LinearMipmapLinearFilter;
      slot.texture.magFilter = LinearFilter;
      slot.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      slot.sheetMat.uniforms.map.value = slot.shadowMat.uniforms.map.value = slot.texture;
      slot.source = canvas;
    }
  };

  // The sheet in hand has just torn off: it becomes the falling sheet, keeping its mesh
  // and texture, and the next setSheet() prepares a fresh one for the sheet below.
  view.detach = () => {
    if (!renderer) return;
    const old = slots.falling;
    slots.falling = slots.active;
    slots.active = old;
    if (slots.falling.sheet) slots.falling.sheet.renderOrder = 3; // the torn sheet is in front
    if (slots.active.sheet) {
      slots.active.sheet.renderOrder = 2;
      slots.active.sheet.visible = slots.active.shadow.visible = false;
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

  function place(slot, sim, rect) {
    const on = !!(sim && slot.geometry);
    if (slot.sheet) slot.sheet.visible = slot.shadow.visible = on;
    if (!on) return;
    const arr = slot.geometry.attributes.position.array;
    const p = sim.pos;
    const k = scaleOf(sim, rect); // the paper is simulated at one size and drawn at another
    for (let i = 0; i < sim.count; i++) {
      const o = i * 3;
      arr[o] = rect.left + p[o] * k;
      arr[o + 1] = -(rect.top + p[o + 1] * k);
      arr[o + 2] = p[o + 2] * k;
    }
    slot.geometry.attributes.position.needsUpdate = true;
    slot.geometry.computeVertexNormals();
    slot.sheetMat.uniforms.viewport.value = size;
    slot.shadowMat.uniforms.pad.value = [rect.left, rect.top, rect.right, rect.bottom];
    slot.shadowMat.uniforms.strength.value = sim.detached
      ? Math.max(0, 1 - (sim.time - sim.detachedAt) / 0.3)
      : 1;
  }

  // Draw the sheet in hand (`active`, may be null) and the falling sheet (may be null),
  // both given as simulations (y down, src/tear.js SIM_WIDTH wide), scaled to the paper's
  // screen rect. A sheet
  // that is `Elsewhere` is being drawn by the screen-wide overlay, so only its shadow on
  // the pad is drawn here.
  view.draw = (active, falling, paper, activeElsewhere = false, fallingElsewhere = false) => {
    if (!renderer) return;
    resize();
    const o = offset();
    const rect = {
      left: paper.left + o.left,
      top: paper.top + o.top,
      right: paper.right + o.left,
      bottom: paper.bottom + o.top,
      width: paper.width,
      height: paper.height,
    };
    place(slots.active, active, rect);
    place(slots.falling, falling, rect);
    if (activeElsewhere && slots.active.sheet) slots.active.sheet.visible = false;
    if (fallingElsewhere && slots.falling.sheet) slots.falling.sheet.visible = false;
    renderer.render(scene, camera);
  };

  // The y, in this window's coordinates, below which a falling sheet is out of sight.
  view.floor = () => win.innerHeight - offset().top + 20;

  // Free the GPU context after `ms` of not tearing.
  view.scheduleRelease = (ms = 20000) => {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(view.release, ms);
  };

  view.release = () => {
    clearTimeout(releaseTimer);
    if (!renderer) return;
    releasing = true;
    disposeSlot(slots.active);
    disposeSlot(slots.falling);
    renderer.dispose();
    renderer.forceContextLoss?.();
    renderer.domElement.remove();
    renderer = slots = null;
    size = [0, 0];
    view.visible = false;
    releasing = false;
  };

  view.ready = () => !!renderer;
  return view;
}
