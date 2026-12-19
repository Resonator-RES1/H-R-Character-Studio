export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';
export type ViewOrientation = 'FRONT_34' | 'BACK_34';
export type ActiveViewFilter = 'ALL' | Direction4;

export type MannequinFinishId = 'FELTED_WOOL' | 'GREYSCALE_STUDY';

export type AnimPresetId =
  | 'Idle'
  | 'Walk Waddle'
  | 'Hop Turn'
  | 'Carry Serve'
  | 'Wash Sink'
  | 'Sit & Sip'
  | 'Break Rest';

export type CapsuleNodeId =
  | 'root'
  | 'farFoot'
  | 'nearFoot'
  | 'bodyCom'
  | 'chestCrossbar'
  | 'farHand'
  | 'nearHand'
  | 'headFace'
  | 'crownAnchor';

export type CapsuleLayerId =
  | 'L01'
  | 'L02'
  | 'L03'
  | 'L04'
  | 'L05'
  | 'L06'
  | 'L07'
  | 'L08'
  | 'L09'
  | 'L10'
  | 'L11'
  | 'L12';

export type LayerGroupId = 'BASE' | 'BODY' | 'FACE_HAIR' | 'PROPS';

export type WardrobeCategoryId = 'HAIR' | 'FACE' | 'OUTFIT' | 'BASE_NUBS' | 'PROPS';

export type WardrobeSlotId =
  | 'hairBack'
  | 'hairFront'
  | 'headwear'
  | 'face'
  | 'eyewear'
  | 'garment'
  | 'apron'
  | 'scarfOrBag'
  | 'woolBase'
  | 'feet'
  | 'mainProp'
  | 'offHandProp';

export type VectorPatternId =
  | 'felted_wool'
  | 'flat_matte'
  | 'ribbed_knit'
  | 'striped_cotton'
  | 'woven_canvas';

export type GarmentStyleId = 'none' | 'knit_sweater' | 'cafe_shirt' | 'cardigan' | 'hoodie' | 'turtleneck';
export type ApronStyleId = 'none' | 'bib_apron' | 'waist_apron';
export type ScarfOrBagStyleId = 'none' | 'knit_scarf' | 'crossbody_satchel';
export type HairBackStyleId = 'none' | 'soft_bob' | 'long_curtain' | 'low_buns' | 'fluffy_puff';
export type HairFrontStyleId = 'none' | 'swoop_bangs' | 'parted_fringe' | 'tuft_curl' | 'neat_bangs';
export type FaceStyleId = 'none' | 'cozy_smile' | 'happy_beam' | 'calm_focus' | 'sleepy_rest';
export type EyewearStyleId = 'none' | 'round_glasses' | 'half_rim' | 'tea_shades';
export type HatStyleId = 'none' | 'pom_beanie' | 'newsboy_cap' | 'cozy_beret' | 'barista_visor';
export type PropStyleId = 'none' | 'latte_mug' | 'cafe_tray' | 'notebook' | 'pastry_bag' | 'takeaway_cup';

export interface CapsuleProportionsConfig {
  /** Compact capsule height ratio (1.15H - 1.45H, default 1.30H) */
  capsuleHeight: number;
  /** Capsule horizontal girth multiplier (0.82 - 1.24, default 1.00) */
  capsuleWidth: number;
  /** Upper dome / head capsule ratio (0.85 - 1.15, default 1.00) */
  headScale: number;
  /** Soft lower-cheek roundness on the teardrop face (0.0 - 1.0, default 0.55) */
  cheekPlushness: number;
  /** Blends upper head dome smoothly into lower capsule body (-4 to +4, default 0) */
  neckSink: number;
  /** Solid felted nub arm length multiplier (0.75 - 1.30, default 1.00) */
  nubArmLength: number;
  /** Resting outward arm splay angle in degrees (-14 to +26, default 8) */
  armRestSplay: number;
  /** Zero-joint stub feet scale multiplier (0.75 - 1.30, default 1.00) */
  stubFeetScale: number;
  /** Horizontal foot stance width multiplier (0.75 - 1.30, default 1.00) */
  stanceWidth: number;
  /** Face feature parallax depth multiplier (0.0 - 2.0, default 1.00) */
  faceParallax: number;
}

export interface CapsulePoseConfig {
  /** Horizontal look-at parallax offset (-1.0 to +1.0, maps to ±20% face shift) */
  headLookX: number;
  /** Vertical look-at parallax offset (-1.0 to +1.0, maps to ±20% face shift) */
  headLookY: number;
  /** Subtle head/face tilt in degrees (-18 to +18) */
  headTilt: number;
  /** Capsule body waddle roll Z in degrees (-18 to +18) */
  bodyRoll: number;
  /** Capsule body forward/back lean pitch X in degrees (-18 to +18) */
  bodyPitch: number;
  /** Synced alternating/shared arm swing in degrees (-45 to +45) */
  armSwing: number;
  /** Synced arm forward reach / carry arc in degrees (-25 to +55) */
  armReach: number;
}

export interface CapsulePhysicsConfig {
  springStiffness: number;
  springDamping: number;
  hairBounce: number;
  apronSway: number;
  /** Multiplier for procedural walk waddle roll (±12 deg base) */
  waddleTilt: number;
  /** Multiplier for procedural Y-hop & squash-stretch amplitude */
  hopBounce: number;
  propSocketX: number;
  propSocketY: number;
  propAutoLevel: boolean;
}

export interface CapsuleWardrobeConfig {
  woolBaseHex: string;
  inkHex: string;
  inkWidth: number;
  feetTintHex: string;
  garmentStyle: GarmentStyleId;
  garmentHex: string;
  garmentPattern: VectorPatternId;
  apronStyle: ApronStyleId;
  apronHex: string;
  apronPattern: VectorPatternId;
  scarfOrBagStyle: ScarfOrBagStyleId;
  scarfOrBagHex: string;
  hairBackStyle: HairBackStyleId;
  hairFrontStyle: HairFrontStyleId;
  hairHex: string;
  faceStyle: FaceStyleId;
  eyewearStyle: EyewearStyleId;
  eyewearHex: string;
  hatStyle: HatStyleId;
  hatHex: string;
  hatPattern: VectorPatternId;
  mainPropStyle: PropStyleId;
  offHandPropStyle: PropStyleId;
}

export interface CapsuleRigPreset {
  rigVersion: 'style4-capsule-v1';
  id: string;
  label: string;
  subtitle: string;
  role: 'barista' | 'patron' | 'mannequin' | 'custom';
  isCustom?: boolean;
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
}

export interface LayerManifestEntry {
  id: CapsuleLayerId;
  label: string;
  group: LayerGroupId;
  attachedNode: CapsuleNodeId;
  physicsHook: string;
  frontZ: number;
  backZ: number | null;
}

export interface SolvedCapsuleDepthResult {
  ordered: CapsuleLayerId[];
  culled: Set<CapsuleLayerId>;
  rankMap: Record<CapsuleLayerId, number | null>;
}

export interface NodeTransform2D {
  x: number;
  y: number;
  rotation: number; // radians
  scaleX: number;
  scaleY: number;
}

export interface LayerTransform2D {
  layerId: CapsuleLayerId;
  zIndex: number;
  visible: boolean;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface OrientationArrowVector {
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  angleRad: number;
}

export interface CapsuleSpringChannel {
  value: number;
  velocity: number;
}

export interface CapsuleSpringRigState {
  hairLag: CapsuleSpringChannel;
  apronLag: CapsuleSpringChannel;
  crownLag: CapsuleSpringChannel;
  hopTurn: CapsuleSpringChannel;
  initialized: boolean;
}

export interface CapsuleEvaluatedFrame {
  direction: Direction4;
  orientation: ViewOrientation;
  mirrorX: 1 | -1;
  animState: AnimPresetId;
  phase: number;
  isSitting: boolean;
  hopY: number;
  squashX: number;
  squashY: number;
  shadowScale: number;
  waddleRollRad: number;
  bodyPitchRad: number;
  faceParallaxX: number;
  faceParallaxY: number;
  hairLagRad: number;
  apronLagRad: number;
  crownLagY: number;
  crownLagRad: number;
  farFootBobY: number;
  nearFootBobY: number;
  footForwardTuckX: number;
  nodes: Record<CapsuleNodeId, NodeTransform2D>;
  layers: Record<CapsuleLayerId, LayerTransform2D>;
  drawOrder: CapsuleLayerId[];
  orientationArrow: OrientationArrowVector;
}

export interface CapturedPoseKeyframe {
  id: string;
  name: string;
  capturedAt: string;
  animPreset: AnimPresetId;
  pose: CapsulePoseConfig;
}

export interface StudioUndoSnapshot {
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
}

export interface DragFeedbackInfo {
  nodeId: CapsuleNodeId;
  label: string;
  readout: string;
}

export interface StyleOptionDef<T extends string = string> {
  id: T;
  label: string;
  defaultColorHex?: string;
  defaultPattern?: VectorPatternId;
}
