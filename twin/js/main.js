// Siargao 3D digital twin: entry point.
import * as THREE from 'three';
import { MapControls } from '../vendor/MapControls.js';
import { G, initGeo, heightAt, Y } from './geo.js';
import { loadAll } from './loader.js';
import { buildTerrain, buildGridTextures, buildWater, buildSky, SUN, FOG, FOG_DENSITY } from './terrain.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const app = { params, state: { scenario: 'today', hazards: new Set(), layers: new Set() }, anim: {}, hooks: [] };
window.twin = app;

async function boot() {
  const view = $('view');
  const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, params.get('q') === 'low' ? 1 : 2));
  renderer.setSize(view.clientWidth, view.clientHeight);
  view.appendChild(renderer.domElement);
  const maxTex = renderer.capabilities.maxTextureSize;

  const data = await loadAll((p) => { $('load-fill').style.width = (p * 100).toFixed(1) + '%'; $('load-msg').textContent = p < 1 ? 'Downloading data' : 'Building the island'; }, maxTex);
  await new Promise((r) => setTimeout(r, 30));
  initGeo(data.twin.scene, data.height, parseFloat(params.get('ex')) || 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG, FOG_DENSITY);
  const camera = new THREE.PerspectiveCamera(42, view.clientWidth / view.clientHeight, 2, 1500000);
  camera.position.set(6500, 21000, 30000);
  const controls = new MapControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, screenSpacePanning: false, maxPolarAngle: 1.5, minDistance: 40, maxDistance: 120000, zoomToCursor: true });
  controls.target.set(0, 0, 1500);

  scene.add(new THREE.HemisphereLight(0xdcecff, 0x4a5a3a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.1);
  sun.position.copy(SUN).multiplyScalar(1000);
  scene.add(sun);

  const gridTex = buildGridTextures(data.twin.grid, data.villages.villages);
  const terrain = buildTerrain(data, gridTex);
  scene.add(terrain.group);
  const water = buildWater(data);
  scene.add(water.mesh);
  const sky = buildSky();
  scene.add(sky);
  Object.assign(app, { renderer, scene, camera, controls, data, terrain, water, gridTex, THREE });

  const { initWorld } = await import('./world.js');
  await initWorld(app);

  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 900);

  window.addEventListener('resize', () => {
    renderer.setSize(view.clientWidth, view.clientHeight);
    camera.aspect = view.clientWidth / view.clientHeight;
    camera.updateProjectionMatrix();
  });

  app.setView = (p, t) => { camera.position.set(...p); controls.target.set(...t); controls.update(); };
  const start = (params.get('view') || '').split(',').map(Number);         // ?view=x,y,z,tx,ty,tz opens on a chosen view
  if (start.length === 6 && start.every(Number.isFinite)) app.setView(start.slice(0, 3), start.slice(3));
  const clock = new THREE.Clock();
  let frames = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
    controls.update();
    // keep the camera above the ground and the pivot on the ground
    const gy = Y(camera.position.x, camera.position.z);
    if (camera.position.y < Math.max(gy, 0) + 12) camera.position.y = Math.max(gy, 0) + 12;
    for (const h of app.hooks) h(dt, t);
    // less haze from high up: looking down goes through less air than looking along the ground
    const hk = Math.min(1, Math.max(0, (camera.position.y - 1500) / 12500)), haze = FOG_DENSITY * (1 - 0.88 * hk * hk * (3 - 2 * hk));
    terrain.uniforms.uFogD.value = water.uniforms.uFogD.value = scene.fog.density = haze;
    terrain.uniforms.uTime.value = t; water.uniforms.uTime.value = t;
    terrain.uniforms.uCam.value.copy(camera.position); water.uniforms.uCam.value.copy(camera.position);
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
    app.frames = ++frames;
    requestAnimationFrame(frame);
  }
  frame();
}

boot().catch((e) => {
  console.error(e);
  $('load-msg').textContent = 'Could not start: ' + e.message;
  $('load-msg').style.color = '#ffb4a8';
});
