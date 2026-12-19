// Fixed camera positions: x, height above ground, z, yaw, pitch, vertical fov (degrees), focus distance, yaw on tall screens.
const SHOTS = [
  ['湖畔', -.5, .95, 6.0, .02, .075, 40, 9, -.27],
  ['花叢', .9, .42, 4.6, .10, .09, 38, 4.5, .14],
  ['櫻樹下', -2.6, 1.5, 3.4, -.22, .20, 46, 5, -.28],
  ['水邊', 1.4, .75, -4.3, .10, .06, 42, 14, .10],
  ['遠望', 3.2, 2.3, 8.5, -.38, .03, 36, 14, -.50],
  ['仰望', -1.0, 1.3, 2.2, .12, .34, 52, 4.6, .06],
];
// `aspect` = width / height. Tall screens get a wider view and their own yaw so that the subject stays in frame.
const shotCam = (i, out, aspect) => {
  const s = SHOTS[i], tall = sstep(1.3, .75, aspect), fov = s[6] * Math.PI / 180;
  out[0] = s[1]; out[1] = groundH(s[1], s[3]) + s[2]; out[2] = s[3]; out[3] = mix(s[4], s[8], tall); out[4] = s[5];
  out[5] = 2 * Math.atan(Math.tan(fov / 2) * mix(1, 1.5, tall)); out[6] = s[7]; return out;
};
