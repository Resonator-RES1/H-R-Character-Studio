export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';
export type Direction = Direction4;
export type ViewOrientation = 'FRONT_34' | 'BACK_34';
export type ActiveViewFilter = 'ALL' | Direction4;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface EulerAngles {
  pitch: number; // X-axis tilt (degrees)
  yaw: number;   // Y-axis turn (degrees)
  roll: number;  // Z-axis lean (degrees)
}

export interface RigEulerGroups {
  headNeck: EulerAngles;
  torsoPelvis: EulerAngles;
  arms: EulerAngles; // Shared by left & right arms
  legs: EulerAngles; // Shared by left & right legs
}

export interface Iso25DProjection {
  x: number;
  y: number;
  depth: number;
  flipX: 1 | -1;
  isRearView: boolean;
}
export type StudioMode = 'CHARACTER' | 'POSE_RIG' | 'ANIMATE';
export type AnimPresetId = 'Idle' | 'Walk' | 'Sit' | 'Wave' | 'Sip';
export type LeftPanelTab = 'WARDROBE' | 'LAYERS';
export type InspectorTab = 'PROPORTIONS' | 'ORIENTATION' | 'POSES';
export type MobileTab = 'stage' | 'wardrobe' | 'inspector' | 'layers';

export type VectorPatternId =
  | 'flat_matte'
  | 'ribbed_knit'
  | 'striped_cotton'
  | 'woven_canvas'
  | 'soft_wool';

export type BoneSlotId =
  // Head Group (head_pivot)
  | 'slot_hair_back'
  | 'slot_head_base'
  | 'slot_face_features'
  | 'slot_hair_front'
  | 'slot_headwear'
  // Torso & Pelvis Groups (chest_pivot / pelvis_root)
  | 'slot_torso_base'
  | 'slot_top_garment'
  | 'slot_apron_overlay'
  | 'slot_bag_strap'
  // Far & Near Limb Groups (shoulder, elbow, wrist, hip, knee, ankle)
  | 'slot_far_sleeve_upper'
  | 'slot_far_sleeve_lower'
  | 'slot_far_hand_prop'
  | 'slot_far_leg_upper'
  | 'slot_far_leg_lower'
  | 'slot_far_shoe'
  | 'slot_near_sleeve_upper'
  | 'slot_near_sleeve_lower'
  | 'slot_near_hand_prop'
  | 'slot_near_leg_upper'
  | 'slot_near_leg_lower'
  | 'slot_near_shoe';

export type WardrobeCategoryId = 'HEAD_HAIR' | 'FACE' | 'OUTFIT' | 'LIMBS_SHOES' | 'PROPS';

export interface CharacterSkinSlotConfig {
  templateId: string;
  colorHex: string;
  patternId: VectorPatternId;
  scale: number;
}

export interface CharacterSkinState {
  inkHex: string;
  inkWidth: number;
  headScale: number; // Universal Puffy Biscuit Head Scale (0.85x - 1.15x)
  cheekPlushness: number; // Cheek Plushness micro-slider (0.0 - 1.0)
  slots: Record<BoneSlotId, CharacterSkinSlotConfig>;
}

export interface SkinTemplateDef {
  id: string;
  label: string;
  shortLabel: string;
  compatibleSlots: BoneSlotId[] | 'ALL';
  frontHref: string;
  backHref: string;
  defaultColorHex?: string;
  defaultPatternId?: VectorPatternId;
  /** Rule 3: Automatically hides HEAD_EAR in rear views (01 NE / 02 NW) when covered by medium or full back hair */
  coversRearEars?: boolean;
  /** Rule 3: Front side-lock SVG template draped at Z17 in front of shoulders (03 SE / 04 SW) while rear curtain sits at Z01 */
  frontSideLocksHref?: string;
  /** Rule 5: Outward horizontal prop clearance offset (px) applied in rear views (01 NE / 02 NW) */
  rearClearancePx?: number;
}

export interface QuickCafeCastPreset {
  id: string;
  label: string;
  subtitle: string;
  isCustom?: boolean;
  headScale: number;
  cheekPlushness: number;
  castBase: CastPresetId;
  slots: Partial<Record<BoneSlotId, CharacterSkinSlotConfig>>;
}

export interface CapturedPoseKeyframe {
  id: string;
  name: string;
  capturedAt: string;
  manualBoneAngles: Partial<Record<BoneId, number>>;
  postureParams: PostureRigConfig;
}

export type BoneId =
  | 'root'
  | 'pelvis_root'
  | 'chest_pivot'
  | 'neck_pivot'
  | 'head_pivot'
  | 'hairBackSpring'
  | 'apronSpring'
  | 'farShoulder'
  | 'farElbow'
  | 'farHand'
  | 'prop_socket'
  | 'nearShoulder'
  | 'nearElbow'
  | 'nearHand'
  | 'farHip'
  | 'farKnee'
  | 'farFoot'
  | 'farToe'
  | 'nearHip'
  | 'nearKnee'
  | 'nearFoot'
  | 'nearToe';

export type RenderSlotId =
  // T1: Baseline & Rig (01-06)
  | 'base_farArm'
  | 'base_farLeg'
  | 'base_torso'
  | 'base_nearLeg'
  | 'base_head'
  | 'base_nearArm'
  // T2: Face & Hair (07-09)
  | 'hairBack'
  | 'faceFeatures'
  | 'hairFront'
  // T3: Wardrobe (10-14)
  | 'wardrobe_farSleeve'
  | 'wardrobe_farLeg'
  | 'wardrobe_top'
  | 'wardrobe_nearLeg'
  | 'wardrobe_nearSleeve'
  // T4: Overhang (15-18)
  | 'outer_farSleeve'
  | 'outer_apron'
  | 'outer_coat'
  | 'outer_nearSleeve'
  // T5: Accessories (19-23)
  | 'acc_glasses'
  | 'acc_hat'
  | 'acc_gloves'
  | 'acc_satchel'
  | 'acc_prop';

export type LayerTierId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5';

export interface LayerManifestEntry {
  id: RenderSlotId;
  num: string;
  tier: LayerTierId;
  label: string;
  anchorBone: BoneId;
  sideTag?: 'FAR' | 'NEAR' | 'CENTER';
  linkedSlots?: BoneSlotId[];
}

export interface BoneDef {
  id: BoneId;
  label: string;
  parent: BoneId | null;
  restX: number;
  restY: number;
  restRotation: number;
  length: number;
  isSpring?: boolean;
  minDeg?: number;
  maxDeg?: number;
}

export interface LocalBonePose {
  dx?: number;
  dy?: number;
  rot?: number;
  scaleX?: number;
  scaleY?: number;
}

export interface WorldBoneTransform {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface SpringBoneState {
  angle: number;
  vel: number;
  prevParentX: number;
  prevParentY: number;
  initialized: boolean;
}

export type SpringRigRecord = Record<'hairBackSpring' | 'apronSpring', SpringBoneState>;

export interface ParametricRigConfig {
  headHeight: number;
  shoulderWidth: number;
  armLength: number;
  legLength: number;
  torsoTaper: number;
  heightRatio: number;
  pelvisWidth: number;
  armRestSplay: number;
  elbowBendBias: number;
  footToeOut: number;
  floorContactY: number;
  neckSink: number;
  limbThickness: number;
  torsoBellyDepth: number;
}

export type CastPresetId = 'STANDARD_21H' | 'GREYSCALE_MANNEQUIN';

export interface PostureRigConfig {
  wholeBodyTilt: number;
  chestLean: number;
  headTilt: number;
  faceParallax: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  bodyYaw: number;
  bodyPitch: number;
  bodyRoll: number;
  footYaw: number;
  eulerGroups: RigEulerGroups;
}

export interface LayerOffsetsConfig {
  hairBounce: number;
  apronSway: number;
  springStiffness: number;
  springDamping: number;
  apronOffset: number;
  propSocketX: number;
  propSocketY: number;
  propAutoLevel: boolean;
}

export interface BaselinePalette {
  ink: string;
  skin: string;
  skinShadow: string;
  jointFill: string;
  blush: string;
}

export interface SolvedDepthResult {
  ordered: RenderSlotId[];
  culled: Set<RenderSlotId>;
  rankMap: Record<RenderSlotId, number>;
  invertedLimbs: boolean;
}

export interface DraggableNodeSpec {
  id: string;
  label: string;
  boneForPosition: BoneId;
  tipOffsetX?: number;
  tipOffsetY?: number;
  targetRotateBone: BoneId;
  pivotBone: BoneId;
  upwardAim?: boolean;
  isPrimaryOrange?: boolean;
  isPropSocket?: boolean;
  isToePivot?: boolean;
}

export interface StudioUndoSnapshot {
  characterSkinState: CharacterSkinState;
  rigParams: ParametricRigConfig;
  postureParams: PostureRigConfig;
  layerOffsets: LayerOffsetsConfig;
  manualBoneAngles: Partial<Record<BoneId, number>>;
  castPreset: CastPresetId;
}

export interface DragFeedbackInfo {
  key: string;
  label: string;
  boneId: BoneId;
  angleDeg: number;
  isIk?: boolean;
}
