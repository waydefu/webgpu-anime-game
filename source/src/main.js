// Page: canvas, camera, input, adaptive resolution.
const $ = id => document.getElementById(id);
const fail = (title, text) => { $('load').hidden = true; $('err').hidden = false; $('errT').textContent = title; $('errP').textContent = text; };
const store = { get: k => { try { return localStorage.getItem('st.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('st.' + k, v); } catch { /* private mode */ } } };

if (!navigator.gpu) return fail('這個瀏覽器不支援 WebGPU', isSecureContext ? '請改用新版的 Chrome。' : '這個網址不是安全連線，請用 https 或 localhost 開啟。');
const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
if (!adapter) return fail('這個瀏覽器拿不到顯示晶片', '請改用手機的 Chrome 開啟，或在瀏覽器設定中打開硬體加速。');

// A load that never finished last time means this tier was too heavy: start one lower.
const touch = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory || 4;
let tierN = clamp(+(store.get('tier') ?? (touch ? (mem >= 8 ? 1 : 0) : (mem >= 8 ? 2 : 1))), 0, 2) | 0;
if (store.get('loading') === '1' && tierN > 0) tierN--;
tierN = Math.min(tierN, adapter.limits.maxTextureDimension2D >= 8192 ? 2 : 1);
store.set('tier', tierN); store.set('loading', '1');
const tier = TIERS[tierN];
const device = await adapter.requestDevice({ requiredLimits: { maxTextureDimension2D: Math.min(8192, adapter.limits.maxTextureDimension2D) } });
device.lost.then(i => { if (i.reason === 'destroyed') return; if (tierN > 0) store.set('tier', tierN - 1); store.set('loading', '0'); fail('顯示晶片中斷了', '重新整理頁面會用較低的畫質再試一次。'); });
let gpuErr = ''; device.addEventListener('uncapturederror', e => { if (!gpuErr) { gpuErr = e.error.message; console.error(gpuErr); } });

const canvas = $('c'), ctx = canvas.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat();
ctx.configure({ device, format, alphaMode: 'opaque' });
const R = await createRenderer(device, format, tier, async (t, text) => { $('bar').style.transform = `scaleX(${t})`; if (text) $('msg').textContent = text; await new Promise(r => setTimeout(r)); });
if (gpuErr) return fail('繪圖程式啟動失敗', gpuErr.slice(0, 300));

// Camera: a fixed shot plus the player's own look-around and zoom, eased every frame.
const cam = new Float64Array(8), goal = new Float64Array(8), from = new Float64Array(8), look = new Float64Array(6), sway = new Float64Array(3); // look: yaw, pitch, zoom, and their targets
let shot = 0, blend = 1;
const aspect = () => innerWidth > 0 && innerHeight > 0 ? innerWidth / innerHeight : 16 / 9; // a hidden page can report 0 x 0
const setShot = i => {
  shot = (i + SHOTS.length) % SHOTS.length; shotCam(shot, goal, aspect()); blend = 0;
  // Start from the view on screen: the look-around is now part of it, the idle sway is added again every frame.
  from.set(cam); from[0] -= sway[0]; from[3] -= sway[1]; from[4] -= sway[2]; look.fill(0);
  $('name').textContent = `${shot + 1}／${SHOTS.length}　${SHOTS[shot][0]}`;
};
shotCam(0, goal, aspect()); cam.set(goal); setShot(0); blend = 1;

// Render resolution follows the frame rate: shrink when slow, grow back carefully.
let scale = +(store.get('scale' + tierN) || 1), slow = 0, fast = 0, wait = 60;
let before = 0, undo = 0, hold = 240, top = 1; // frame time and scale before a run of cuts, pause after a useless run, highest scale worth trying
const fit = () => {
  const d = Math.min(devicePixelRatio || 1, 3), w = Math.max(1, Math.round(innerWidth * d)), h = Math.max(1, Math.round(innerHeight * d));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const k = Math.min(1, Math.sqrt(tier.maxPix / (w * h))) * scale; R.resize(Math.max(2, Math.round(w * k / 2) * 2), Math.max(2, Math.round(h * k / 2) * 2));
};
addEventListener('resize', () => { fit(); shotCam(shot, goal, aspect()); }); fit();

const ptr = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { if (e.button) return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (ptr.size === 1) { const k = goal[5] / innerHeight; look[3] = clamp(look[3] - dx * k, -.75 - goal[3], .75 - goal[3]); look[4] = clamp(look[4] + dy * k, -.28 - goal[4], .5 - goal[4]); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) look[5] = clamp(look[5] + Math.log(d / pinch), -.25, .9); pinch = d; }
});
const lift = e => { ptr.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('lostpointercapture', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); look[5] = clamp(look[5] - e.deltaY * .001, -.25, .9); }, { passive: false });
const toggleUi = () => document.body.classList.toggle('clean');
$('prev').onclick = () => setShot(shot - 1); $('next').onclick = () => setShot(shot + 1); $('hide').onclick = toggleUi; $('show').onclick = toggleUi;
$('tier').textContent = `畫質：${tier.name}`;
$('tier').onclick = () => { store.set('tier', (tierN + 1) % 3); store.set('loading', '0'); location.reload(); };
addEventListener('keydown', e => { if (e.key === 'ArrowRight') setShot(shot + 1); else if (e.key === 'ArrowLeft') setShot(shot - 1); else if (e.key === 'h' || e.key === 'H') toggleUi(); else if (e.key >= '1' && e.key <= '6') setShot(+e.key - 1); });

let last = 0, time = 12, acc = 0, frames = 0, loaded = false;
const tick = now => {
  requestAnimationFrame(tick);
  const ms = now - last; last = now; if (ms > 1000 || ms <= 0) return; const dt = Math.min(ms, 100) / 1000; // over a second: the page was in the background
  time += dt;
  if (blend < 1) blend = Math.min(1, blend + dt / 2.2);
  const b = blend * blend * (3 - 2 * blend), e = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < 3; i++) look[i] += (look[i + 3] - look[i]) * e;
  for (let i = 0; i < 7; i++) cam[i] = from[i] + (goal[i] - from[i]) * b;
  if (blend < 1) cam[1] = Math.max(cam[1], groundH(cam[0], cam[2]) + .4);
  cam[5] *= Math.exp(-look[2]);
  sway[0] = Math.sin(time * .13) * .05; sway[1] = Math.sin(time * .21) * .006; sway[2] = Math.sin(time * .17 + 1) * .004;
  cam[0] += sway[0]; cam[3] += look[0] + sway[1]; cam[4] += look[1] + sway[2]; cam[7] = time;
  R.frame(ctx.getCurrentTexture().createView(), cam);
  if (!loaded) { loaded = true; store.set('loading', '0'); $('load').classList.add('gone'); document.body.classList.add('ready'); }

  acc += ms; frames++;
  if (acc >= 500) {
    const avg = acc / frames; $('fps').textContent = `${Math.round(1000 / avg)} FPS`; acc = frames = 0;
    if (wait > 0) { wait -= 20; return; }
    const set = (v, pause) => { scale = v; slow = fast = 0; wait = pause; if (!before) store.set('scale' + tierN, v); fit(); };
    if (avg > 18.5) { slow++; fast = 0; } else { slow = 0; fast++; }
    if (slow >= 2 && scale > .5) { if (!before) { before = avg; undo = scale; } set(Math.max(.5, scale * (avg > 28 ? .8 : .9)), 40); }
    // At the lowest scale and still no faster: the screen or the browser sets the pace, so give the resolution back.
    else if (slow >= 2 && before) { const same = avg > before * .9; before = 0; if (same) { set(undo, hold); hold = Math.min(hold * 4, 1e5); } else { top = scale; set(scale, 40); } }
    else if (fast >= 2 && before) { before = 0; top = Math.max(scale, undo * .95); set(scale, 40); fast = -20; }
    else if (fast >= 24 && scale < top) set(Math.min(top, scale * 1.06), 40);
  }
};
requestAnimationFrame(tick);
