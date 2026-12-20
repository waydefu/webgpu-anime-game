// The seaside page: walking, looking, reading messages, taking the photograph. The order of events is in story.js.
const S = R.world.state, sound = createSound(), ui = document.body.classList, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
$('tier').textContent = '畫質：' + tier.name; $('tier').onclick = () => { store.set('tier', (tierN + 2) % 3); location.reload(); };
$('snd').textContent = sound.on ? '聲音：開' : '聲音：關'; $('snd').onclick = e => { $('snd').textContent = sound.toggle() ? '聲音：開' : '聲音：關'; if (e.detail) $('snd').blur(); }; // after a click, Space is the shutter again
const pause = s => new Promise(r => setTimeout(r, s * 1000)), show = (id, on) => { $(id).hidden = !on; };

const DOOR_S = [1.9, 2.5]; // seconds the doors take to open and to close
// Player and camera. yaw 0 looks at the sea (-z), like `cam`.
const P = { x: 0, y: FLOOR, z: 0, yaw: 0, pitch: 0, eye: 1.52, bob: 0, mode: 'title', zoom: 0, turn: 0, inTrain: true }, RUN = 12, STOP = 6.6, DOOR_X = DOORS[1];
const BENCH = [.95, DECK + .436, 1.58], keys = new Set(), stick = [0, 0];
let stopping = false, leaving = false, doorTo = 0, doorT = 0, near = false, wanted = null, OLD = null, SHOT = null, KEPT = null;

// Where one can stand: rectangles [x0, z0, x1, z1] one may be in, and rectangles that are in the way. Relative to the station.
const FREE = [[-16.5, -.02, 16.5, 4.15], [-2.15, 4.0, -.25, 5.2], [-16.5, 4.75, 16.5, 10.75], [7.9, 4.0, 16.5, 5.0], [-16.5, 4.0, -9.2, 5.0]];
const SOLID = [[.33, 1.36, 3.57, 2.10], [-7.3, 3.1, -5.3, 3.2], [-8.98, 3.5, -8.8, 3.7], ...[-3.9, 0, 3.9].map(x => [x - .15, 1.58, x + .15, 1.92]), ...PLANTERS.map(p => [p[0] - .46, 4.27, p[0] + .46, 4.57]), [-9.6, 5.5, -4.2, 8.4], [2.8, 5.5, 8.6, 8.4]];
// The figure is a file of its own, read while the story has already begun. Without it the platform is simply empty.
const HER = [-4.6, DECK, 2.7, .25]; let met = false;
fetch('assets/hikari.bin').then(r => r.ok ? r.arrayBuffer() : null).then(async data => {
  if (!data) return; await R.world.figure(data, async bytes => ({ image: await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) }));
  met = true;
}).catch(e => console.warn('figure not loaded', e));
const canStand = (x, z) => {
  if (P.inTrain) { const lx = x - S.train, lz = z - RAIL_Z; return lx > -5.5 && lx < 4.8 && Math.abs(lz) < .42 || S.door > .8 && DOORS.some(d => Math.abs(lx - d) < .26) && lz > 0 && z < .4; }
  const r = .24, lx = x - S.station;
  // She is in the way wherever she stands now; a player she has walked into may still step out, never further in.
  const her = met && R.world.her, at = her ? her.out.at : [0, 0], inHer = (x, z) => her && Math.abs(x - HER[0] - at[0]) < .12 + r && Math.abs(z - HER[2] - at[1]) < .12 + r;
  const off = (x, z) => Math.hypot(x - HER[0] - at[0], z - HER[2] - at[1]), px = P.x - S.station;
  return FREE.some(f => lx > f[0] && lx < f[2] && z > f[1] && z < f[3]) && !SOLID.some(f => lx > f[0] - r && lx < f[2] + r && z > f[1] - r && z < f[3] + r) && !(inHer(lx, z) && (!inHer(px, P.z) || off(lx, z) < off(px, P.z)));
};

// Dialogue -------------------------------------------------------------------
let typing = 0, full = '', shown_ = 0, next = null, picks = null;
const advance = () => { if (next) { if (shown_ < full.length) { shown_ = full.length; $('text').textContent = full; } else { const f = next; next = null; sound.tick(); f(); } } };
const line = (who, text, side) => new Promise(r => { $('who').textContent = who; show('who', !!who); $('say').className = side || ''; $('text').textContent = ''; $('read').textContent = who ? who + '：' + text : text; show('say', true); full = text; shown_ = 0; typing = 0; next = () => r(); });
const say = text => line('', text);
const ask = list => new Promise(r => { const box = $('picks'); box.textContent = ''; picks = i => { picks = null; box.hidden = true; sound.tick(); r(i); }; list.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => picks && picks(i); box.append(b); }); box.hidden = false; });
const quiet = () => { show('say', false); };
const fade = async (on, s = .6) => { $('fade').style.transitionDuration = s + 's'; $('fade').classList.toggle('on', on); await pause(s + .05); };
$('say').onclick = advance;

// Photograph -----------------------------------------------------------------
const FRAME = { w: 0, h: 0, x: 0, y: 0 }, ZOOM = [50, 18]; // the frame on screen, vertical field of view in degrees at both ends of the zoom
const layoutFrame = () => { const W = innerWidth, H = innerHeight, wide = W > H, w = Math.min(W * (wide ? .72 : .94), Math.max(120, (H - (wide ? 70 : 300)) * 1.5)); FRAME.w = w; FRAME.h = w / 1.5; FRAME.x = (W - w) / 2; FRAME.y = wide ? (H - FRAME.h) / 2 : Math.max(90, (H - FRAME.h) * .38); const s = $('frame').style; s.left = FRAME.x + 'px'; s.top = FRAME.y + 'px'; s.width = w + 'px'; s.height = FRAME.h + 'px'; };
// A field of view for the frame, as the field of view of the whole screen. The frame may sit off the centre of the screen: see aimFrame.
const whole = deg => 2 * Math.atan(Math.tan(deg * Math.PI / 360) * innerHeight / FRAME.h);
// Pictures are kept as plain pixels (ImageData) and painted when shown: a canvas can lose its content when the browser resets the GPU.
// Read back from the GPU instead of drawing the canvas: not every browser gives a WebGPU canvas back to a 2D one.
const grab = async () => {
  const k = canvas.width / innerWidth, x = Math.round(FRAME.x * k), y = Math.round(FRAME.y * k), w = Math.min(canvas.width - x, Math.round(FRAME.w * k)), h = Math.min(canvas.height - y, Math.round(FRAME.h * k)), row = Math.ceil(w / 64) * 256;
  const tex = mali ? front.tex : device.createTexture({ size: [canvas.width, canvas.height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), buf = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const copy = e => e.copyTextureToBuffer({ texture: tex, origin: [x, y] }, { buffer: buf, bytesPerRow: row }, [w, h]);
  if (mali) { const e = device.createCommandEncoder(); copy(e); device.queue.submit([e.finish()]); } else R.frame(tex.createView(), cam, 1, copy);
  await buf.mapAsync(GPUMapMode.READ); const px = new Uint8Array(buf.getMappedRange()), raw = document.createElement('canvas'), c = document.createElement('canvas'), bgr = format[0] === 'b' ? 2 : 0;
  raw.width = w; raw.height = h; c.width = 1200; c.height = 800; const ram = { willReadFrequently: true }, out = c.getContext('2d', ram), g = raw.getContext('2d', ram), d = g.createImageData(w, h);
  for (let v = 0, o = 0; v < h; v++) for (let u = 0, i = v * row; u < w; u++, i += 4, o += 4) { d.data[o] = px[i + bgr]; d.data[o + 1] = px[i + 1]; d.data[o + 2] = px[i + 2 - bgr]; d.data[o + 3] = 255; }
  buf.destroy(); if (!mali) tex.destroy(); g.putImageData(d, 0, 0); out.drawImage(raw, 0, 0, 1200, 800); return out.getImageData(0, 0, 1200, 800);
};
const inFrame = p => { const f = [Math.sin(cam[3]) * Math.cos(cam[4]), Math.sin(cam[4]), -Math.cos(cam[3]) * Math.cos(cam[4])], r = [Math.cos(cam[3]), 0, Math.sin(cam[3])], u = cross(r, f), d = p.map((x, i) => x - cam[i]), z = dot3(d, f), t = Math.tan(cam[5] / 2), px = innerWidth / 2 + dot3(d, r) / z / t * innerHeight / 2, py = innerHeight / 2 - dot3(d, u) / z / t * innerHeight / 2; return z > 0 ? [(px - FRAME.x) / FRAME.w * 2 - 1, 1 - (py - FRAME.y) / FRAME.h * 2] : [9, 9]; };
// What is wrong with the picture, or '' when it is like the old one.
const judge = () => {
  const bx = S.bag[0], by = S.bag[1], bz = S.bag[2], mid = inFrame([bx, by + .16, bz]), top = inFrame([bx, by + .34, bz]), low = inFrame([bx, by, bz]), wide = Math.abs(inFrame([bx + .21, by + .16, bz])[0] - inFrame([bx - .21, by + .16, bz])[0]) / 2, post = inFrame([S.station, DECK + 1.5, 1.75]), roof = inFrame([S.station, DECK + 2.45, 3.37]);
  if (Math.abs(mid[0]) > .95 || top[1] > .98 || low[1] < -.98) return 'none';
  if (cam[2] < 2.6 || Math.abs(Math.atan2(cam[0] - bx, cam[2] - bz)) > .62) return 'side'; if (wide > .17) return 'big'; if (wide < .045) return 'small';
  if (Math.abs(post[0]) > 1) return 'post'; if (roof[1] > 1) return 'roof'; return '';
};
const age = d => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), a = d.data; c.width = d.width; c.height = d.height; const rnd = rng(8); for (let i = 0, n = a.length / 4; i < n; i++) { const x = i % c.width / c.width - .5, y = (i / c.width | 0) / c.height - .5, l = (a[i * 4] * .34 + a[i * 4 + 1] * .52 + a[i * 4 + 2] * .14) / 255, q = clamp((l * l * (3 - 2 * l) * .80 + l * .2) * .82 + .12 + (rnd() - .5) * .06 - (x * x + y * y) * .22 + .16 * sstep(.30, .5, x) * sstep(.1, -.5, y)); a[i * 4] = 40 + q * 214; a[i * 4 + 1] = 28 + q * 206; a[i * 4 + 2] = 18 + q * 172; } g.putImageData(d, 0, 0); g.strokeStyle = '#f3e6c4aa'; g.lineWidth = 2; g.beginPath(); g.moveTo(1010, 0); g.lineTo(1200, 168); g.moveTo(0, 610); g.lineTo(96, 800); g.stroke(); return g.getImageData(0, 0, c.width, c.height); };
const picture = (id, d) => { const t = $(id); t.width = d.width; t.height = d.height; t.getContext('2d').putImageData(d, 0, 0); };
let snap = null;
const shutter = () => { if (P.mode !== 'shoot' || !snap) return; const f = snap; snap = null; sound.shutter(); const r = judge(); after = async () => { $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go'); try { SHOT = await grab(); } catch (e) { console.error(e); snap = f; return hint('這張沒有拍到，請再按一次快門'); } f(r); }; };
$('shoot').onclick = shutter; $('zoom').oninput = () => { P.zoom = +$('zoom').value; };
const setZoom = z => { P.zoom = clamp(z); $('zoom').value = P.zoom; };

// How far the doors are open while they run. An air cylinder drives them: a short wait for the pressure, a quick run, a soft last hand's breadth.
// Closing ends with a knock and a small spring back. t = 0 to 1 through the movement.
const run = t => { const u = clamp((t - .10) / .90); return u < .68 ? .90 * (2 * (u / .68) ** 2 - (u / .68) ** 3) : .90 + .10 * (1 - (1 - (u - .68) / .32) ** 2); };
const doorAt = t => doorTo ? run(t) : 1 - run(Math.min(1, t * 1.08)) + (t > .926 && t < 1 ? .012 * Math.sin((t - .926) / .074 * Math.PI) : 0);
const doors = open => { doorTo = open ? 1 : 0; doorT = 0; sound.door(open); };

// What the story can ask for ---------------------------------------------------
const T = {
  say, ask,
  async title() { P.mode = 'title'; show('title', true); await new Promise(r => { $('start').onclick = r; $('start').focus({ preventScroll: true }); }); sound.start(); $('start').blur(); await fade(true); show('title', false); },
  async ride() { P.mode = 'ride'; P.yaw = .06; P.pitch = -.13; ui.add('play'); await fade(false, 1.2); hint(touch ? '拖曳畫面可以轉頭看看，點一下對話框繼續' : '按住滑鼠拖曳可以轉頭看看，點一下或按空白鍵繼續'); await pause(1.6); },
  async announce(who, text) { S.station = Math.ceil((S.train + 230) / TILE) * TILE; stopping = true; sound.chime(); await line(who, text, 'note'); },
  message: (who, text) => line(who, text, 'note'),
  async arrive() {
    quiet(); while (S.speed > 0 || S.train < S.station + STOP - .5) await pause(.2); await fade(true, .5);
    S.bagOn = false; P.mode = 'walk'; P.x = S.train - 2.5; P.z = RAIL_Z; P.yaw = Math.PI / 2 + .5; P.pitch = -.05; await fade(false, .6);
    sound.air(); await pause(.5); doors(true); await pause(2); hint(touch ? '左邊拖曳走路，右邊拖曳看四周' : 'WASD 走路，滑鼠拖曳看四周');
  },
  async until(what) { await new Promise(r => { wanted = [what, r]; }); },
  depart() { S.bell = 1; pause(1.6).then(() => doors(false)); pause(5.2).then(() => { sound.horn(); }); pause(6.4).then(() => { leaving = true; }); },
  stand() { P.mode = 'talk'; T.objective(''); }, walk() { quiet(); show('result', false); P.mode = 'walk'; },
  async watch() { await pause(6); T.stand(); },
  put() { S.bag[0] = S.station + BENCH[0]; S.bag[1] = BENCH[1]; S.bag[2] = BENCH[2]; S.bagOn = true; P.turn = 1.2; sound.step(0); },
  card(on) { if (on) picture('old', OLD); show('oldcard', on); },
  async shoot() {
    quiet(); show('result', false); P.mode = 'shoot'; T.objective(''); picture('ref', OLD); layoutFrame(); ui.add('shoot'); hint(touch ? '左邊拖曳走路，右邊拖曳對準，照著外公那張拍' : 'WASD 走路，拖曳對準，滾輪縮放，空白鍵拍照');
    const r = await new Promise(f => { snap = f; }); await pause(.45); ui.remove('shoot'); $('hint').classList.remove('on'); P.mode = 'talk'; picture('mine', SHOT); show('result', true); return r;
  },
  keep() { KEPT = SHOT; },
  objective(t) { $('goal').textContent = t; show('goal', !!t); }, buzz: () => sound.buzz(),
  async ending() { quiet(); $('flash').classList.add('slow'); sound.shutter(); await pause(1.1); picture('end1', OLD); picture('end2', KEPT); P.mode = 'end'; show('end', true); ui.add('over'); $('flash').classList.remove('slow'); $('save').focus({ preventScroll: true }); },
};
let hintT = 0; const hint = t => { $('hint').textContent = t; $('hint').classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.remove('on'), 7000); };
$('talk').onclick = () => { if (near && wanted) { const f = wanted[1]; wanted = null; near = false; show('talk', false); f(); } };
$('again').onclick = () => location.reload();
$('stay').onclick = () => { show('end', false); ui.remove('over'); ui.add('free'); P.mode = 'walk'; };
$('back').onclick = () => { show('end', true); ui.add('over'); ui.remove('free'); P.mode = 'end'; };
$('save').onclick = () => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 960; const g = c.getContext('2d'); g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 1280, 960); g.putImageData(KEPT, 40, 40); g.fillStyle = '#4a4860'; g.font = '34px "Noto Serif TC","Noto Serif CJK TC",serif'; g.textBaseline = 'middle'; g.fillText('第一站　汐音', 44, 902); g.textAlign = 'right'; g.fillText('去看海', 1236, 902);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '去看海-汐音.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); });
};

// Input ----------------------------------------------------------------------
// Touch: the left part of the screen walks, the rest looks. Mouse: drag to look, WASD to walk. A tap moves the dialogue on.
const ptr = new Map(); let pinch = 0;
const canWalk = () => P.mode === 'walk' || P.mode === 'shoot';
const drop = () => { stick.fill(0); $('knob').style.transform = ''; show('stick', false); };
canvas.addEventListener('pointerdown', e => {
  if (e.button) return; canvas.setPointerCapture(e.pointerId);
  // A second finger close to a first that has hardly moved is a pinch. Two thumbs are further apart: one walks, one aims.
  const zooming = P.mode === 'shoot' && ptr.size === 1 && [...ptr.values()].every(p => p.far < 12 && Math.hypot(p.x - e.clientX, p.y - e.clientY) < 220); if (zooming) for (const p of ptr.values()) if (p.walk) { p.walk = false; drop(); }
  const w = !zooming && e.pointerType !== 'mouse' && canWalk() && e.clientX < innerWidth * .42 && ![...ptr.values()].some(p => p.walk); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, walk: w, far: 0 }); pinch = 0; if (w) { $('stick').style.transform = `translate(${e.clientX - 56}px,${e.clientY - 56}px)`; show('stick', true); }
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.far = Math.max(p.far, Math.hypot(p.x - p.x0, p.y - p.y0));
  if (p.walk) { let a = (p.x - p.x0) / 48, b = (p.y - p.y0) / 48; const l = Math.max(1, Math.hypot(a, b)); stick[0] = a / l; stick[1] = b / l; $('knob').style.transform = `translate(${stick[0] * 34}px,${stick[1] * 34}px)`; return; }
  const q = [...ptr.values()].filter(v => !v.walk); if (q.length === 2 && P.mode === 'shoot') { const d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y); if (pinch) setZoom(P.zoom + Math.log(d / pinch) * .9); pinch = d; return; }
  // A finger turns the view the way it moves; the mouse drags the picture along.
  const k = (P.mode === 'shoot' ? cam[5] : 1.15) / innerHeight * (e.pointerType === 'mouse' ? -1 : 1.5); P.yaw += dx * k; P.pitch = clamp(P.pitch - dy * k, -1.1, .9);
});
const lift = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); pinch = 0; if (p.walk) drop(); else if (e.type === 'pointerup' && p.far < 8) advance(); };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (P.mode === 'shoot') setZoom(P.zoom - e.deltaY * .0008); }, { passive: false });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const inButton = e.target.closest?.('button,a');
  if (e.code === 'Space' || e.code === 'Enter') { if (inButton) return; e.preventDefault(); if (e.repeat) return; if (next) advance(); else if (P.mode === 'shoot') shutter(); else if (near) $('talk').click(); }
  else if (e.code === 'KeyE' && near) $('talk').click(); else if (picks && /^Digit[12]$/.test(e.code)) picks(+e.code[5] - 1); else keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); addEventListener('resize', layoutFrame); layoutFrame();

// Frame ----------------------------------------------------------------------
const down = (...k) => k.some(x => keys.has(x)) ? 1 : 0, fovFor = deg => { const a = aspect(); return a >= 1.2 ? deg * Math.PI / 180 : Math.min(1.35, 2 * Math.atan(Math.tan(deg * Math.PI / 360) * Math.min(1.45, 1.2 / a))); };
S.train = -900; S.speed = RUN; S.station = -TILE * 3; doorT = 1;
let stepAt = 0, foot = 0, vx = 0, vz = 0, fov = fovFor(58), wasMode = '';
let begun = false;
const oldPicture = () => {
  // The first frame is the old photograph: the suitcase on the bench, the shelter, the sea and no train. It is drawn behind the loading screen.
  S.station = 0; S.train = -4000; S.speed = 0; S.bag[0] = BENCH[0]; S.bag[1] = BENCH[1]; S.bag[2] = BENCH[2]; S.focus[0] = 0; S.focus[1] = 6.5; S.focus[2] = 2; S.reach = 11;
  const d = [.50 - .1, 7.50 - 7.72, -7.2]; cam.set([.1, 7.72, 7.4, Math.atan2(d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), whole(36), 6]);
  // The frame can sit above the middle of the screen: tilt so that its centre, not that of the screen, meets the target.
  cam[4] -= Math.atan((innerHeight / 2 - FRAME.y - FRAME.h / 2) / (innerHeight / 2) * Math.tan(cam[5] / 2));
  after = () => { const g = grab(); S.train = -900; S.speed = RUN; S.station = -TILE * 12; g.then(c => { OLD = age(c); return playStory(T); }).catch(e => { console.error(e); fail('遊戲中斷了', String(e && e.message || e)); }); };
};
startLoop((dt, time) => {
  if (!begun) { begun = true; return oldPicture(); }
  if (!OLD) return; // still being read back
  // Train.
  if (stopping) { const d = S.station + STOP - S.train; S.speed = Math.min(S.speed, Math.sqrt(Math.max(0, 2 * .95 * d))); if (d < .03) { S.train = S.station + STOP; S.speed = 0; stopping = false; } else S.speed = Math.max(S.speed, .12); }
  if (leaving) { S.speed = Math.min(RUN, S.speed + dt * .85); if (S.train > S.station + 900) { leaving = false; S.speed = 0; } }
  S.train += S.speed * dt; if (doorT < 1) { doorT = Math.min(1, doorT + dt / (doorTo ? DOOR_S[0] : DOOR_S[1])); S.door = doorAt(doorT); }
  if (S.bell && S.train > S.station + 80) S.bell = 0;

  // The suitcase rides on the seat opposite.
  if (P.inTrain && S.bagOn) { S.bag[0] = S.train - 2.72; S.bag[1] = FLOOR + .475; S.bag[2] = RAIL_Z - .86; }

  // Player.
  const M = P.mode, seated = M === 'ride' || M === 'title'; let sp = 0;
  if (seated) { P.x = S.train - 2.62; P.z = RAIL_Z + .74; P.y = FLOOR; P.yaw = clamp(P.yaw, -1.9, 1.9); P.pitch = clamp(P.pitch, -.7, .6); P.eye = 1.16; }
  else {
    if (P.turn > 0) { P.turn -= dt; const dx = S.bag[0] - P.x, dz = S.bag[2] - P.z, q = Math.atan2(dx, -dz) - P.yaw, e = 1 - Math.exp(-dt * 5); P.yaw += Math.atan2(Math.sin(q), Math.cos(q)) * e; P.pitch += (Math.atan2(S.bag[1] + .3 - P.y - P.eye, Math.hypot(dx, dz)) * .9 - P.pitch) * e; }
    P.eye += (1.54 - P.eye) * (1 - Math.exp(-dt * 6)); let a = 0, b = 0; if (canWalk()) { a = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + stick[0]; b = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') + stick[1]; } const l = Math.max(1, Math.hypot(a, b)), v = M === 'shoot' ? 1.1 : 1.9, c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = 1 - Math.exp(-dt * 10);
    vx += ((a * c - b * s) / l * v - vx) * k; vz += ((a * s + b * c) / l * v - vz) * k; const nx = P.x + vx * dt, nz = P.z + vz * dt;
    if (canStand(nx, P.z)) P.x = nx; else vx = 0; if (canStand(P.x, nz)) P.z = nz; else vz = 0; sp = Math.hypot(vx, vz);
    if (P.inTrain && P.z > .12) P.inTrain = false;
    const floor = P.inTrain ? FLOOR : P.z > 4.2 ? landH(P.x - S.station, P.z) : DECK; P.y += (floor - P.y) * (1 - Math.exp(-dt * 9)); stepAt += sp * dt; if (stepAt > .72) { stepAt = 0; foot ^= 1; sound.step(P.inTrain ? 2 : P.z > 4.2 ? 1 : 0); }
    P.bob += (clamp(sp / 1.9) - P.bob) * k;
  }
  const g = Math.hypot(P.x - S.bag[0], P.z - S.bag[2]), bx = P.x - S.station - BENCH[0], by = P.z - BENCH[2], can = !!wanted && wanted[0] === 'bench' && M === 'walk' && Math.hypot(bx, by) < 1.9; if (can !== near) { near = can; show('talk', can); }
  // Checked every frame: a quick player is out of the train before the story asks for it.
  if (wanted && wanted[0] === 'off' && !P.inTrain) { const f = wanted[1]; wanted = null; f(); }
  if (wanted && wanted[0] === 'yard' && M === 'walk' && P.z > 4.9) { const f = wanted[1]; wanted = null; f(); }
  // At the edge of the platform, on the side of the sea.
  if (wanted && wanted[0] === 'sea' && M === 'walk' && P.z < .75 && Math.abs(P.x - S.station) < 16) { const f = wanted[1]; wanted = null; f(); }

  // Camera.
  const still = calm ? 0 : 1, rock = seated || P.inTrain ? S.speed / RUN * still : 0;
  if (M === 'title') { cam[0] = S.train - 5.1; cam[1] = FLOOR + 1.38; cam[2] = RAIL_Z + .18; cam[3] = Math.PI / 2 - .42; cam[4] = -.03; cam[6] = 3; fov = fovFor(52); }
  else if (M === 'end') { const t = time * .02 * still; cam[0] = S.station + 2.4 + Math.sin(t) * .6; cam[1] = DECK + 1.6; cam[2] = 3.1; cam[3] = -.55 + Math.sin(t * 1.3) * .06; cam[4] = .06; cam[6] = 9; fov = fovFor(56); }
  else {
    cam[0] = P.x; cam[1] = P.y + P.eye + Math.abs(Math.sin(stepAt / .72 * Math.PI)) * .022 * P.bob * still; cam[2] = P.z; cam[3] = P.yaw; cam[4] = P.pitch;
    const to = M === 'shoot' ? whole(mix(ZOOM[0], ZOOM[1], P.zoom)) : fovFor(60); fov += (to - fov) * (wasMode !== M && M === 'shoot' ? 1 : 1 - Math.exp(-dt * 6)); cam[6] += (Math.min(M === 'shoot' ? clamp(g, 1, 9) : 6, aspect() < 1 ? 3.4 : 9) - cam[6]) * (1 - Math.exp(-dt * 5));
  }
  wasMode = M; cam[5] = fov; cam[1] += rock * (Math.sin(time * 17) * .0016 + Math.sin(time * 6.1) * .0026); cam[3] += rock * Math.sin(time * 1.3) * .0020; cam[4] += rock * Math.sin(time * 7.7) * .0009;

  if (met) for (let i = 0; i < 4; i++) S.her[i] = HER[i] + (i ? 0 : S.station);
  if (met && R.world.her) R.world.her.meet(dt, (M === 'walk' || M === 'shoot') && !P.inTrain ? [P.x - S.station - HER[0], P.z - HER[2]] : null);
  // Light: the shadow map follows the place that matters.
  const inside = seated || P.inTrain; S.reach = inside ? 8 : 13; S.focus[0] = inside ? S.train - 1 : P.x + Math.sin(P.yaw) * 4; S.focus[1] = inside ? 7 : 6.4; S.focus[2] = inside ? RAIL_Z : clamp(P.z - Math.cos(P.yaw) * 4, -1, 7); if (M === 'end') { S.focus[0] = S.station; S.focus[2] = 1; }
  sound.mix(inside ? 1 - .6 * S.door : 0, S.speed, S.train - P.x, P.yaw, P.x - S.station, P.z, S.wind, S.bell, time, dt);

  // Text, letter by letter.
  if (next && shown_ < full.length) { typing += dt * 30; if (typing > shown_) { shown_ = Math.min(full.length, Math.ceil(typing)); $('text').textContent = full.slice(0, shown_); } }
  $('say').classList.toggle('done', shown_ >= full.length);
});
