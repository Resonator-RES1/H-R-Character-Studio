import type {
  AnimPresetId,
  ApronStyleId,
  BodyArchetypeId,
  BottomStyleId,
  CapsuleLayerId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  CastPresetGroupId,
  ColorMediumId,
  ColorPaletteCollection,
  ColorSwatchDef,
  Direction4,
  EyewearStyleId,
  FaceStyleId,
  FootwearStyleId,
  GarmentStyleId,
  HairBackStyleId,
  HairCrownStyleId,
  HairExtensionStyleId,
  HairFrontStyleId,
  HatStyleId,
  LayerGroupId,
  LayerManifestEntry,
  PropStyleId,
  ScarfOrBagStyleId,
  SleeveRule,
  StyleOptionDef,
  VectorPatternId,
  ViewOrientation,
  WardrobeCategoryId,
  WardrobeSlotId,
} from './types';

export const RIG_VERSION = 'style4-capsule-v1' as const;

/** Rule 2 — Uniform Ligne Claire warm espresso ink across body and all wardrobe pieces */
export const LIGNE_CLAIRE_INK = '#2B1B17' as const;

export const DIRECTIONS: Direction4[] = ['NE', 'NW', 'SE', 'SW'];

export const DIRECTION_META: Record<
  Direction4,
  {
    code: string;
    shortLabel: string;
    subtitle: string;
    orientation: ViewOrientation;
    mirror: boolean;
    headingVec: { x: number; y: number };
    accentHex: string;
  }
> = {
  NE: {
    code: '01 · NE',
    shortLabel: 'NE Back',
    subtitle: 'Rear-Right (Facing Away)',
    orientation: 'BACK_34',
    mirror: false,
    headingVec: { x: 0.88, y: -0.44 },
    accentHex: '#52B3A6',
  },
  NW: {
    code: '02 · NW',
    shortLabel: 'NW Back',
    subtitle: 'Rear-Left (Facing Away)',
    orientation: 'BACK_34',
    mirror: true,
    headingVec: { x: -0.88, y: -0.44 },
    accentHex: '#E3B261',
  },
  SE: {
    code: '03 · SE',
    shortLabel: 'SE Front',
    subtitle: 'Front-Right (Facing Forward)',
    orientation: 'FRONT_34',
    mirror: false,
    headingVec: { x: 0.88, y: 0.42 },
    accentHex: '#52B3A6',
  },
  SW: {
    code: '04 · SW',
    shortLabel: 'SW Front',
    subtitle: 'Front-Left (Facing Forward)',
    orientation: 'FRONT_34',
    mirror: true,
    headingVec: { x: -0.88, y: 0.42 },
    accentHex: '#E3B261',
  },
};

export const SIMULATION_ANIM_PRESETS: {
  id: AnimPresetId;
  shortLabel: string;
  desc: string;
}[] = [
  { id: 'Idle', shortLabel: 'Idle', desc: 'Cozy breathing squash & relaxed 5°–10° elbow rest' },
  { id: 'Walk Waddle', shortLabel: 'Walk Waddle', desc: 'Grounded stride with shoulder-driven arm swing' },
  { id: 'Hop Turn', shortLabel: 'Hop Turn', desc: 'Snappy 90° pivot micro-hop with landing squash' },
  { id: 'Carry Serve', shortLabel: 'Carry Serve', desc: 'Forward tray/mug carry with 45° elbow cradle' },
  { id: 'Wash Sink', shortLabel: 'Wash Sink', desc: 'Forward counter lean with 60°–75° scrub arc' },
  { id: 'Sit & Sip', shortLabel: 'Sit & Sip', desc: 'Seated cushion drop & cozy cup lift toward face' },
  { id: 'Break Rest', shortLabel: 'Break Rest', desc: 'Relaxed low-energy rest squash & slow breath' },
];

export const LAYER_GROUPS: { id: LayerGroupId; label: string }[] = [
  { id: 'BASE', label: 'Base & Grounding' },
  { id: 'BACKSTAGE', label: 'Backstage & Far Arm' },
  { id: 'TORSO', label: 'Torso & Garments' },
  { id: 'HEAD_HAIR', label: 'Head & Hair' },
  { id: 'FOREGROUND', label: 'Foreground & Main Props' },
];

/** Canonical 16-Layer Auto-Depth Stack (Spec 2.0) */
export const LAYER_MANIFEST: LayerManifestEntry[] = [
  {
    id: 'L01',
    label: 'Floor Contact Shadow',
    group: 'BASE',
    attachedNode: 'root',
    physicsHook: 'Inverse-scales with Y-Hop height inside 1×1 tile',
    frontZ: 1,
    backZ: 1,
  },
  {
    id: 'L02',
    label: 'Stub Feet & Footwear',
    group: 'BASE',
    attachedNode: 'root',
    physicsHook: 'Grounded at 0.00H; alternating walk stride',
    frontZ: 2,
    backZ: 2,
  },
  {
    id: 'L03',
    label: 'Back Hair',
    group: 'BACKSTAGE',
    attachedNode: 'headFace',
    physicsHook: 'Trailing shoulder drape across all 4 angles',
    frontZ: 3,
    backZ: 9,
  },
  {
    id: 'L04',
    label: 'Off-Hand Prop',
    group: 'BACKSTAGE',
    attachedNode: 'farHand',
    physicsHook: 'Bound to far arm L05 behind torso',
    frontZ: 4,
    backZ: 3,
  },
  {
    id: 'L05',
    label: 'Far Arm & Sleeve',
    group: 'BACKSTAGE',
    attachedNode: 'farElbow',
    physicsHook: 'Unified Bézier curve; inherits sleeve from L07b',
    frontZ: 5,
    backZ: 4,
  },
  {
    id: 'L06',
    label: 'Base Capsule Body',
    group: 'TORSO',
    attachedNode: 'bodyCom',
    physicsHook: 'Single-bean master clip mask + 2-tone cel shadow',
    frontZ: 6,
    backZ: 5,
  },
  {
    id: 'L07a',
    label: 'Lower Body Garment',
    group: 'TORSO',
    attachedNode: 'bodyCom',
    physicsHook: 'Clipped to L06; waist seam bleed & tuck swap with L07b',
    frontZ: 7,
    backZ: 6,
  },
  {
    id: 'L07b',
    label: 'Upper Body Garment',
    group: 'TORSO',
    attachedNode: 'bodyCom',
    physicsHook: 'Clipped to L06; collar-to-waist & sleeveRule on L05/L15',
    frontZ: 8,
    backZ: 7,
  },
  {
    id: 'L08',
    label: 'Apron Overlay',
    group: 'TORSO',
    attachedNode: 'chestCrossbar',
    physicsHook: 'Anchored to masterWaistSeam over L07a/L07b',
    frontZ: 9,
    backZ: 8,
  },
  {
    id: 'L09',
    label: 'Neckwear / Scarf',
    group: 'TORSO',
    attachedNode: 'chestCrossbar',
    physicsHook: 'Anchored to collarAnchor over L07b and L08 straps',
    frontZ: 10,
    backZ: 9,
  },
  {
    id: 'L10',
    label: 'Base Crown / Side Cap',
    group: 'HEAD_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'Full dome & temples; stays visible under headwear',
    frontZ: 10,
    backZ: 10,
  },
  {
    id: 'L11',
    label: 'Face & Eyewear',
    group: 'HEAD_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'SE/SW only; eyewear over live expressions',
    frontZ: 11,
    backZ: null,
  },
  {
    id: 'L12',
    label: 'Front Fringe / Bangs',
    group: 'HEAD_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'SE/SW only; overlaps brow line under hats',
    frontZ: 12,
    backZ: null,
  },
  {
    id: 'L13',
    label: 'Hair Extension',
    group: 'HEAD_HAIR',
    attachedNode: 'crownAnchor',
    physicsHook: 'Auto-hides automatically when L14 Headwear equipped',
    frontZ: 13,
    backZ: 11,
  },
  {
    id: 'L14',
    label: 'Headwear',
    group: 'HEAD_HAIR',
    attachedNode: 'crownAnchor',
    physicsHook: 'Crown socket over L10/L12; suppresses L13 only',
    frontZ: 14,
    backZ: 12,
  },
  {
    id: 'L15',
    label: 'Near Arm & Sleeve',
    group: 'FOREGROUND',
    attachedNode: 'nearElbow',
    physicsHook: 'Unified Bézier curve; inherits sleeve from L07b',
    frontZ: 15,
    backZ: 13,
  },
  {
    id: 'L16',
    label: 'Main-Hand Prop',
    group: 'FOREGROUND',
    attachedNode: 'nearHand',
    physicsHook: 'Bound to near arm L15 with auto-level lock',
    frontZ: 16,
    backZ: 14,
  },
];

export const LAYER_BY_ID: Record<CapsuleLayerId, LayerManifestEntry> = Object.fromEntries(
  LAYER_MANIFEST.map((entry) => [entry.id, entry])
) as Record<CapsuleLayerId, LayerManifestEntry>;

export const FRONT_AUTO_DEPTH_ORDER: CapsuleLayerId[] = [
  'L01',
  'L02',
  'L03',
  'L04',
  'L05',
  'L06',
  'L07a',
  'L07b',
  'L08',
  'L09',
  'L10',
  'L11',
  'L12',
  'L13',
  'L14',
  'L15',
  'L16',
];

/** Rear depth order keeps L08 crossed ties & L09 scarf crisp; L03/L10/L13/L14 cap the back head; L11/L12 culled */
export const BACK_AUTO_DEPTH_ORDER: CapsuleLayerId[] = [
  'L01',
  'L02',
  'L04',
  'L05',
  'L06',
  'L07a',
  'L07b',
  'L08',
  'L09',
  'L03',
  'L10',
  'L13',
  'L14',
  'L15',
  'L16',
];

/** Curated Roast & Glow Dye Swatch Palette (Rule 5) */
export const ROAST_AND_GLOW_SWATCHES: ColorSwatchDef[] = [
  { name: 'Espresso', hex: '#3B2621', code: 'RG01' },
  { name: 'Oat Cream', hex: '#F2E6D5', code: 'RG02' },
  { name: 'Terracotta', hex: '#C85A3A', code: 'RG03' },
  { name: 'Sage', hex: '#6F8F72', code: 'RG04' },
  { name: 'Mustard', hex: '#D9A13B', code: 'RG05' },
  { name: 'Slate', hex: '#4B636E', code: 'RG06' },
  { name: 'Cocoa', hex: '#7A5442', code: 'RG07' },
  { name: 'Berry', hex: '#9E4758', code: 'RG08' },
];

export const DEFAULT_PROPORTIONS: CapsuleProportionsConfig = {
  capsuleHeight: 1.3,
  capsuleWidth: 1.0,
  headScale: 1.0,
  cheekPlushness: 0.55,
  neckSink: 0,
  nubArmLength: 1.0,
  armRestSplay: 16,
  stubFeetScale: 1.0,
  stanceWidth: 1.0,
  faceParallax: 1.0,
};

export const DEFAULT_PHYSICS: CapsulePhysicsConfig = {
  springStiffness: 165,
  springDamping: 14,
  hairBounce: 1.0,
  apronSway: 1.0,
  waddleTilt: 1.0,
  hopBounce: 1.0,
  propSocketX: 0,
  propSocketY: 0,
  propAutoLevel: true,
};

export const DEFAULT_POSE: CapsulePoseConfig = {
  headLookX: 0,
  headLookY: 0,
  headTilt: 0,
  bodyRoll: 0,
  bodyPitch: 0,
  armSwing: 0,
  armReach: 0,
};

export const QUICK_POSE_PRESETS: { id: string; label: string; pose: CapsulePoseConfig }[] = [
  { id: 'center', label: 'Neutral', pose: { ...DEFAULT_POSE } },
  {
    id: 'greet',
    label: 'Greet',
    pose: { ...DEFAULT_POSE, headLookX: 0.35, headLookY: -0.15, headTilt: 7, armReach: 28, armSwing: 16 },
  },
  {
    id: 'serve',
    label: 'Serve',
    pose: { ...DEFAULT_POSE, bodyPitch: 6, armReach: 44, armSwing: 8, headLookX: 0.25 },
  },
  {
    id: 'peek',
    label: 'Peek',
    pose: { ...DEFAULT_POSE, bodyRoll: -10, headTilt: 11, headLookX: 0.6, headLookY: -0.1 },
  },
];

export const UNCLAD_WARDROBE: CapsuleWardrobeConfig = {
  bodyArchetype: 'classic_bean',
  colorMedium: 'felted_wool',
  woolBaseHex: '#F2E6D5',
  inkHex: LIGNE_CLAIRE_INK,
  inkWidth: 2.5,
  feetTintHex: '#E0CFBA',
  footwearStyle: 'none',
  footwearHex: '#7A5442',
  footwearAccentHex: '#F2E6D5',
  footwearPattern: 'flat_matte',
  garmentStyle: 'none',
  garmentHex: '#F2E6D5',
  garmentAccentHex: '#D9A13B',
  garmentPattern: 'flat_matte',
  bottomStyle: 'none',
  bottomHex: '#4B636E',
  bottomAccentHex: '#F2E6D5',
  bottomPattern: 'flat_matte',
  tucked: false,
  apronStyle: 'none',
  apronHex: '#C85A3A',
  apronAccentHex: '#3B2621',
  apronPattern: 'flat_matte',
  scarfOrBagStyle: 'none',
  scarfOrBagHex: '#C85A3A',
  scarfOrBagAccentHex: '#F2E6D5',
  hairCrownStyle: 'none',
  hairBackStyle: 'none',
  hairFrontStyle: 'none',
  hairExtensionStyle: 'none',
  hairHex: '#593A2B',
  hairAccentHex: '#7A5442',
  faceStyle: 'cozy_smile',
  eyewearStyle: 'none',
  eyewearHex: '#3B2621',
  eyewearAccentHex: '#D9A13B',
  hatStyle: 'none',
  hatHex: '#F2E6D5',
  hatAccentHex: '#7A5442',
  hatPattern: 'flat_matte',
  mainPropStyle: 'none',
  offHandPropStyle: 'none',
};

export const GARMENT_SLEEVE_RULES: Record<GarmentStyleId, SleeveRule> = {
  none: 'bare',
  knit_sweater: 'cuffed',
  cafe_shirt: 'short',
  open_cardigan: 'long',
  chore_jacket: 'cuffed',
};

export function resolveSleeveRule(garmentStyle: GarmentStyleId): SleeveRule {
  return GARMENT_SLEEVE_RULES[garmentStyle] ?? 'bare';
}

export const COLOR_MEDIUMS: {
  id: ColorMediumId;
  label: string;
  shortLabel: string;
  desc: string;
  swatchHex: string;
}[] = [
  {
    id: 'felted_wool',
    label: 'Ligne Claire Cel',
    shortLabel: 'Cel',
    desc: 'Flat base fills with crisp 2-tone cel shadows and uniform #2B1B17 ink',
    swatchHex: '#F2E6D5',
  },
  {
    id: 'pastel_chalk',
    label: 'Pastel Chalk',
    shortLabel: 'Pastel',
    desc: 'Powdery soft-tinted fills with lifted chalk highlights',
    swatchHex: '#EED6C4',
  },
  {
    id: 'watercolor',
    label: 'Watercolor Wash',
    shortLabel: 'Wash',
    desc: 'Warm luminous wash tints staying crisp inside ink bounds',
    swatchHex: '#DCE9E2',
  },
  {
    id: 'oil_painting',
    label: 'Warm Roast',
    shortLabel: 'Roast',
    desc: 'Deepened espresso-toasted pigment values',
    swatchHex: '#C85A3A',
  },
  {
    id: 'copic_marker',
    label: 'Crisp Marker',
    shortLabel: 'Marker',
    desc: 'Clean high-contrast drafting marker saturation',
    swatchHex: '#D9A13B',
  },
];

export const ARTIST_COLOR_PALETTES: ColorPaletteCollection[] = [
  {
    id: 'roast_and_glow',
    label: 'Roast & Glow',
    shortLabel: 'Roast & Glow',
    recommendedMedium: 'felted_wool',
    desc: 'Official 8-color Hearth & Roast Ligne Claire wardrobe dye palette',
    swatches: ROAST_AND_GLOW_SWATCHES,
  },
  {
    id: 'hearth_roast',
    label: 'Bakery & Tea Tints',
    shortLabel: 'Bakery',
    recommendedMedium: 'felted_wool',
    desc: 'Extended warm oat, cocoa, berry, and matcha café tints',
    swatches: [
      { name: 'Warm Cream', hex: '#F2E6D5' },
      { name: 'Latte Oat', hex: '#E6D2B8' },
      { name: 'Caramel', hex: '#C68C58' },
      { name: 'Terracotta', hex: '#C85A3A' },
      { name: 'Matcha Leaf', hex: '#6F8F72' },
      { name: 'Harbor Slate', hex: '#4B636E' },
      { name: 'Mulberry', hex: '#9E4758' },
      { name: 'Roast Ink', hex: '#3B2621' },
    ],
  },
  {
    id: 'earth_wool',
    label: 'Hair & Leather',
    shortLabel: 'Hair',
    recommendedMedium: 'felted_wool',
    desc: 'Natural coffee-bean hair, leather, and wool tones',
    swatches: [
      { name: 'Dark Roast', hex: '#3B2621' },
      { name: 'Chestnut', hex: '#593A2B' },
      { name: 'Cocoa', hex: '#7A5442' },
      { name: 'Cinnamon', hex: '#9E6846' },
      { name: 'Honey Flax', hex: '#C99B66' },
      { name: 'Mustard', hex: '#D9A13B' },
      { name: 'Ash Taupe', hex: '#8A7B70' },
      { name: 'Oat Milk', hex: '#EFE3D1' },
    ],
  },
];

export const WOOL_BASE_SWATCHES: { name: string; hex: string; feetHex: string }[] = [
  { name: 'Oat Cream', hex: '#F2E6D5', feetHex: '#DECDB6' },
  { name: 'Milk Foam', hex: '#F7F1E5', feetHex: '#E5DAC8' },
  { name: 'Warm Bisque', hex: '#EED8C0', feetHex: '#D8BDA0' },
  { name: 'Latte Tan', hex: '#DFC09C', feetHex: '#C5A27B' },
  { name: 'Honey Peach', hex: '#E8C5AA', feetHex: '#CFA688' },
  { name: 'Soft Cocoa', hex: '#BE9678', feetHex: '#9E765A' },
  { name: 'Toasted Almond', hex: '#A57B5E', feetHex: '#876045' },
  { name: 'Rich Espresso', hex: '#7A5442', feetHex: '#5E3E30' },
];

export const VECTOR_PATTERNS: StyleOptionDef<VectorPatternId>[] = [
  { id: 'flat_matte', label: 'Flat Cel', shortLabel: 'Flat', desc: 'Clean flat 2-tone Ligne Claire fill' },
  { id: 'felted_wool', label: 'Soft Wool', shortLabel: 'Wool', desc: 'Warm subtle woolen contour tone' },
  { id: 'ribbed_knit', label: 'Knit Ribs', shortLabel: 'Knit', desc: '3-mark vertical knit cuff ticks' },
  { id: 'striped_cotton', label: 'Cafe Stripe', shortLabel: 'Stripe', desc: 'Classic bistro cotton striping' },
  { id: 'woven_canvas', label: 'Canvas', shortLabel: 'Canvas', desc: 'Sturdy apron weave accents' },
];

// ── Section 5: Pruned Hand-Crafted Ligne Claire Starter Set ────────────────

export const HAIR_CROWN_STYLES: StyleOptionDef<HairCrownStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'short_crop', label: 'Short Crop', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
  { id: 'cozy_bob', label: 'Cozy Bob', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
  { id: 'curly_puff', label: 'Curly Puff', defaultColorHex: '#3B2621', defaultAccentHex: '#7A5442' },
  { id: 'wavy_shag', label: 'Wavy Shag', defaultColorHex: '#7A5442', defaultAccentHex: '#D9A13B' },
];

export const HAIR_FRONT_STYLES: StyleOptionDef<HairFrontStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'curtain_bangs', label: 'Curtain Bangs', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
  { id: 'blunt_fringe', label: 'Blunt Fringe', defaultColorHex: '#3B2621', defaultAccentHex: '#7A5442' },
  { id: 'side_swept', label: 'Side-Swept', defaultColorHex: '#7A5442', defaultAccentHex: '#D9A13B' },
  { id: 'wispy_part', label: 'Wispy Part', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
];

export const HAIR_BACK_STYLES: StyleOptionDef<HairBackStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'short_nape', label: 'Short Nape', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
  { id: 'shoulder_drape', label: 'Shoulder Drape', defaultColorHex: '#593A2B', defaultAccentHex: '#7A5442' },
  { id: 'long_flow', label: 'Long Flow', defaultColorHex: '#3B2621', defaultAccentHex: '#7A5442' },
  { id: 'low_ponytail', label: 'Low Ponytail', defaultColorHex: '#7A5442', defaultAccentHex: '#C85A3A' },
];

export const HAIR_EXTENSION_STYLES: StyleOptionDef<HairExtensionStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'top_messy_bun', label: 'Top Messy Bun', defaultColorHex: '#593A2B', defaultAccentHex: '#C85A3A' },
  { id: 'high_ponytail', label: 'High Ponytail', defaultColorHex: '#593A2B', defaultAccentHex: '#D9A13B' },
  { id: 'twin_puffs', label: 'Twin Puffs', defaultColorHex: '#3B2621', defaultAccentHex: '#9E4758' },
  { id: 'ahoge_tuft', label: 'Ahoge Tuft', defaultColorHex: '#7A5442', defaultAccentHex: '#7A5442' },
];

export const HAT_STYLES: StyleOptionDef<HatStyleId>[] = [
  { id: 'none', label: 'None' },
  {
    id: 'pom_beanie',
    label: 'Pom-Pom Beanie',
    defaultColorHex: '#F2E6D5',
    defaultAccentHex: '#7A5442',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'newsboy_cap',
    label: 'Barista Newsboy Cap',
    defaultColorHex: '#7A5442',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'bucket_hat',
    label: 'Canvas Bucket Hat',
    defaultColorHex: '#6F8F72',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'baker_beret',
    label: 'Baker Beret',
    defaultColorHex: '#C85A3A',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
];

export const FACE_STYLES: StyleOptionDef<FaceStyleId>[] = [
  { id: 'none', label: 'Blank' },
  { id: 'cozy_smile', label: 'Cozy Smile' },
  { id: 'happy_beam', label: 'Happy Beam' },
  { id: 'calm_focus', label: 'Calm Focus' },
  { id: 'sleepy_rest', label: 'Sleepy Rest' },
  { id: 'wink_cheer', label: 'Cheerful Wink' },
  { id: 'sip_o', label: 'Sip O-Mouth' },
  { id: 'blush_shy', label: 'Shy Blush' },
];

export const EYEWEAR_STYLES: StyleOptionDef<EyewearStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'round_wireframes', label: 'Round Wireframes', defaultColorHex: '#3B2621', defaultAccentHex: '#D9A13B' },
  { id: 'tortoiseshell_frames', label: 'Tortoiseshell Frames', defaultColorHex: '#7A5442', defaultAccentHex: '#D9A13B' },
  { id: 'half_rim_reading', label: 'Half-Rim Reading', defaultColorHex: '#4B636E', defaultAccentHex: '#F2E6D5' },
];

export const GARMENT_STYLES: StyleOptionDef<GarmentStyleId>[] = [
  { id: 'none', label: 'None', sleeveRule: 'bare' },
  {
    id: 'knit_sweater',
    label: 'Knit Crewneck Sweater',
    defaultColorHex: '#F2E6D5',
    defaultAccentHex: '#D9A13B',
    defaultPattern: 'flat_matte',
    sleeveRule: 'cuffed',
  },
  {
    id: 'cafe_shirt',
    label: 'Button-Up Café Shirt',
    defaultColorHex: '#F2E6D5',
    defaultAccentHex: '#4B636E',
    defaultPattern: 'flat_matte',
    sleeveRule: 'short',
  },
  {
    id: 'open_cardigan',
    label: 'Open Cozy Cardigan',
    defaultColorHex: '#6F8F72',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
    sleeveRule: 'long',
  },
  {
    id: 'chore_jacket',
    label: 'Canvas Chore Jacket',
    defaultColorHex: '#D9A13B',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
    sleeveRule: 'cuffed',
  },
];

export const BOTTOM_STYLES: StyleOptionDef<BottomStyleId>[] = [
  { id: 'none', label: 'None' },
  {
    id: 'straight_chinos',
    label: 'Straight Chinos',
    defaultColorHex: '#4B636E',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'rolled_denim',
    label: 'Rolled Denim Jeans',
    defaultColorHex: '#4B636E',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'pleated_skirt',
    label: 'Pleated Midi Skirt',
    defaultColorHex: '#9E4758',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'aline_mini_skirt',
    label: 'A-Line Wrap Skirt',
    defaultColorHex: '#D9A13B',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'cuffed_shorts',
    label: 'Cuffed Twill Shorts',
    defaultColorHex: '#7A5442',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'wide_culottes',
    label: 'Wide-Leg Culottes',
    defaultColorHex: '#6F8F72',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'cozy_joggers',
    label: 'Cozy Knit Joggers',
    defaultColorHex: '#3B2621',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'corduroy_trousers',
    label: 'Corduroy Trousers',
    defaultColorHex: '#C85A3A',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'overalls_skirt',
    label: 'Tiered Jumper Skirt',
    defaultColorHex: '#6F8F72',
    defaultAccentHex: '#D9A13B',
    defaultPattern: 'flat_matte',
  },
];

export const APRON_STYLES: StyleOptionDef<ApronStyleId>[] = [
  { id: 'none', label: 'None' },
  {
    id: 'full_bib_apron',
    label: 'Full Bib Apron',
    defaultColorHex: '#C85A3A',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'waist_bistro_apron',
    label: 'Waist Bistro Apron',
    defaultColorHex: '#4B636E',
    defaultAccentHex: '#F2E6D5',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'pinafore_cross_back',
    label: 'Pinafore Cross-Back',
    defaultColorHex: '#6F8F72',
    defaultAccentHex: '#D9A13B',
    defaultPattern: 'flat_matte',
  },
];

export const SCARF_BAG_STYLES: StyleOptionDef<ScarfOrBagStyleId>[] = [
  { id: 'none', label: 'None' },
  {
    id: 'chunky_knit_scarf',
    label: 'Chunky Knit Scarf',
    defaultColorHex: '#C85A3A',
    defaultAccentHex: '#F2E6D5',
  },
  {
    id: 'cafe_neckerchief',
    label: 'Café Neckerchief',
    defaultColorHex: '#9E4758',
    defaultAccentHex: '#F2E6D5',
  },
  {
    id: 'crossbody_satchel',
    label: 'Crossbody Satchel',
    defaultColorHex: '#7A5442',
    defaultAccentHex: '#D9A13B',
  },
];

export const FOOTWEAR_STYLES: StyleOptionDef<FootwearStyleId>[] = [
  { id: 'none', label: 'None (Bare)' },
  {
    id: 'bare_wool_nubs',
    label: 'Bare Wool Nubs',
    defaultColorHex: '#F2E6D5',
    defaultAccentHex: '#C85A3A',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'canvas_sneakers',
    label: 'Canvas Sneakers',
    defaultColorHex: '#F2E6D5',
    defaultAccentHex: '#4B636E',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'leather_loafers',
    label: 'Leather Loafers',
    defaultColorHex: '#7A5442',
    defaultAccentHex: '#3B2621',
    defaultPattern: 'flat_matte',
  },
  {
    id: 'cozy_ankle_boots',
    label: 'Cozy Ankle Boots',
    defaultColorHex: '#7A5442',
    defaultAccentHex: '#D9A13B',
    defaultPattern: 'flat_matte',
  },
];

export const PROP_STYLES: StyleOptionDef<PropStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'ceramic_latte_mug', label: 'Ceramic Latte Mug' },
  { id: 'wooden_serving_tray', label: 'Wooden Serving Tray' },
  { id: 'espresso_pitcher', label: 'Espresso Pitcher' },
  { id: 'paper_pastry_bag', label: 'Paper Pastry Bag' },
  { id: 'order_notepad', label: 'Order Notepad' },
];

// ── Preserved Body Archetypes (All 10 Intact) ──────────────────────────────

export interface BodyArchetypeDef {
  id: BodyArchetypeId;
  label: string;
  desc: string;
  proportions: CapsuleProportionsConfig;
}

export const BODY_ARCHETYPES: BodyArchetypeDef[] = [
  {
    id: 'classic_bean',
    label: 'Classic Bean',
    desc: 'Signature Hearth & Roast 1.30H mochi-bean capsule',
    proportions: { ...DEFAULT_PROPORTIONS },
  },
  {
    id: 'petite_mochi',
    label: 'Petite Mochi',
    desc: 'Sweet compact teardrop with plush rosy cheeks',
    proportions: {
      capsuleHeight: 1.18,
      capsuleWidth: 1.08,
      headScale: 1.06,
      cheekPlushness: 0.82,
      neckSink: 2,
      nubArmLength: 0.86,
      armRestSplay: 20,
      stubFeetScale: 0.94,
      stanceWidth: 1.04,
      faceParallax: 1.05,
    },
  },
  {
    id: 'tall_barista',
    label: 'Tall Barista',
    desc: 'Poised, slightly leaner café height',
    proportions: {
      capsuleHeight: 1.44,
      capsuleWidth: 0.92,
      headScale: 0.94,
      cheekPlushness: 0.42,
      neckSink: -2,
      nubArmLength: 1.14,
      armRestSplay: 14,
      stubFeetScale: 1.02,
      stanceWidth: 0.96,
      faceParallax: 1.0,
    },
  },
  {
    id: 'plush_round',
    label: 'Plush Round',
    desc: 'Generous, squishy marshmallow build',
    proportions: {
      capsuleHeight: 1.24,
      capsuleWidth: 1.22,
      headScale: 1.03,
      cheekPlushness: 0.92,
      neckSink: 1.5,
      nubArmLength: 0.92,
      armRestSplay: 22,
      stubFeetScale: 1.06,
      stanceWidth: 1.18,
      faceParallax: 1.08,
    },
  },
  {
    id: 'broad_baker',
    label: 'Broad Baker',
    desc: 'Sturdy, grounded dough-kneader stance',
    proportions: {
      capsuleHeight: 1.32,
      capsuleWidth: 1.16,
      headScale: 0.96,
      cheekPlushness: 0.62,
      neckSink: 0.5,
      nubArmLength: 1.1,
      armRestSplay: 19,
      stubFeetScale: 1.16,
      stanceWidth: 1.2,
      faceParallax: 0.95,
    },
  },
  {
    id: 'slim_commuter',
    label: 'Slim Commuter',
    desc: 'Sleek vertical silhouette for swift walks',
    proportions: {
      capsuleHeight: 1.38,
      capsuleWidth: 0.84,
      headScale: 0.93,
      cheekPlushness: 0.34,
      neckSink: -2.5,
      nubArmLength: 1.08,
      armRestSplay: 13,
      stubFeetScale: 0.92,
      stanceWidth: 0.88,
      faceParallax: 1.0,
    },
  },
  {
    id: 'pear_cozy',
    label: 'Pear Cozy',
    desc: 'Tapered crown with warm, rooted base',
    proportions: {
      capsuleHeight: 1.29,
      capsuleWidth: 1.12,
      headScale: 0.88,
      cheekPlushness: 0.68,
      neckSink: 1,
      nubArmLength: 0.98,
      armRestSplay: 21,
      stubFeetScale: 1.08,
      stanceWidth: 1.14,
      faceParallax: 0.96,
    },
  },
  {
    id: 'compact_sprite',
    label: 'Compact Sprite',
    desc: 'Tiny nimble frame with tucked nubs',
    proportions: {
      capsuleHeight: 1.15,
      capsuleWidth: 0.9,
      headScale: 1.05,
      cheekPlushness: 0.72,
      neckSink: 1.5,
      nubArmLength: 0.82,
      armRestSplay: 16,
      stubFeetScale: 0.84,
      stanceWidth: 0.92,
      faceParallax: 1.1,
    },
  },
  {
    id: 'big_head_chibi',
    label: 'Storybook Chibi',
    desc: 'Expressive oversized head for close-ups',
    proportions: {
      capsuleHeight: 1.21,
      capsuleWidth: 0.94,
      headScale: 1.15,
      cheekPlushness: 0.85,
      neckSink: 2.5,
      nubArmLength: 0.88,
      armRestSplay: 18,
      stubFeetScale: 0.96,
      stanceWidth: 0.98,
      faceParallax: 1.22,
    },
  },
  {
    id: 'athletic_roaster',
    label: 'Lively Roaster',
    desc: 'Upright, wide-reaching expressive rig',
    proportions: {
      capsuleHeight: 1.37,
      capsuleWidth: 1.04,
      headScale: 0.95,
      cheekPlushness: 0.4,
      neckSink: -1,
      nubArmLength: 1.22,
      armRestSplay: 17,
      stubFeetScale: 1.1,
      stanceWidth: 1.12,
      faceParallax: 1.02,
    },
  },
];

export const BODY_ARCHETYPE_BY_ID: Record<BodyArchetypeId, BodyArchetypeDef> = Object.fromEntries(
  BODY_ARCHETYPES.map((a) => [a.id, a])
) as Record<BodyArchetypeId, BodyArchetypeDef>;

export const BODY_ARCHETYPE_STYLES: StyleOptionDef[] = BODY_ARCHETYPES.map((a) => ({
  id: a.id,
  label: a.label,
}));

export const WARDROBE_CATEGORIES: {
  id: WardrobeCategoryId;
  label: string;
  slots: { id: WardrobeSlotId; label: string }[];
}[] = [
  {
    id: 'ARCHETYPE',
    label: 'Body',
    slots: [{ id: 'bodyArchetype', label: 'Body Archetype (L06)' }],
  },
  {
    id: 'HAIR',
    label: 'Hair',
    slots: [
      { id: 'hairCrown', label: 'Base Crown (L10)' },
      { id: 'hairFront', label: 'Front Fringe (L12)' },
      { id: 'hairBack', label: 'Back Hair (L03)' },
      { id: 'hairExtension', label: 'Hair Extension (L13)' },
    ],
  },
  {
    id: 'HEAD_ACC',
    label: 'Head Acc',
    slots: [
      { id: 'headwear', label: 'Headwear (L14)' },
      { id: 'eyewear', label: 'Eyewear (L11)' },
    ],
  },
  {
    id: 'FACE',
    label: 'Face',
    slots: [{ id: 'face', label: 'Expression (L11)' }],
  },
  {
    id: 'UPPER',
    label: 'Tops',
    slots: [{ id: 'garment', label: 'Upper Body (L07b)' }],
  },
  {
    id: 'LOWER',
    label: 'Bottoms',
    slots: [{ id: 'bottom', label: 'Lower Body (L07a)' }],
  },
  {
    id: 'BODY_ACC',
    label: 'Body Acc',
    slots: [
      { id: 'apron', label: 'Apron Overlay (L08)' },
      { id: 'scarfOrBag', label: 'Scarf / Satchel (L09)' },
    ],
  },
  {
    id: 'FOOTWEAR',
    label: 'Footwear',
    slots: [{ id: 'footwear', label: 'Shoes & Socks (L02)' }],
  },
  {
    id: 'BASE_NUBS',
    label: 'Base',
    slots: [
      { id: 'woolBase', label: 'Base Capsule Wool (L06)' },
      { id: 'feet', label: 'Stub Feet Tint (L02)' },
    ],
  },
  {
    id: 'PROPS',
    label: 'Props',
    slots: [
      { id: 'mainProp', label: 'Main-Hand Prop (L16)' },
      { id: 'offHandProp', label: 'Off-Hand Prop (L04)' },
    ],
  },
];

export const CAST_PRESET_GROUPS: { id: CastPresetGroupId; label: string }[] = [
  { id: 'staff', label: 'Café Staff' },
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'evening', label: 'Evening' },
  { id: 'rush_hour', label: 'Rush Hour' },
  { id: 'late_night', label: 'Late Night' },
  { id: 'blank', label: 'Blank' },
  { id: 'custom', label: 'Saved Looks' },
];

function mkCastPreset(
  id: string,
  label: string,
  subtitle: string,
  role: CapsuleRigPreset['role'],
  group: CastPresetGroupId,
  archetype: BodyArchetypeId,
  wardrobe: Partial<CapsuleWardrobeConfig>,
  propOverrides?: Partial<CapsuleProportionsConfig>
): CapsuleRigPreset {
  const archProps = BODY_ARCHETYPE_BY_ID[archetype]?.proportions ?? DEFAULT_PROPORTIONS;
  return {
    rigVersion: RIG_VERSION,
    id,
    label,
    subtitle,
    role,
    group,
    finish: 'FELTED_WOOL',
    proportions: { ...archProps, ...(propOverrides ?? {}) },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      bodyArchetype: archetype,
      ...wardrobe,
    },
  };
}

/** Hearth & Roast Cast Roster — 5 Staff, 15 Shift Patrons (3 per shift) + Bare Mochi Bean */
export const CAST_PRESETS: CapsuleRigPreset[] = [
  // ── 5 Café Workers ────────────────────────────────────────────────────────
  mkCastPreset(
    'staff_clara',
    'Clara',
    'Head Barista · Knit Sweater, Bib Apron & Beanie',
    'barista',
    'staff',
    'classic_bean',
    {
      woolBaseHex: '#F2E6D5',
      feetTintHex: '#DECDB6',
      garmentStyle: 'knit_sweater',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#E0D0BA',
      bottomStyle: 'straight_chinos',
      bottomHex: '#3B2621',
      bottomAccentHex: '#7A5442',
      apronStyle: 'full_bib_apron',
      apronHex: '#C85A3A',
      apronAccentHex: '#3B2621',
      hairCrownStyle: 'cozy_bob',
      hairFrontStyle: 'curtain_bangs',
      hairBackStyle: 'none',
      hairExtensionStyle: 'top_messy_bun',
      hairHex: '#593A2B',
      hairAccentHex: '#7A5442',
      faceStyle: 'cozy_smile',
      hatStyle: 'pom_beanie',
      hatHex: '#F2E6D5',
      hatAccentHex: '#D8C6AE',
      footwearStyle: 'leather_loafers',
      footwearHex: '#7A5442',
      footwearAccentHex: '#3B2621',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'staff_mateo',
    'Mateo',
    'Pour-Over Lead · Café Shirt, Pinafore & Tray',
    'barista',
    'staff',
    'tall_barista',
    {
      woolBaseHex: '#E8C5AA',
      feetTintHex: '#CFA688',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#6F8F72',
      bottomStyle: 'rolled_denim',
      bottomHex: '#4B636E',
      bottomAccentHex: '#F2E6D5',
      apronStyle: 'pinafore_cross_back',
      apronHex: '#6F8F72',
      apronAccentHex: '#D9A13B',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'short_nape',
      hairExtensionStyle: 'none',
      hairHex: '#3B2621',
      hairAccentHex: '#593A2B',
      faceStyle: 'happy_beam',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#6F8F72',
      mainPropStyle: 'wooden_serving_tray',
    }
  ),
  mkCastPreset(
    'staff_jules',
    'Jules',
    'Bakery Roaster · Chore Jacket, Bistro Apron & Cap',
    'barista',
    'staff',
    'broad_baker',
    {
      woolBaseHex: '#EED8C0',
      feetTintHex: '#D8BDA0',
      garmentStyle: 'chore_jacket',
      garmentHex: '#D9A13B',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'corduroy_trousers',
      bottomHex: '#7A5442',
      bottomAccentHex: '#3B2621',
      apronStyle: 'waist_bistro_apron',
      apronHex: '#4B636E',
      apronAccentHex: '#F2E6D5',
      hairCrownStyle: 'curly_puff',
      hairFrontStyle: 'blunt_fringe',
      hairBackStyle: 'short_nape',
      hairExtensionStyle: 'ahoge_tuft',
      hairHex: '#3B2621',
      hairAccentHex: '#7A5442',
      faceStyle: 'cozy_smile',
      hatStyle: 'newsboy_cap',
      hatHex: '#7A5442',
      hatAccentHex: '#3B2621',
      footwearStyle: 'cozy_ankle_boots',
      footwearHex: '#7A5442',
      footwearAccentHex: '#D9A13B',
      mainPropStyle: 'paper_pastry_bag',
    }
  ),
  mkCastPreset(
    'staff_nora',
    'Nora',
    'Shift Manager · Cardigan, Bib Apron & Notepad',
    'barista',
    'staff',
    'athletic_roaster',
    {
      woolBaseHex: '#DFC09C',
      feetTintHex: '#C5A27B',
      garmentStyle: 'open_cardigan',
      garmentHex: '#4B636E',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'pleated_skirt',
      bottomHex: '#3B2621',
      bottomAccentHex: '#D9A13B',
      apronStyle: 'full_bib_apron',
      apronHex: '#C85A3A',
      apronAccentHex: '#F2E6D5',
      hairCrownStyle: 'wavy_shag',
      hairFrontStyle: 'wispy_part',
      hairBackStyle: 'low_ponytail',
      hairExtensionStyle: 'none',
      hairHex: '#593A2B',
      hairAccentHex: '#9E6846',
      faceStyle: 'calm_focus',
      eyewearStyle: 'round_wireframes',
      eyewearHex: '#3B2621',
      eyewearAccentHex: '#D9A13B',
      footwearStyle: 'leather_loafers',
      footwearHex: '#3B2621',
      footwearAccentHex: '#D9A13B',
      mainPropStyle: 'order_notepad',
    }
  ),
  mkCastPreset(
    'staff_tobi',
    'Tobi',
    'Espresso Runner · Café Shirt, Shorts & Pitcher',
    'barista',
    'staff',
    'compact_sprite',
    {
      woolBaseHex: '#F7F1E5',
      feetTintHex: '#E5DAC8',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#C85A3A',
      bottomStyle: 'cuffed_shorts',
      bottomHex: '#7A5442',
      bottomAccentHex: '#F2E6D5',
      apronStyle: 'waist_bistro_apron',
      apronHex: '#6F8F72',
      apronAccentHex: '#F2E6D5',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'blunt_fringe',
      hairBackStyle: 'short_nape',
      hairExtensionStyle: 'ahoge_tuft',
      hairHex: '#7A5442',
      hairAccentHex: '#D9A13B',
      faceStyle: 'wink_cheer',
      hatStyle: 'baker_beret',
      hatHex: '#C85A3A',
      hatAccentHex: '#3B2621',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#C85A3A',
      mainPropStyle: 'espresso_pitcher',
    }
  ),

  // ── 3 Morning Patrons ─────────────────────────────────────────────────────
  mkCastPreset(
    'morning_iris',
    'Iris',
    'Morning · Early Walk · Knit Sweater & Pleated Skirt',
    'patron',
    'morning',
    'petite_mochi',
    {
      woolBaseHex: '#F7F1E5',
      feetTintHex: '#E5DAC8',
      garmentStyle: 'knit_sweater',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#C85A3A',
      bottomStyle: 'pleated_skirt',
      bottomHex: '#9E4758',
      bottomAccentHex: '#3B2621',
      scarfOrBagStyle: 'chunky_knit_scarf',
      scarfOrBagHex: '#C85A3A',
      scarfOrBagAccentHex: '#F2E6D5',
      hairCrownStyle: 'cozy_bob',
      hairFrontStyle: 'curtain_bangs',
      hairBackStyle: 'shoulder_drape',
      hairExtensionStyle: 'none',
      hairHex: '#9E6846',
      hairAccentHex: '#C99B66',
      faceStyle: 'happy_beam',
      footwearStyle: 'cozy_ankle_boots',
      footwearHex: '#7A5442',
      footwearAccentHex: '#F2E6D5',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'morning_arthur',
    'Arthur',
    'Morning · Paper Regular · Chore Jacket & Chinos',
    'patron',
    'morning',
    'broad_baker',
    {
      woolBaseHex: '#EED8C0',
      feetTintHex: '#D8BDA0',
      garmentStyle: 'chore_jacket',
      garmentHex: '#4B636E',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'straight_chinos',
      bottomHex: '#7A5442',
      bottomAccentHex: '#3B2621',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'short_nape',
      hairHex: '#8A7B70',
      hairAccentHex: '#EFE3D1',
      faceStyle: 'calm_focus',
      eyewearStyle: 'half_rim_reading',
      eyewearHex: '#3B2621',
      eyewearAccentHex: '#D9A13B',
      hatStyle: 'newsboy_cap',
      hatHex: '#7A5442',
      hatAccentHex: '#3B2621',
      footwearStyle: 'leather_loafers',
      footwearHex: '#3B2621',
      footwearAccentHex: '#7A5442',
      mainPropStyle: 'order_notepad',
    }
  ),
  mkCastPreset(
    'morning_mina',
    'Mina',
    'Morning · Sunrise Jogger · Joggers & Top Bun',
    'patron',
    'morning',
    'slim_commuter',
    {
      woolBaseHex: '#BE9678',
      feetTintHex: '#9E765A',
      garmentStyle: 'knit_sweater',
      garmentHex: '#6F8F72',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'cozy_joggers',
      bottomHex: '#3B2621',
      bottomAccentHex: '#F2E6D5',
      hairCrownStyle: 'curly_puff',
      hairFrontStyle: 'wispy_part',
      hairBackStyle: 'none',
      hairExtensionStyle: 'top_messy_bun',
      hairHex: '#3B2621',
      hairAccentHex: '#C85A3A',
      faceStyle: 'cozy_smile',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#D9A13B',
      mainPropStyle: 'paper_pastry_bag',
    }
  ),

  // ── 3 Midday Patrons ──────────────────────────────────────────────────────
  mkCastPreset(
    'midday_theo',
    'Theo',
    'Midday · Lunch Freelancer · Café Shirt & Denim',
    'patron',
    'midday',
    'tall_barista',
    {
      woolBaseHex: '#F2E6D5',
      feetTintHex: '#DECDB6',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#4B636E',
      bottomStyle: 'rolled_denim',
      bottomHex: '#4B636E',
      bottomAccentHex: '#F2E6D5',
      scarfOrBagStyle: 'crossbody_satchel',
      scarfOrBagHex: '#7A5442',
      scarfOrBagAccentHex: '#D9A13B',
      hairCrownStyle: 'wavy_shag',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'short_nape',
      hairHex: '#593A2B',
      hairAccentHex: '#7A5442',
      faceStyle: 'calm_focus',
      eyewearStyle: 'tortoiseshell_frames',
      eyewearHex: '#7A5442',
      eyewearAccentHex: '#D9A13B',
      footwearStyle: 'leather_loafers',
      footwearHex: '#7A5442',
      footwearAccentHex: '#3B2621',
      mainPropStyle: 'order_notepad',
      offHandPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'midday_hana',
    'Hana',
    'Midday · Patio Sketcher · Jumper Skirt & Beret',
    'patron',
    'midday',
    'pear_cozy',
    {
      woolBaseHex: '#EED8C0',
      feetTintHex: '#D8BDA0',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#6F8F72',
      bottomStyle: 'overalls_skirt',
      bottomHex: '#6F8F72',
      bottomAccentHex: '#D9A13B',
      scarfOrBagStyle: 'cafe_neckerchief',
      scarfOrBagHex: '#C85A3A',
      scarfOrBagAccentHex: '#F2E6D5',
      hairCrownStyle: 'cozy_bob',
      hairFrontStyle: 'blunt_fringe',
      hairBackStyle: 'shoulder_drape',
      hairHex: '#3B2621',
      hairAccentHex: '#593A2B',
      faceStyle: 'wink_cheer',
      hatStyle: 'baker_beret',
      hatHex: '#9E4758',
      hatAccentHex: '#3B2621',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#9E4758',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'midday_omar',
    'Omar',
    'Midday · Sun Break · Open Cardigan & Twill Shorts',
    'patron',
    'midday',
    'plush_round',
    {
      woolBaseHex: '#A57B5E',
      feetTintHex: '#876045',
      garmentStyle: 'open_cardigan',
      garmentHex: '#D9A13B',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'cuffed_shorts',
      bottomHex: '#4B636E',
      bottomAccentHex: '#F2E6D5',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'none',
      hairBackStyle: 'short_nape',
      hairHex: '#3B2621',
      hairAccentHex: '#593A2B',
      faceStyle: 'happy_beam',
      hatStyle: 'bucket_hat',
      hatHex: '#6F8F72',
      hatAccentHex: '#F2E6D5',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#4B636E',
      mainPropStyle: 'paper_pastry_bag',
    }
  ),

  // ── 3 Evening Patrons ─────────────────────────────────────────────────────
  mkCastPreset(
    'evening_elena',
    'Elena',
    'Evening · Window Reader · Cardigan & Wide Culottes',
    'patron',
    'evening',
    'classic_bean',
    {
      woolBaseHex: '#F2E6D5',
      feetTintHex: '#DECDB6',
      garmentStyle: 'open_cardigan',
      garmentHex: '#6F8F72',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'wide_culottes',
      bottomHex: '#3B2621',
      bottomAccentHex: '#F2E6D5',
      scarfOrBagStyle: 'chunky_knit_scarf',
      scarfOrBagHex: '#C85A3A',
      scarfOrBagAccentHex: '#F2E6D5',
      hairCrownStyle: 'wavy_shag',
      hairFrontStyle: 'wispy_part',
      hairBackStyle: 'long_flow',
      hairHex: '#593A2B',
      hairAccentHex: '#7A5442',
      faceStyle: 'calm_focus',
      eyewearStyle: 'round_wireframes',
      eyewearHex: '#3B2621',
      eyewearAccentHex: '#D9A13B',
      footwearStyle: 'leather_loafers',
      footwearHex: '#7A5442',
      footwearAccentHex: '#3B2621',
      mainPropStyle: 'order_notepad',
      offHandPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'evening_sam',
    'Sam',
    'Evening · Tea & Vinyl · Sweater & Corduroys',
    'patron',
    'evening',
    'athletic_roaster',
    {
      woolBaseHex: '#DFC09C',
      feetTintHex: '#C5A27B',
      garmentStyle: 'knit_sweater',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#6F8F72',
      bottomStyle: 'corduroy_trousers',
      bottomHex: '#C85A3A',
      bottomAccentHex: '#3B2621',
      scarfOrBagStyle: 'cafe_neckerchief',
      scarfOrBagHex: '#4B636E',
      scarfOrBagAccentHex: '#F2E6D5',
      hairCrownStyle: 'curly_puff',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'low_ponytail',
      hairHex: '#3B2621',
      hairAccentHex: '#7A5442',
      faceStyle: 'cozy_smile',
      footwearStyle: 'cozy_ankle_boots',
      footwearHex: '#3B2621',
      footwearAccentHex: '#D9A13B',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'evening_chloe',
    'Chloe',
    'Evening · Book Club · Wrap Skirt & Twin Puffs',
    'patron',
    'evening',
    'big_head_chibi',
    {
      woolBaseHex: '#E8C5AA',
      feetTintHex: '#CFA688',
      garmentStyle: 'knit_sweater',
      garmentHex: '#9E4758',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'aline_mini_skirt',
      bottomHex: '#D9A13B',
      bottomAccentHex: '#3B2621',
      hairCrownStyle: 'curly_puff',
      hairFrontStyle: 'blunt_fringe',
      hairBackStyle: 'none',
      hairExtensionStyle: 'twin_puffs',
      hairHex: '#3B2621',
      hairAccentHex: '#9E4758',
      faceStyle: 'blush_shy',
      footwearStyle: 'bare_wool_nubs',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#9E4758',
      mainPropStyle: 'paper_pastry_bag',
    }
  ),

  // ── 3 Rush Hour Patrons ───────────────────────────────────────────────────
  mkCastPreset(
    'rush_dev',
    'Dev',
    'Rush Hour · Train Commuter · Jacket & Satchel',
    'patron',
    'rush_hour',
    'slim_commuter',
    {
      woolBaseHex: '#A57B5E',
      feetTintHex: '#876045',
      garmentStyle: 'chore_jacket',
      garmentHex: '#3B2621',
      garmentAccentHex: '#D9A13B',
      bottomStyle: 'straight_chinos',
      bottomHex: '#4B636E',
      bottomAccentHex: '#3B2621',
      scarfOrBagStyle: 'crossbody_satchel',
      scarfOrBagHex: '#7A5442',
      scarfOrBagAccentHex: '#D9A13B',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'short_nape',
      hairHex: '#3B2621',
      hairAccentHex: '#593A2B',
      faceStyle: 'calm_focus',
      eyewearStyle: 'half_rim_reading',
      eyewearHex: '#4B636E',
      eyewearAccentHex: '#F2E6D5',
      footwearStyle: 'leather_loafers',
      footwearHex: '#3B2621',
      footwearAccentHex: '#7A5442',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'rush_priya',
    'Priya',
    'Rush Hour · Grab-and-Go · Sweater & High Ponytail',
    'patron',
    'rush_hour',
    'athletic_roaster',
    {
      woolBaseHex: '#BE9678',
      feetTintHex: '#9E765A',
      garmentStyle: 'knit_sweater',
      garmentHex: '#D9A13B',
      garmentAccentHex: '#3B2621',
      bottomStyle: 'rolled_denim',
      bottomHex: '#4B636E',
      bottomAccentHex: '#F2E6D5',
      scarfOrBagStyle: 'crossbody_satchel',
      scarfOrBagHex: '#3B2621',
      scarfOrBagAccentHex: '#C85A3A',
      hairCrownStyle: 'cozy_bob',
      hairFrontStyle: 'curtain_bangs',
      hairBackStyle: 'none',
      hairExtensionStyle: 'high_ponytail',
      hairHex: '#3B2621',
      hairAccentHex: '#D9A13B',
      faceStyle: 'cozy_smile',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#3B2621',
      mainPropStyle: 'paper_pastry_bag',
      offHandPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'rush_graham',
    'Graham',
    'Rush Hour · Double Shot Dash · Shirt & Joggers',
    'patron',
    'rush_hour',
    'broad_baker',
    {
      woolBaseHex: '#F2E6D5',
      feetTintHex: '#DECDB6',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#F2E6D5',
      garmentAccentHex: '#C85A3A',
      bottomStyle: 'cozy_joggers',
      bottomHex: '#4B636E',
      bottomAccentHex: '#F2E6D5',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'blunt_fringe',
      hairBackStyle: 'short_nape',
      hairHex: '#9E6846',
      hairAccentHex: '#C99B66',
      faceStyle: 'wink_cheer',
      hatStyle: 'newsboy_cap',
      hatHex: '#3B2621',
      hatAccentHex: '#D9A13B',
      footwearStyle: 'canvas_sneakers',
      footwearHex: '#F2E6D5',
      footwearAccentHex: '#C85A3A',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),

  // ── 3 Late Night / Closing Patrons ────────────────────────────────────────
  mkCastPreset(
    'night_ren',
    'Ren',
    'Late Night · Last Call Writer · Cardigan & Joggers',
    'patron',
    'late_night',
    'tall_barista',
    {
      woolBaseHex: '#F7F1E5',
      feetTintHex: '#E5DAC8',
      garmentStyle: 'open_cardigan',
      garmentHex: '#4B636E',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'cozy_joggers',
      bottomHex: '#3B2621',
      bottomAccentHex: '#7A5442',
      hairCrownStyle: 'wavy_shag',
      hairFrontStyle: 'wispy_part',
      hairBackStyle: 'long_flow',
      hairHex: '#3B2621',
      hairAccentHex: '#593A2B',
      faceStyle: 'sleepy_rest',
      eyewearStyle: 'half_rim_reading',
      eyewearHex: '#3B2621',
      eyewearAccentHex: '#F2E6D5',
      footwearStyle: 'bare_wool_nubs',
      footwearHex: '#EFE3D1',
      footwearAccentHex: '#4B636E',
      mainPropStyle: 'order_notepad',
    }
  ),
  mkCastPreset(
    'night_mabel',
    'Mabel',
    'Late Night · Closing Tea · Sweater & Culottes',
    'patron',
    'late_night',
    'plush_round',
    {
      woolBaseHex: '#EED8C0',
      feetTintHex: '#D8BDA0',
      garmentStyle: 'knit_sweater',
      garmentHex: '#9E4758',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'wide_culottes',
      bottomHex: '#3B2621',
      bottomAccentHex: '#9E4758',
      scarfOrBagStyle: 'chunky_knit_scarf',
      scarfOrBagHex: '#F2E6D5',
      scarfOrBagAccentHex: '#9E4758',
      hairCrownStyle: 'cozy_bob',
      hairFrontStyle: 'curtain_bangs',
      hairBackStyle: 'shoulder_drape',
      hairHex: '#8A7B70',
      hairAccentHex: '#EFE3D1',
      faceStyle: 'sip_o',
      footwearStyle: 'cozy_ankle_boots',
      footwearHex: '#7A5442',
      footwearAccentHex: '#F2E6D5',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),
  mkCastPreset(
    'night_kyle',
    'Kyle',
    'Late Night · Midnight Stroll · Jacket & Pom Beanie',
    'patron',
    'late_night',
    'compact_sprite',
    {
      woolBaseHex: '#DFC09C',
      feetTintHex: '#C5A27B',
      garmentStyle: 'chore_jacket',
      garmentHex: '#6F8F72',
      garmentAccentHex: '#F2E6D5',
      bottomStyle: 'rolled_denim',
      bottomHex: '#3B2621',
      bottomAccentHex: '#D9A13B',
      hairCrownStyle: 'short_crop',
      hairFrontStyle: 'side_swept',
      hairBackStyle: 'short_nape',
      hairHex: '#593A2B',
      hairAccentHex: '#7A5442',
      faceStyle: 'sleepy_rest',
      hatStyle: 'pom_beanie',
      hatHex: '#3B2621',
      hatAccentHex: '#D9A13B',
      footwearStyle: 'cozy_ankle_boots',
      footwearHex: '#3B2621',
      footwearAccentHex: '#7A5442',
      mainPropStyle: 'ceramic_latte_mug',
    }
  ),

  // ── Blank Baseline Mannequin ──────────────────────────────────────────────
  {
    rigVersion: RIG_VERSION,
    id: 'felted_mannequin',
    label: 'Bare Mochi Bean',
    subtitle: 'Unclad Baseline Capsule (1×1 × 2.50H)',
    role: 'mannequin',
    group: 'blank',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: { ...UNCLAD_WARDROBE },
  },
];

export const DEFAULT_PRESET: CapsuleRigPreset = CAST_PRESETS[0];

/** Safe wardrobe sanitizers so legacy localStorage/JSON presets hydrate cleanly to starter items */
export const VALID_GARMENT_IDS = new Set<string>(GARMENT_STYLES.map((s) => s.id));
export const VALID_BOTTOM_IDS = new Set<string>(BOTTOM_STYLES.map((s) => s.id));
export const VALID_APRON_IDS = new Set<string>(APRON_STYLES.map((s) => s.id));
export const VALID_SCARF_BAG_IDS = new Set<string>(SCARF_BAG_STYLES.map((s) => s.id));
export const VALID_HAIR_CROWN_IDS = new Set<string>(HAIR_CROWN_STYLES.map((s) => s.id));
export const VALID_HAIR_FRONT_IDS = new Set<string>(HAIR_FRONT_STYLES.map((s) => s.id));
export const VALID_HAIR_BACK_IDS = new Set<string>(HAIR_BACK_STYLES.map((s) => s.id));
export const VALID_HAIR_EXT_IDS = new Set<string>(HAIR_EXTENSION_STYLES.map((s) => s.id));
export const VALID_FACE_IDS = new Set<string>(FACE_STYLES.map((s) => s.id));
export const VALID_EYEWEAR_IDS = new Set<string>(EYEWEAR_STYLES.map((s) => s.id));
export const VALID_HAT_IDS = new Set<string>(HAT_STYLES.map((s) => s.id));
export const VALID_FOOTWEAR_IDS = new Set<string>(FOOTWEAR_STYLES.map((s) => s.id));
export const VALID_PROP_IDS = new Set<string>(PROP_STYLES.map((s) => s.id));
export const VALID_PATTERN_IDS = new Set<string>(VECTOR_PATTERNS.map((s) => s.id));

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHexColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val : fallback;
}

function sanitizeOptionalHexColor(val: unknown, fallback?: string): string | undefined {
  if (val === undefined || val === null) return fallback;
  return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val : fallback;
}

export function sanitizeWardrobeConfig(
  raw: Partial<CapsuleWardrobeConfig> | undefined | null
): CapsuleWardrobeConfig {
  const base = { ...UNCLAD_WARDROBE, ...(raw ?? {}) };
  const safeInkWidth =
    typeof base.inkWidth === 'number' && Number.isFinite(base.inkWidth)
      ? Math.max(0.5, Math.min(6, base.inkWidth))
      : UNCLAD_WARDROBE.inkWidth;

  return {
    ...base,
    inkHex: LIGNE_CLAIRE_INK,
    inkWidth: safeInkWidth,
    woolBaseHex: sanitizeHexColor(base.woolBaseHex, UNCLAD_WARDROBE.woolBaseHex),
    feetTintHex: sanitizeHexColor(base.feetTintHex, UNCLAD_WARDROBE.feetTintHex),
    footwearHex: sanitizeHexColor(base.footwearHex, UNCLAD_WARDROBE.footwearHex),
    footwearAccentHex: sanitizeOptionalHexColor(
      base.footwearAccentHex,
      UNCLAD_WARDROBE.footwearAccentHex
    ),
    garmentHex: sanitizeHexColor(base.garmentHex, UNCLAD_WARDROBE.garmentHex),
    garmentAccentHex: sanitizeOptionalHexColor(
      base.garmentAccentHex,
      UNCLAD_WARDROBE.garmentAccentHex
    ),
    bottomHex: sanitizeOptionalHexColor(base.bottomHex, UNCLAD_WARDROBE.bottomHex),
    bottomAccentHex: sanitizeOptionalHexColor(
      base.bottomAccentHex,
      UNCLAD_WARDROBE.bottomAccentHex
    ),
    apronHex: sanitizeHexColor(base.apronHex, UNCLAD_WARDROBE.apronHex),
    apronAccentHex: sanitizeOptionalHexColor(
      base.apronAccentHex,
      UNCLAD_WARDROBE.apronAccentHex
    ),
    scarfOrBagHex: sanitizeHexColor(base.scarfOrBagHex, UNCLAD_WARDROBE.scarfOrBagHex),
    scarfOrBagAccentHex: sanitizeOptionalHexColor(
      base.scarfOrBagAccentHex,
      UNCLAD_WARDROBE.scarfOrBagAccentHex
    ),
    hairHex: sanitizeHexColor(base.hairHex, UNCLAD_WARDROBE.hairHex),
    hairAccentHex: sanitizeOptionalHexColor(base.hairAccentHex, UNCLAD_WARDROBE.hairAccentHex),
    eyewearHex: sanitizeHexColor(base.eyewearHex, UNCLAD_WARDROBE.eyewearHex),
    eyewearAccentHex: sanitizeOptionalHexColor(
      base.eyewearAccentHex,
      UNCLAD_WARDROBE.eyewearAccentHex
    ),
    hatHex: sanitizeHexColor(base.hatHex, UNCLAD_WARDROBE.hatHex),
    hatAccentHex: sanitizeOptionalHexColor(base.hatAccentHex, UNCLAD_WARDROBE.hatAccentHex),
    garmentStyle: VALID_GARMENT_IDS.has(base.garmentStyle) ? base.garmentStyle : 'none',
    bottomStyle:
      base.bottomStyle && VALID_BOTTOM_IDS.has(base.bottomStyle) ? base.bottomStyle : 'none',
    apronStyle: VALID_APRON_IDS.has(base.apronStyle) ? base.apronStyle : 'none',
    scarfOrBagStyle: VALID_SCARF_BAG_IDS.has(base.scarfOrBagStyle) ? base.scarfOrBagStyle : 'none',
    hairCrownStyle:
      base.hairCrownStyle && VALID_HAIR_CROWN_IDS.has(base.hairCrownStyle)
        ? base.hairCrownStyle
        : 'none',
    hairFrontStyle: VALID_HAIR_FRONT_IDS.has(base.hairFrontStyle) ? base.hairFrontStyle : 'none',
    hairBackStyle: VALID_HAIR_BACK_IDS.has(base.hairBackStyle) ? base.hairBackStyle : 'none',
    hairExtensionStyle:
      base.hairExtensionStyle && VALID_HAIR_EXT_IDS.has(base.hairExtensionStyle)
        ? base.hairExtensionStyle
        : 'none',
    faceStyle: VALID_FACE_IDS.has(base.faceStyle) ? base.faceStyle : 'cozy_smile',
    eyewearStyle: VALID_EYEWEAR_IDS.has(base.eyewearStyle) ? base.eyewearStyle : 'none',
    hatStyle: VALID_HAT_IDS.has(base.hatStyle) ? base.hatStyle : 'none',
    footwearStyle: VALID_FOOTWEAR_IDS.has(base.footwearStyle) ? base.footwearStyle : 'none',
    mainPropStyle: VALID_PROP_IDS.has(base.mainPropStyle) ? base.mainPropStyle : 'none',
    offHandPropStyle: VALID_PROP_IDS.has(base.offHandPropStyle) ? base.offHandPropStyle : 'none',
    garmentPattern: VALID_PATTERN_IDS.has(base.garmentPattern) ? base.garmentPattern : 'flat_matte',
    bottomPattern:
      base.bottomPattern && VALID_PATTERN_IDS.has(base.bottomPattern)
        ? base.bottomPattern
        : 'flat_matte',
    tucked: Boolean(base.tucked),
    apronPattern: VALID_PATTERN_IDS.has(base.apronPattern) ? base.apronPattern : 'flat_matte',
    hatPattern: VALID_PATTERN_IDS.has(base.hatPattern) ? base.hatPattern : 'flat_matte',
    footwearPattern: VALID_PATTERN_IDS.has(base.footwearPattern) ? base.footwearPattern : 'flat_matte',
  };
}
