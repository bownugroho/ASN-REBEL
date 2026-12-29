import * as THREE from 'three';

export type AnimState = 'idle' | 'walk' | 'run' | 'turn' | 'jump' | 'interact' | 'ride';

/**
 * Full 18-joint humanoid skeletal hierarchy matching Mixamo / standard GLTF naming.
 * Forward axis inside character rig local space is +X (left = -Z, right = +Z, up = +Y).
 * To swap in an external GLTF/FBX rigged model, see `EXTERNAL_CHARACTER_HOOK` at the bottom of this file.
 */
export interface HumanoidSkeleton {
  root: THREE.Object3D;
  pelvis: THREE.Object3D;
  spine: THREE.Object3D;
  chest: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  leftShoulder: THREE.Object3D;
  leftUpperArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  leftHand: THREE.Object3D;
  rightShoulder: THREE.Object3D;
  rightUpperArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  rightHand: THREE.Object3D;
  leftHip: THREE.Object3D;
  leftThigh: THREE.Object3D;
  leftShin: THREE.Object3D;
  leftFoot: THREE.Object3D;
  rightHip: THREE.Object3D;
  rightThigh: THREE.Object3D;
  rightShin: THREE.Object3D;
  rightFoot: THREE.Object3D;
  /** Rest Y height of pelvis so procedural mocap clips preserve exact foot-to-ground contact */
  restPelvisY: number;
}

// Helper to build Quaternion track values from Euler angles (XYZ) around rig forward axis +X.
// Note: Since character faces +X and up is +Y, pitching legs/arms forward-backward is rotation around Z!
// Twisting torso/pelvis left-right is rotation around Y, lateral lean/weight shift is around X.
function eulerTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'XYZ');
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function posTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

/**
 * Generates a realistic mocap-style AnimationClip library calibrated to a skeleton's `restPelvisY`.
 * Clips are cached per rounded pelvis height (e.g. "0.86") so all characters share GPU/CPU clip buffers!
 */
const clipCache = new Map<string, Record<AnimState, THREE.AnimationClip>>();

export function getHumanoidAnimationClips(restPelvisY: number): Record<AnimState, THREE.AnimationClip> {
  const key = restPelvisY.toFixed(2);
  const existing = clipCache.get(key);
  if (existing) return existing;

  const pY = restPelvisY;

  // 1) IDLE: natural breathing, slight hip weight shift, micro head glance & relaxed elbows
  const idleTimes = [0, 0.9, 1.8, 2.7, 3.6];
  const idle = new THREE.AnimationClip('idle', 3.6, [
    posTrack('pelvis', idleTimes, [
      [0, pY, 0],
      [0, pY - 0.012, 0.018],
      [0, pY, 0],
      [0, pY - 0.01, -0.016],
      [0, pY, 0],
    ]),
    eulerTrack('pelvis', idleTimes, [
      [0.02, 0, 0],
      [-0.025, 0.03, 0],
      [0.0, 0, 0],
      [0.02, -0.03, 0],
      [0.02, 0, 0],
    ]),
    eulerTrack('spine', idleTimes, [
      [0, 0, 0.015],
      [0.02, -0.02, -0.012],
      [0, 0, 0.018],
      [-0.02, 0.02, -0.01],
      [0, 0, 0.015],
    ]),
    eulerTrack('chest', idleTimes, [
      [0, 0, 0.01],
      [0, 0.02, 0.035],
      [0, 0, 0.0],
      [0, -0.02, 0.03],
      [0, 0, 0.01],
    ]),
    eulerTrack('head', idleTimes, [
      [0, 0.0, 0.0],
      [0.02, 0.14, 0.02],
      [0, 0.02, -0.015],
      [-0.015, -0.11, 0.015],
      [0, 0.0, 0.0],
    ]),
    eulerTrack('leftUpperArm', idleTimes, [
      [0.07, 0, 0.03],
      [0.09, 0, 0.05],
      [0.07, 0, 0.01],
      [0.08, 0, -0.02],
      [0.07, 0, 0.03],
    ]),
    eulerTrack('rightUpperArm', idleTimes, [
      [-0.07, 0, -0.02],
      [-0.08, 0, -0.05],
      [-0.07, 0, 0.01],
      [-0.09, 0, 0.03],
      [-0.07, 0, -0.02],
    ]),
    eulerTrack('leftForearm', idleTimes, [
      [0, 0, 0.14],
      [0, 0, 0.19],
      [0, 0, 0.14],
      [0, 0, 0.17],
      [0, 0, 0.14],
    ]),
    eulerTrack('rightForearm', idleTimes, [
      [0, 0, 0.14],
      [0, 0, 0.17],
      [0, 0, 0.14],
      [0, 0, 0.20],
      [0, 0, 0.14],
    ]),
    eulerTrack('leftThigh', idleTimes, [
      [0, 0, 0.02],
      [0.02, 0, 0.04],
      [0, 0, 0.01],
      [-0.015, 0, -0.02],
      [0, 0, 0.02],
    ]),
    eulerTrack('rightThigh', idleTimes, [
      [0, 0, -0.02],
      [-0.015, 0, -0.01],
      [0, 0, -0.01],
      [0.02, 0, 0.04],
      [0, 0, -0.02],
    ]),
    eulerTrack('leftShin', idleTimes, [
      [0, 0, -0.03],
      [0, 0, -0.06],
      [0, 0, -0.02],
      [0, 0, -0.03],
      [0, 0, -0.03],
    ]),
    eulerTrack('rightShin', idleTimes, [
      [0, 0, -0.03],
      [0, 0, -0.03],
      [0, 0, -0.02],
      [0, 0, -0.06],
      [0, 0, -0.03],
    ]),
  ]);

  // 2) WALK: natural 1.0s mocap stride with pelvis/chest counter-twist, knee lift, heel-toe roll & grounded bounce
  const wN = 12;
  const wT: number[] = [];
  const wPelvPos: Array<[number, number, number]> = [];
  const wPelvRot: Array<[number, number, number]> = [];
  const wChestRot: Array<[number, number, number]> = [];
  const wHeadRot: Array<[number, number, number]> = [];
  const wLThigh: Array<[number, number, number]> = [];
  const wRThigh: Array<[number, number, number]> = [];
  const wLShin: Array<[number, number, number]> = [];
  const wRShin: Array<[number, number, number]> = [];
  const wLFoot: Array<[number, number, number]> = [];
  const wRFoot: Array<[number, number, number]> = [];
  const wLArm: Array<[number, number, number]> = [];
  const wRArm: Array<[number, number, number]> = [];
  const wLFore: Array<[number, number, number]> = [];
  const wRFore: Array<[number, number, number]> = [];

  for (let i = 0; i <= wN; i++) {
    const u = i / wN;
    const ph = u * Math.PI * 2;
    wT.push(u * 1.0);
    // Double-frequency vertical stride bob (lowest at double-support contact, highest at passing)
    const bob = -Math.abs(Math.sin(ph)) * 0.042 + 0.012;
    wPelvPos.push([0, pY + bob, Math.sin(ph) * 0.025]);
    wPelvRot.push([Math.sin(ph) * 0.045, Math.sin(ph) * 0.12, -0.03]);
    // Chest counter-rotates against pelvis for natural human locomotion
    wChestRot.push([-Math.sin(ph) * 0.03, -Math.sin(ph) * 0.14, -0.05]);
    wHeadRot.push([0, Math.sin(ph) * 0.03, 0.03]);

    const sL = Math.sin(ph);
    const sR = Math.sin(ph + Math.PI);
    // Forward leg swing (+Z brings thigh forward because rig faces +X)
    wLThigh.push([0, 0, sL * 0.52]);
    wRThigh.push([0, 0, sR * 0.52]);
    // Knee bends backward (-Z) mostly during swing lift
    const bendL = Math.max(0, Math.cos(ph)) * 0.58 + 0.08;
    const bendR = Math.max(0, Math.cos(ph + Math.PI)) * 0.58 + 0.08;
    wLShin.push([0, 0, -bendL]);
    wRShin.push([0, 0, -bendR]);
    // Heel-toe ankle articulation keeps feet rolling naturally onto the pavement
    wLFoot.push([0, 0, sL * -0.18 + bendL * 0.34]);
    wRFoot.push([0, 0, sR * -0.18 + bendR * 0.34]);

    // Opposite natural arm swing + forearm elbow carry
    wLArm.push([0.08, 0, -sL * 0.44]);
    wRArm.push([-0.08, 0, -sR * 0.44]);
    wLFore.push([0, 0, 0.24 + Math.max(0, -sL) * 0.38]);
    wRFore.push([0, 0, 0.24 + Math.max(0, -sR) * 0.38]);
  }
  const walk = new THREE.AnimationClip('walk', 1.0, [
    posTrack('pelvis', wT, wPelvPos),
    eulerTrack('pelvis', wT, wPelvRot),
    eulerTrack('chest', wT, wChestRot),
    eulerTrack('head', wT, wHeadRot),
    eulerTrack('leftThigh', wT, wLThigh),
    eulerTrack('rightThigh', wT, wRThigh),
    eulerTrack('leftShin', wT, wLShin),
    eulerTrack('rightShin', wT, wRShin),
    eulerTrack('leftFoot', wT, wLFoot),
    eulerTrack('rightFoot', wT, wRFoot),
    eulerTrack('leftUpperArm', wT, wLArm),
    eulerTrack('rightUpperArm', wT, wRArm),
    eulerTrack('leftForearm', wT, wLFore),
    eulerTrack('rightForearm', wT, wRFore),
  ]);

  // 3) RUN: athletic 0.68s cycle with forward lean, higher knee drive, strong arm pump & airborne spring
  const rT: number[] = [];
  const rPelvPos: Array<[number, number, number]> = [];
  const rPelvRot: Array<[number, number, number]> = [];
  const rChestRot: Array<[number, number, number]> = [];
  const rHeadRot: Array<[number, number, number]> = [];
  const rLThigh: Array<[number, number, number]> = [];
  const rRThigh: Array<[number, number, number]> = [];
  const rLShin: Array<[number, number, number]> = [];
  const rRShin: Array<[number, number, number]> = [];
  const rLFoot: Array<[number, number, number]> = [];
  const rRFoot: Array<[number, number, number]> = [];
  const rLArm: Array<[number, number, number]> = [];
  const rRArm: Array<[number, number, number]> = [];
  const rLFore: Array<[number, number, number]> = [];
  const rRFore: Array<[number, number, number]> = [];

  for (let i = 0; i <= wN; i++) {
    const u = i / wN;
    const ph = u * Math.PI * 2;
    rT.push(u * 0.68);
    const bounce = Math.sin(ph * 2) * 0.068 + 0.025;
    rPelvPos.push([0, pY + bounce, Math.sin(ph) * 0.032]);
    rPelvRot.push([Math.sin(ph) * 0.06, Math.sin(ph) * 0.18, -0.14]);
    rChestRot.push([-Math.sin(ph) * 0.05, -Math.sin(ph) * 0.22, -0.16]);
    rHeadRot.push([0, Math.sin(ph) * 0.05, 0.22]); // stabilize horizon gaze

    const sL = Math.sin(ph);
    const sR = Math.sin(ph + Math.PI);
    rLThigh.push([0, 0, sL * 0.88 + 0.12]);
    rRThigh.push([0, 0, sR * 0.88 + 0.12]);
    const bendL = Math.max(0.15, (Math.cos(ph) * 0.5 + 0.5) * 1.15);
    const bendR = Math.max(0.15, (Math.cos(ph + Math.PI) * 0.5 + 0.5) * 1.15);
    rLShin.push([0, 0, -bendL]);
    rRShin.push([0, 0, -bendR]);
    rLFoot.push([0, 0, bendL * 0.35 - 0.15]);
    rRFoot.push([0, 0, bendR * 0.35 - 0.15]);

    rLArm.push([0.12, 0, -sL * 0.86 + 0.08]);
    rRArm.push([-0.12, 0, -sR * 0.86 + 0.08]);
    rLFore.push([0, 0, 1.05 + Math.max(0, -sL) * 0.32]);
    rRFore.push([0, 0, 1.05 + Math.max(0, -sR) * 0.32]);
  }
  const run = new THREE.AnimationClip('run', 0.68, [
    posTrack('pelvis', rT, rPelvPos),
    eulerTrack('pelvis', rT, rPelvRot),
    eulerTrack('chest', rT, rChestRot),
    eulerTrack('head', rT, rHeadRot),
    eulerTrack('leftThigh', rT, rLThigh),
    eulerTrack('rightThigh', rT, rRThigh),
    eulerTrack('leftShin', rT, rLShin),
    eulerTrack('rightShin', rT, rRShin),
    eulerTrack('leftFoot', rT, rLFoot),
    eulerTrack('rightFoot', rT, rRFoot),
    eulerTrack('leftUpperArm', rT, rLArm),
    eulerTrack('rightUpperArm', rT, rRArm),
    eulerTrack('leftForearm', rT, rLFore),
    eulerTrack('rightForearm', rT, rRFore),
  ]);

  // 4) TURN IN PLACE: subtle stepping foot shift + shoulder twist
  const tTimes = [0, 0.2, 0.42, 0.6];
  const turn = new THREE.AnimationClip('turn', 0.6, [
    posTrack('pelvis', tTimes, [[0, pY, 0], [0, pY - 0.025, 0.02], [0, pY + 0.015, -0.01], [0, pY, 0]]),
    eulerTrack('chest', tTimes, [[0, 0, -0.02], [0, 0.22, -0.04], [0, -0.14, -0.02], [0, 0, -0.02]]),
    eulerTrack('leftThigh', tTimes, [[0, 0, 0], [0, 0, 0.24], [0, 0, -0.06], [0, 0, 0]]),
    eulerTrack('leftShin', tTimes, [[0, 0, 0], [0, 0, -0.35], [0, 0, -0.06], [0, 0, 0]]),
    eulerTrack('rightThigh', tTimes, [[0, 0, 0], [0, 0, -0.14], [0, 0, 0.18], [0, 0, 0]]),
    eulerTrack('rightShin', tTimes, [[0, 0, 0], [0, 0, -0.18], [0, 0, -0.28], [0, 0, 0]]),
    eulerTrack('leftUpperArm', tTimes, [[0.14, 0, 0.06], [0.22, 0, -0.12], [0.18, 0, 0.14], [0.14, 0, 0.06]]),
    eulerTrack('rightUpperArm', tTimes, [[-0.14, 0, -0.06], [-0.22, 0, 0.12], [-0.18, 0, -0.14], [-0.14, 0, -0.06]]),
  ]);

  // 5) JUMP: crouch anticipation -> launch stretch -> mid-air tuck -> landing absorption
  const jTimes = [0, 0.14, 0.34, 0.56, 0.72, 0.88];
  const jump = new THREE.AnimationClip('jump', 0.88, [
    posTrack('pelvis', jTimes, [
      [0, pY, 0],
      [0, pY - 0.18, 0],
      [0, pY + 0.06, 0],
      [0, pY - 0.04, 0],
      [0, pY - 0.16, 0],
      [0, pY, 0],
    ]),
    eulerTrack('chest', jTimes, [
      [0, 0, 0],
      [0, 0, -0.26],
      [0, 0, 0.08],
      [0, 0, -0.10],
      [0, 0, -0.24],
      [0, 0, 0],
    ]),
    eulerTrack('leftThigh', jTimes, [[0, 0, 0], [0, 0, 0.45], [0, 0, -0.12], [0, 0, 0.55], [0, 0, 0.42], [0, 0, 0]]),
    eulerTrack('rightThigh', jTimes, [[0, 0, 0], [0, 0, 0.45], [0, 0, 0.25], [0, 0, 0.48], [0, 0, 0.42], [0, 0, 0]]),
    eulerTrack('leftShin', jTimes, [[0, 0, 0], [0, 0, -0.78], [0, 0, -0.14], [0, 0, -0.95], [0, 0, -0.74], [0, 0, 0]]),
    eulerTrack('rightShin', jTimes, [[0, 0, 0], [0, 0, -0.78], [0, 0, -0.56], [0, 0, -0.82], [0, 0, -0.74], [0, 0, 0]]),
    eulerTrack('leftUpperArm', jTimes, [[0.1, 0, 0], [0.22, 0, -0.55], [0.35, 0, 1.35], [0.42, 0, 0.85], [0.28, 0, -0.22], [0.1, 0, 0]]),
    eulerTrack('rightUpperArm', jTimes, [[-0.1, 0, 0], [-0.22, 0, -0.55], [-0.35, 0, 1.35], [-0.42, 0, 0.85], [-0.28, 0, -0.22], [-0.1, 0, 0]]),
    eulerTrack('leftForearm', jTimes, [[0, 0, 0.14], [0, 0, 0.4], [0, 0, 0.25], [0, 0, 0.5], [0, 0, 0.35], [0, 0, 0.14]]),
    eulerTrack('rightForearm', jTimes, [[0, 0, 0.14], [0, 0, 0.4], [0, 0, 0.25], [0, 0, 0.5], [0, 0, 0.35], [0, 0, 0.14]]),
  ]);

  // 6) INTERACT: natural right-arm reach / tap / polite nod gesture
  const iTimes = [0, 0.22, 0.52, 0.80, 1.0];
  const interact = new THREE.AnimationClip('interact', 1.0, [
    eulerTrack('chest', iTimes, [[0, 0, 0], [0, 0.18, -0.10], [0, 0.24, -0.14], [0, 0.10, -0.06], [0, 0, 0]]),
    eulerTrack('head', iTimes, [[0, 0, 0], [0, -0.12, -0.12], [0, -0.14, -0.18], [0, -0.04, -0.06], [0, 0, 0]]),
    eulerTrack('rightUpperArm', iTimes, [[-0.08, 0, 0], [-0.18, 0, 1.12], [-0.14, 0, 1.32], [-0.12, 0, 0.72], [-0.08, 0, 0]]),
    eulerTrack('rightForearm', iTimes, [[0, 0, 0.14], [0, 0, 0.78], [0, 0, 0.52], [0, 0, 0.45], [0, 0, 0.14]]),
    eulerTrack('leftUpperArm', iTimes, [[0.08, 0, 0], [0.12, 0, -0.14], [0.12, 0, -0.16], [0.10, 0, -0.06], [0.08, 0, 0]]),
  ]);

  // 7) RIDE: seated motorcycle riding posture (lowered pelvis, slight forward lean, knees bent, hands reaching handlebars)
  const mTimes = [0, 0.8, 1.6];
  const ride = new THREE.AnimationClip('ride', 1.6, [
    posTrack('pelvis', mTimes, [
      [0, pY - 0.14, 0],
      [0, pY - 0.155, 0],
      [0, pY - 0.14, 0],
    ]),
    eulerTrack('pelvis', mTimes, [
      [0, 0, -0.10],
      [0, 0, -0.12],
      [0, 0, -0.10],
    ]),
    eulerTrack('chest', mTimes, [
      [0, 0, -0.22],
      [0, 0, -0.26],
      [0, 0, -0.22],
    ]),
    eulerTrack('head', mTimes, [
      [0, 0, 0.28],
      [0, 0.04, 0.30],
      [0, 0, 0.28],
    ]),
    eulerTrack('leftThigh', mTimes, [
      [0.24, 0, 1.05],
      [0.24, 0, 1.07],
      [0.24, 0, 1.05],
    ]),
    eulerTrack('rightThigh', mTimes, [
      [-0.24, 0, 1.05],
      [-0.24, 0, 1.07],
      [-0.24, 0, 1.05],
    ]),
    eulerTrack('leftShin', mTimes, [
      [0, 0, -1.25],
      [0, 0, -1.27],
      [0, 0, -1.25],
    ]),
    eulerTrack('rightShin', mTimes, [
      [0, 0, -1.25],
      [0, 0, -1.27],
      [0, 0, -1.25],
    ]),
    eulerTrack('leftFoot', mTimes, [
      [0, 0, 0.22],
      [0, 0, 0.22],
      [0, 0, 0.22],
    ]),
    eulerTrack('rightFoot', mTimes, [
      [0, 0, 0.22],
      [0, 0, 0.22],
      [0, 0, 0.22],
    ]),
    eulerTrack('leftUpperArm', mTimes, [
      [0.22, 0, 0.92],
      [0.22, 0, 0.95],
      [0.22, 0, 0.92],
    ]),
    eulerTrack('rightUpperArm', mTimes, [
      [-0.22, 0, 0.92],
      [-0.22, 0, 0.95],
      [-0.22, 0, 0.92],
    ]),
    eulerTrack('leftForearm', mTimes, [
      [0, 0, 0.56],
      [0, 0, 0.54],
      [0, 0, 0.56],
    ]),
    eulerTrack('rightForearm', mTimes, [
      [0, 0, 0.56],
      [0, 0, 0.54],
      [0, 0, 0.56],
    ]),
  ]);

  const set = { idle, walk, run, turn, jump, interact, ride };
  clipCache.set(key, set);
  return set;
}

/**
 * Lightweight skeletal animation controller wrapping `THREE.AnimationMixer`
 * with smooth velocity-based cross-fading between mocap-style states.
 */
export class CharacterAnimator {
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions: Record<AnimState, THREE.AnimationAction>;
  private activeState: AnimState = 'idle';
  private oneShotTimer = 0;

  constructor(root: THREE.Object3D, restPelvisY: number, startPhase = 0) {
    this.mixer = new THREE.AnimationMixer(root);
    const clips = getHumanoidAnimationClips(restPelvisY);

    this.actions = {
      idle: this.mixer.clipAction(clips.idle),
      walk: this.mixer.clipAction(clips.walk),
      run: this.mixer.clipAction(clips.run),
      turn: this.mixer.clipAction(clips.turn),
      jump: this.mixer.clipAction(clips.jump),
      interact: this.mixer.clipAction(clips.interact),
      ride: this.mixer.clipAction(clips.ride),
    };

    this.actions.jump.setLoop(THREE.LoopOnce, 1);
    this.actions.jump.clampWhenFinished = false;
    this.actions.interact.setLoop(THREE.LoopOnce, 1);
    this.actions.interact.clampWhenFinished = false;

    this.actions.idle.play();
    if (startPhase > 0) {
      this.actions.idle.time = startPhase % clips.idle.duration;
      this.actions.walk.time = startPhase % clips.walk.duration;
    }
    this.mixer.update(0);
  }

  public getState(): AnimState {
    return this.activeState;
  }

  public playOneShot(state: 'jump' | 'interact', fadeIn = 0.10): void {
    const next = this.actions[state];
    const prev = this.actions[this.activeState];
    if (prev && prev !== next) {
      prev.fadeOut(fadeIn);
    }
    next.reset();
    next.setEffectiveWeight(1.0);
    next.fadeIn(fadeIn);
    next.play();
    this.activeState = state;
    this.oneShotTimer = next.getClip().duration;
  }

  public setState(nextState: AnimState, fadeSec = 0.18, timeScale = 1.0): void {
    if (this.oneShotTimer > 0 && nextState !== 'jump' && nextState !== 'interact') {
      return;
    }
    if (this.activeState === nextState) {
      this.actions[nextState].timeScale = timeScale;
      return;
    }
    const prev = this.actions[this.activeState];
    const next = this.actions[nextState];
    next.reset();
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1.0);
    next.fadeIn(fadeSec);
    next.play();
    if (prev) prev.fadeOut(fadeSec);
    this.activeState = nextState;
  }

  public update(dt: number): void {
    if (this.oneShotTimer > 0) {
      this.oneShotTimer -= dt;
      if (this.oneShotTimer <= 0) {
        this.oneShotTimer = 0;
        const prev = this.actions[this.activeState];
        prev.fadeOut(0.16);
        const idle = this.actions.idle;
        idle.reset().fadeIn(0.16).play();
        this.activeState = 'idle';
      }
    }
    this.mixer.update(dt);
  }

  /**
   * Velocity-driven locomotion helper for players, remote players, and crowd NPCs.
   */
  public updateLocomotion(
    dt: number,
    speed: number,
    angularVel = 0,
    airborne = false
  ): void {
    if (airborne) {
      if (this.activeState !== 'jump') this.playOneShot('jump', 0.08);
    } else if (speed > 135) {
      this.setState('run', 0.16, THREE.MathUtils.clamp(speed / 190, 0.85, 1.38));
    } else if (speed > 14) {
      this.setState('walk', 0.18, THREE.MathUtils.clamp(speed / 82, 0.65, 1.35));
    } else if (Math.abs(angularVel) > 1.35) {
      this.setState('turn', 0.14, 1.0);
    } else {
      this.setState('idle', 0.22, 1.0);
    }
    this.update(dt);
  }

  /**
   * Seated motorcycle riding posture with gentle throttle/suspension sway.
   */
  public updateRiding(dt: number, speedRatio = 0): void {
    this.oneShotTimer = 0;
    this.setState('ride', 0.14, 0.8 + THREE.MathUtils.clamp(speedRatio, 0, 1) * 0.7);
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
  }
}

/**
 * === PLUG-IN HOOK FOR EXTERNAL GLTF/FBX RIGGED CHARACTERS & MOCAP CLIPS ===
 *
 * To swap the procedural rigged humanoid with a Mixamo / Blender `.glb` character:
 * 1. Place your rigged mesh in `public/assets/models/asn_character.glb`
 *    (containing clips named: `idle`, `walk`, `run`, `turn`, `jump`, `interact`,
 *    or separate `.glb`/`.fbx` mocap files loaded with `GLTFLoader` / `FBXLoader`).
 * 2. Import `GLTFLoader` from `'three/addons/loaders/GLTFLoader.js'` and load it:
 *    ```ts
 *    const loader = new GLTFLoader();
 *    loader.load('/assets/models/asn_character.glb', (gltf) => {
 *      const root = gltf.scene;
 *      const mixer = new THREE.AnimationMixer(root);
 *      // Map gltf.animations by name into CharacterAnimator.actions
 *    });
 *    ```
 * 3. Keep `root` facing +X with feet resting at local `y = 0` to match Indramayu world controls.
 * (No automatic fetch is issued at runtime so there are zero missing-file 404 errors.)
 */
export const EXTERNAL_CHARACTER_HOOK = {
  modelDir: 'public/assets/models/',
  expectedClips: ['idle', 'walk', 'run', 'turn', 'jump', 'interact'] as const,
  recommendedScaleMeters: 1.78,
  forwardAxis: '+X',
};
