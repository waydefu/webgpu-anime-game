// Lake page: fixed shots and looking around.
// Camera: a fixed shot plus the player's own look-around and zoom, eased every frame.
const goal = new Float64Array(8), from = new Float64Array(8), look = new Float64Array(6), sway = new Float64Array(3); // look: yaw, pitch, zoom, and their targets
let shot = 0, blend = 1, info = false;
const label = () => { info = false; $('name').textContent = `${shot + 1}／${SHOTS.length}　${SHOTS[shot][0]}`; };
const setShot = i => {
  shot = (i + SHOTS.length) % SHOTS.length; shotCam(shot, goal, aspect()); blend = 0;
  // Start from the view on screen: the look-around is now part of it, the idle sway is added again every frame.
  from.set(cam); from[0] -= sway[0]; from[3] -= sway[1]; from[4] -= sway[2]; look.fill(0);
  label();
};
shotCam(0, goal, aspect()); cam.set(goal); setShot(0); blend = 1;

addEventListener('resize', () => shotCam(shot, goal, aspect()));

const ptr = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', e => { if (e.button) return; canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (ptr.size === 1) { const k = goal[5] / innerHeight * (e.pointerType === 'mouse' ? -1 : 1); look[3] = clamp(look[3] + dx * k, -.75 - goal[3], .75 - goal[3]); look[4] = clamp(look[4] - dy * k, -.28 - goal[4], .5 - goal[4]); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) look[5] = clamp(look[5] + Math.log(d / pinch), -.25, .9); pinch = d; }
});
const lift = e => { ptr.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('lostpointercapture', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); look[5] = clamp(look[5] - e.deltaY * .001, -.25, .9); }, { passive: false });
const toggleUi = () => document.body.classList.toggle('clean');
$('prev').onclick = () => setShot(shot - 1); $('next').onclick = () => setShot(shot + 1); $('hide').onclick = toggleUi; $('show').onclick = toggleUi;
// For bug reports: tap the FPS number to see the graphics chip and the size drawn, tap again for the name of the view.
$('fps').onclick = () => { if (info) return label(); info = true; $('name').textContent = chip(); };
addEventListener('keydown', e => { if (e.key === 'ArrowRight') setShot(shot + 1); else if (e.key === 'ArrowLeft') setShot(shot - 1); else if (e.key === 'h' || e.key === 'H') toggleUi(); else if (e.key >= '1' && e.key <= '6') setShot(+e.key - 1); });

startLoop((dt, time) => {
  if (blend < 1) blend = Math.min(1, blend + dt / 2.2);
  const b = blend * blend * (3 - 2 * blend), e = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < 3; i++) look[i] += (look[i + 3] - look[i]) * e;
  for (let i = 0; i < 7; i++) cam[i] = from[i] + (goal[i] - from[i]) * b;
  if (blend < 1) cam[1] = Math.max(cam[1], groundH(cam[0], cam[2]) + .4);
  cam[5] *= Math.exp(-look[2]);
  sway[0] = Math.sin(time * .13) * .05; sway[1] = Math.sin(time * .21) * .006; sway[2] = Math.sin(time * .17 + 1) * .004;
  cam[0] += sway[0]; cam[3] += look[0] + sway[1]; cam[4] += look[1] + sway[2];
});
