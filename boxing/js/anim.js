// Key poses for an orthodox boxer (left foot and left hand lead). Southpaws use the mirror image.
// Rotations are [pitch, yaw, roll]: +pitch leans forward, -yaw brings the left shoulder forward, +roll leans to the right.
import { blankPose, mirrorPose } from './body.js';

const P = (o = {}, base = STANCE) => { const p = JSON.parse(JSON.stringify(base)); for (const k in o) p[k] = o[k]; return p; };
export const STANCE = Object.assign(blankPose(), {
  pel: [0, -.075, 0], pr: [.06, -.42, 0], sp: [.07, -.12, 0], ch: [.06, -.14, 0], nk: [.04, .3, 0], hd: [.09, .34, 0],
  hL: [.115, 1.50, .25], hR: [-.085, 1.485, .19], eL: [.35, -1, -.25], eR: [-.4, -1, -.2],
  fL: [.14, 0, .20], fR: [-.15, 0, -.23], yL: -.15, yR: -.8, lL: 0, lR: .35,
});
const low = (p, body) => body ? P({ pel: [p.pel[0], p.pel[1] - .13, p.pel[2] + .03], pr: [p.pr[0] + .2, p.pr[1], p.pr[2]], hd: [p.hd[0] - .18, p.hd[1], p.hd[2]] }, p) : p;

// Each punch: wind-up pose, impact pose, and where the fist meets the target (offset in the puncher's own frame, metres).
const PUNCH = {
  jab: { wind: P({ hL: [.11, 1.5, .2] }),
    hit: P({ pel: [0, -.08, .05], pr: [.08, -.64, 0], sp: [.08, -.2, 0], ch: [.06, -.26, 0], nk: [.04, .5, 0], hd: [.1, .56, 0], eL: [.7, -.5, 0], wL: 1.3, fL: [.14, 0, .25] }), off: [0, 0, -.2], max: 1 },
  cross: { wind: P({ pr: [.06, -.52, 0], hR: [-.1, 1.47, .14] }),
    hit: P({ pel: [.03, -.09, .09], pr: [.1, .34, 0], sp: [.08, .2, 0], ch: [.06, .3, 0], nk: [.04, -.36, 0], hd: [.1, -.42, 0], hL: [.1, 1.5, .18], eR: [-.7, -.5, 0], wR: -1.3, yR: -.25, lR: .85 }), off: [0, 0, -.2], max: 1 },
  hookL: { wind: P({ pr: [.06, -.72, 0], ch: [.06, -.3, 0], hL: [.31, 1.47, .2], eL: [1, -.2, -.3] }),
    hit: P({ pel: [-.02, -.08, .02], pr: [.06, .04, 0], sp: [.07, .1, 0], ch: [.06, .14, 0], nk: [.04, -.06, 0], hd: [.1, -.1, 0], eL: [1, .12, -.35], wL: 1.4, yL: -.85, lL: .45 }), off: [.13, 0, -.1], max: .43 },
  hookR: { wind: P({ pr: [.06, -.3, 0], hR: [-.31, 1.46, .13], eR: [-1, -.2, -.3] }),
    hit: P({ pel: [.03, -.09, .06], pr: [.08, .56, 0], sp: [.07, .22, 0], ch: [.06, .34, 0], nk: [.04, -.5, 0], hd: [.1, -.56, 0], hL: [.1, 1.5, .18], eR: [-1, .12, -.35], wR: -1.4, yR: -.15, lR: .85 }), off: [-.13, 0, -.1], max: .43 },
  upperL: { wind: P({ pel: [.04, -.17, 0], pr: [.14, -.62, -.08], hL: [.17, 1.2, .2], eL: [.2, -.5, -1] }),
    hit: P({ pel: [0, -.03, .05], pr: [0, -.14, 0], sp: [.02, .04, 0], ch: [0, .06, 0], nk: [.04, .02, 0], hd: [.1, .04, 0], eL: [.3, -1, -.4], wL: -1.3, lL: .3 }), off: [0, -.15, -.09], max: .4 },
  upperR: { wind: P({ pel: [-.03, -.17, 0], pr: [.14, -.3, .08], hR: [-.17, 1.19, .13], eR: [-.2, -.5, -1] }),
    hit: P({ pel: [.02, -.03, .07], pr: [0, .46, 0], sp: [.02, .18, 0], ch: [0, .28, 0], nk: [.04, -.42, 0], hd: [.1, -.48, 0], hL: [.1, 1.5, .18], eR: [-.3, -1, -.4], wR: 1.3, yR: -.2, lR: .85 }), off: [0, -.15, -.09], max: .4 },
};
const OTHER = {
  stance: STANCE,
  block: P({ pel: [0, -.1, 0], pr: [.12, -.36, 0], hL: [.07, 1.565, .165], hR: [-.075, 1.56, .15], eL: [.12, -1, .2], eR: [-.12, -1, .2], hd: [.2, .3, 0] }),
  slipL: P({ pel: [.07, -.12, 0], pr: [.1, -.42, -.24], sp: [.07, -.12, -.2], ch: [.06, -.14, -.14], hd: [.09, .34, .3] }),
  slipR: P({ pel: [-.07, -.12, 0], pr: [.1, -.42, .24], sp: [.07, -.12, .2], ch: [.06, -.14, .14], hd: [.09, .34, -.3] }),
  duck: P({ pel: [0, -.32, .03], pr: [.36, -.42, 0], sp: [.26, -.12, 0], hd: [-.3, .34, 0] }),
  back: P({ pel: [0, -.06, -.11], pr: [-.2, -.42, 0], sp: [-.14, -.12, 0], ch: [-.1, -.14, 0], hd: [.24, .34, 0] }),
  hurt: P({ pel: [0, -.13, -.02], pr: [.14, -.3, .05], hL: [.13, 1.36, .2], hR: [-.11, 1.38, .16], hd: [.22, .3, .1], lR: .1 }),
  crumple: P({ pel: [0, -.3, -.08], pr: [-.15, -.2, .08], sp: [-.1, 0, 0], hL: [.3, 1.2, .1], hR: [-.3, 1.15, .05], hd: [-.25, .2, .2], eL: [.6, -.6, -.6], eR: [-.6, -.6, -.6], lR: 0 }),
  flat: P({ pel: [0, 0, 0], pr: [0, 0, 0], sp: [0, 0, 0], ch: [0, 0, 0], nk: [0, .15, 0], hd: [-.15, .3, 0], hL: [.5, 1.36, -.02], hR: [-.46, 1.2, -.02], eL: [.2, -1, -.4], eR: [-.4, -1, -.3],
    fL: [.16, 0, 0], fR: [-.24, .2, .1], yL: .35, yR: -.5, lL: 0, lR: 0 }),
  crouch: P({ pel: [0, -.42, -.05], pr: [.5, -.2, 0], sp: [.2, 0, 0], hL: [.2, 1.25, .25], hR: [-.2, 1.25, .25], hd: [-.3, .2, 0], fL: [.16, 0, .12], fR: [-.17, 0, -.12], lR: .2 }),
  win: P({ pel: [0, -.02, 0], pr: [-.05, 0, 0], sp: [-.04, 0, 0], ch: [-.05, 0, 0], nk: [0, 0, 0], hd: [-.15, 0, 0], hL: [.34, 1.93, .02], hR: [-.34, 1.93, .02], eL: [1, .2, -.2], eR: [-1, .2, -.2],
    fL: [.17, 0, .03], fR: [-.17, 0, -.03], yL: -.3, yR: .3, lR: 0 }),
  rest: P({ pel: [0, -.03, 0], pr: [.03, -.2, 0], sp: [.03, 0, 0], ch: [.02, -.05, 0], nk: [0, .12, 0], hd: [.05, .13, 0], hL: [.2, 1.12, .16], hR: [-.2, 1.12, .14], eL: [.4, -1, -.5], eR: [-.4, -1, -.5], lR: 0, fR: [-.15, 0, -.12], yR: -.45 }),
};
export function poseSet(southpaw) {
  const fix = p => southpaw ? mirrorPose(blankPose(), p) : p, out = { punch: {} };
  for (const k in OTHER) out[k] = fix(OTHER[k]);
  if (southpaw) { const t = out.slipL; out.slipL = out.slipR; out.slipR = t; }
  for (const k in PUNCH) { const d = PUNCH[k]; out.punch[k] = [0, 1].map(b => ({ wind: fix(low(d.wind, b)), hit: fix(low(d.hit, b)), max: d.max, off: [southpaw ? -d.off[0] : d.off[0], d.off[1], d.off[2]] })); }
  return out;
}
