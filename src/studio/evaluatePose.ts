import type { EulerAngles, RigEulerGroups } from './types';

export type AnimState = 'idle' | 'walk' | 'sit' | 'sip';

export interface PoseOutput {
  rootOffsetY: number; // Vertical bounce or seat drop (in normalized H units)
  euler: {
    headNeck: { pitch: number; yaw: number; roll: number };
    torsoPelvis: { pitch: number; yaw: number; roll: number };
    arms: { pitch: number; yaw: number; roll: number };
    legs: { pitch: number; yaw: number; roll: number };
  };
  // Secondary joint articulation (keeps opposing limbs natural while preserving 4-group Euler sync)
  articulation: {
    nearArmSwing: number;
    farArmSwing: number;
    nearElbowBend: number;
    farElbowBend: number;
    nearLegStride: number;
    farLegStride: number;
    nearKneeBend: number;
    farKneeBend: number;
  };
}

/**
 * Evaluates procedural animation curves at elapsed time `t` (in seconds).
 * Compatible with 2.1H Floor-Lock proportions and SE/SW/NE/NW mirroring.
 */
export function evaluateProceduralPose(
  state: AnimState,
  t: number,
  legLengthScale = 0.9
): PoseOutput {
  // Base frequencies (rad/sec)
  const breath = Math.sin(t * 2.4);
  const breathLag = Math.sin(t * 2.4 - 0.45);
  const walkCycle = t * 7.5; // Crisp cozy chibi step cadence

  switch (state) {
    case 'idle':
      return {
        rootOffsetY: breath * -1.8,
        euler: {
          headNeck: {
            pitch: breathLag * 1.8,
            yaw: Math.sin(t * 0.9) * 4.0,
            roll: breathLag * 0.8,
          },
          torsoPelvis: { pitch: breath * 1.5, yaw: 0, roll: breath * 0.8 },
          arms: { pitch: breathLag * 2.0, yaw: 0, roll: 3.5 + breath * 1.0 },
          legs: { pitch: 0, yaw: 0, roll: 0 },
        },
        articulation: {
          nearArmSwing: breathLag * 2.0,
          farArmSwing: -breathLag * 1.5,
          nearElbowBend: 8 + breath * 2,
          farElbowBend: 8 + breath * 2,
          nearLegStride: 0,
          farLegStride: 0,
          nearKneeBend: 0,
          farKneeBend: 0,
        },
      };

    case 'walk': {
      const stride = Math.sin(walkCycle);
      const bounce = Math.abs(Math.cos(walkCycle)); // Double-peak bounce per full cycle
      // Knee bends only when that leg swings forward/up (clamped >= 0)
      const nearLift = Math.max(0, Math.sin(walkCycle + 0.4));
      const farLift = Math.max(0, -Math.sin(walkCycle + 0.4));

      return {
        rootOffsetY: -bounce * 4.5 * legLengthScale,
        euler: {
          headNeck: {
            pitch: -2.0 + bounce * 2.5,
            yaw: -stride * 3.0,
            roll: -stride * 1.8,
          },
          torsoPelvis: { pitch: 5.5, yaw: stride * 4.0, roll: stride * 3.2 },
          arms: { pitch: stride * 24.0, yaw: 0, roll: 4.5 },
          legs: { pitch: stride * 28.0 * legLengthScale, yaw: 0, roll: 0 },
        },
        articulation: {
          nearArmSwing: -stride * 24.0, // Counter-swings opposite near leg
          farArmSwing: stride * 24.0,
          nearElbowBend: 14 + Math.max(0, -stride) * 20,
          farElbowBend: 14 + Math.max(0, stride) * 20,
          nearLegStride: stride * 28.0 * legLengthScale,
          farLegStride: -stride * 28.0 * legLengthScale,
          nearKneeBend: nearLift * 42.0,
          farKneeBend: farLift * 42.0,
        },
      };
    }

    case 'sit':
      return {
        // Drops pelvis down to café chair height scaled by Leg Length slider
        rootOffsetY: 22.0 * legLengthScale + breath * -0.8,
        euler: {
          headNeck: {
            pitch: breathLag * 1.5,
            yaw: Math.sin(t * 0.7) * 7.5,
            roll: breathLag * 0.8,
          },
          torsoPelvis: { pitch: -2.0 + breath * 1.0, yaw: 0, roll: 0 },
          arms: { pitch: 32.0, yaw: 0, roll: 2.0 },
          legs: { pitch: 82.0, yaw: 0, roll: 0 },
        },
        articulation: {
          nearArmSwing: 32.0 + breathLag * 1.5,
          farArmSwing: 30.0 + breathLag * 1.5,
          nearElbowBend: 52.0,
          farElbowBend: 52.0,
          nearLegStride: 82.0,
          farLegStride: 80.0,
          nearKneeBend: -84.0, // Bends shin straight down from horizontal thigh
          farKneeBend: -84.0,
        },
      };

    case 'sip': {
      // Smooth 4-second loop: rest -> raise mug -> hold sip -> lower mug
      const sipWave = Math.max(0, Math.sin(t * 1.57));
      const sipEase = sipWave * sipWave * (3 - 2 * sipWave); // Smoothstep

      return {
        rootOffsetY: breath * -1.4,
        euler: {
          headNeck: {
            pitch: -11.0 * sipEase + breathLag * 1.2,
            yaw: 2.0 * sipEase,
            roll: -2.5 * sipEase,
          },
          torsoPelvis: { pitch: -1.5 * sipEase + breath * 1.2, yaw: 0, roll: 0 },
          arms: { pitch: 62.0 * sipEase, yaw: 0, roll: 3.5 },
          legs: { pitch: 0, yaw: 0, roll: 0 },
        },
        articulation: {
          nearArmSwing: 64.0 * sipEase + breathLag * 1.5,
          farArmSwing: breathLag * 1.5, // Off-hand stays relaxed at hip
          nearElbowBend: 12.0 + 86.0 * sipEase, // Brings PROP_SOCKET mug right to mouth height
          farElbowBend: 10.0,
          nearLegStride: 0,
          farLegStride: 0,
          nearKneeBend: 0,
          farKneeBend: 0,
        },
      };
    }
  }
}

export const ZERO_EULER: EulerAngles = { pitch: 0, yaw: 0, roll: 0 };

export const ZERO_EULER_GROUPS: RigEulerGroups = {
  headNeck: { pitch: 0, yaw: 0, roll: 0 },
  torsoPelvis: { pitch: 0, yaw: 0, roll: 0 },
  arms: { pitch: 0, yaw: 0, roll: 0 },
  legs: { pitch: 0, yaw: 0, roll: 0 },
};

function addEuler(a: EulerAngles, b: EulerAngles): EulerAngles {
  return {
    pitch: a.pitch + b.pitch,
    yaw: a.yaw + b.yaw,
    roll: a.roll + b.roll,
  };
}

function lerpEuler(a: EulerAngles, b: EulerAngles, t: number): EulerAngles {
  return {
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    yaw: a.yaw + (b.yaw - a.yaw) * t,
    roll: a.roll + (b.roll - a.roll) * t,
  };
}

/**
 * Adds live manual inspector Euler offsets on top of procedural animation Euler offsets.
 */
export function blendManualAndProceduralEuler(
  manual: RigEulerGroups,
  procedural?: RigEulerGroups | null
): RigEulerGroups {
  if (!procedural) return manual;
  return {
    headNeck: addEuler(manual.headNeck, procedural.headNeck),
    torsoPelvis: addEuler(manual.torsoPelvis, procedural.torsoPelvis),
    arms: addEuler(manual.arms, procedural.arms),
    legs: addEuler(manual.legs, procedural.legs),
  };
}

/**
 * Smoothly crossfades two Euler group records during animation preset transitions.
 */
export function blendEulerGroups(
  from: RigEulerGroups,
  to: RigEulerGroups,
  alpha: number
): RigEulerGroups {
  const s = alpha * alpha * (3 - 2 * alpha);
  return {
    headNeck: lerpEuler(from.headNeck, to.headNeck, s),
    torsoPelvis: lerpEuler(from.torsoPelvis, to.torsoPelvis, s),
    arms: lerpEuler(from.arms, to.arms, s),
    legs: lerpEuler(from.legs, to.legs, s),
  };
}
