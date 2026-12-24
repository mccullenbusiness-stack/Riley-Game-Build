// Joint positions of the fighter model in its bind pose (metres, facing +z, left = +x, arms straight out to the sides).
// The body is the mannequin from Quaternius's Universal Animation Library (CC0).
const L = {
  hipL: [.089, .932, .001], knL: [.089, .532, -.001], anL: [.089, .104, -.036], toeL: [.089, .015, .113],
  shL: [.192, 1.441, -.065], elL: [.466, 1.441, -.07], haL: [.739, 1.441, -.065],
};
export const REST = { pelvis: [0, .95, -.03], head: [0, 1.69, .015] };
for (const k in L) { REST[k] = L[k]; REST[k.slice(0, -1) + 'R'] = [-L[k][0], L[k][1], L[k][2]]; }
export const PIVOT = { spine: [0, 1.051, -.016], chest: [0, 1.2, -.003], neck: [0, 1.488, -.011], head: [0, 1.569, .005] };
// Which way each limb folds in the bind pose, where the limb itself is straight and can't say.
export const BEND = { armL: [0, -1, 0], armR: [0, 1, 0], legL: [1, 0, 0], legR: [1, 0, 0] };
export const BONES = ['pelvis','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR'];
