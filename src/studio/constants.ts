import type {
  AnimPresetId,
  ApronStyleId,
  CapsuleLayerId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  Direction4,
  EyewearStyleId,
  FaceStyleId,
  GarmentStyleId,
  HairBackStyleId,
  HairFrontStyleId,
  HatStyleId,
  LayerGroupId,
  LayerManifestEntry,
  PropStyleId,
  ScarfOrBagStyleId,
  StyleOptionDef,
  VectorPatternId,
  ViewOrientation,
  WardrobeCategoryId,
  WardrobeSlotId,
} from './types';

export const RIG_VERSION = 'style4-capsule-v1' as const;

export const DIRECTIONS: Direction4[] = ['NE', 'NW', 'SE', 'SW'];

export const DIRECTION_META: Record<
  Direction4,
  {
    code: string;
    shortLabel: string;
    subtitle: string;
    orientation: ViewOrientation;
    mirror: boolean;
    /** Isometric 2D screen heading direction (unit-ish vector) for the Head Orientation Arrow */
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
  { id: 'Idle', shortLabel: 'Idle', desc: 'Cozy breathing squash & soft idle sway' },
  { id: 'Walk Waddle', shortLabel: 'Walk Waddle', desc: 'Steady torso, expressive arm swing & lifted stride feet' },
  { id: 'Hop Turn', shortLabel: 'Hop Turn', desc: 'Snappy 90° pivot micro-hop with landing squash' },
  { id: 'Carry Serve', shortLabel: 'Carry Serve', desc: 'Forward tray/mug carry with auto-level lock' },
  { id: 'Wash Sink', shortLabel: 'Wash Sink', desc: 'Forward lean & rhythmic alternating scrub arc' },
  { id: 'Sit & Sip', shortLabel: 'Sit & Sip', desc: 'Seated cushion drop, foot tuck & cozy mug sip' },
  { id: 'Break Rest', shortLabel: 'Break Rest', desc: 'Relaxed low-energy rest squash & slow breath' },
];

export const LAYER_GROUPS: { id: LayerGroupId; label: string }[] = [
  { id: 'BASE', label: 'Base & Grounding' },
  { id: 'BODY', label: 'Capsule & Outfit' },
  { id: 'FACE_HAIR', label: 'Face, Hair & Headwear' },
  { id: 'PROPS', label: 'Foreground & Props' },
];

/** Consolidated 12-layer Style 4 manifest */
export const LAYER_MANIFEST: LayerManifestEntry[] = [
  {
    id: 'L01',
    label: 'Floor Shadow',
    group: 'BASE',
    attachedNode: 'root',
    physicsHook: 'Inverse-scales with Y-Hop height',
    frontZ: 1,
    backZ: 1,
  },
  {
    id: 'L02',
    label: 'Stub Feet (Pair)',
    group: 'BASE',
    attachedNode: 'root',
    physicsHook: 'Alternating pitter-patter bob; seated tuck',
    frontZ: 2,
    backZ: 2,
  },
  {
    id: 'L03',
    label: 'Hair Back',
    group: 'FACE_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'Hair Bounce spring lag',
    frontZ: 3,
    backZ: 10,
  },
  {
    id: 'L04',
    label: 'Far Nub Arm',
    group: 'BODY',
    attachedNode: 'chestCrossbar',
    physicsHook: 'Rest splay + opposite waddle swing',
    frontZ: 4,
    backZ: 3,
  },
  {
    id: 'L05',
    label: 'Base Capsule Body',
    group: 'BODY',
    attachedNode: 'bodyCom',
    physicsHook: 'Squash-and-stretch + waddle roll',
    frontZ: 5,
    backZ: 4,
  },
  {
    id: 'L06',
    label: 'Torso Garment',
    group: 'BODY',
    attachedNode: 'bodyCom',
    physicsHook: 'Conforms to capsule silhouette & squash',
    frontZ: 6,
    backZ: 5,
  },
  {
    id: 'L07',
    label: 'Apron / Scarf Overlay',
    group: 'BODY',
    attachedNode: 'chestCrossbar',
    physicsHook: 'Apron Sway spring; bib front / bow back',
    frontZ: 7,
    backZ: 7,
  },
  {
    id: 'L08',
    label: 'Facial Features & Eyewear',
    group: 'FACE_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'Face Parallax Depth + Look-At offset',
    frontZ: 8,
    backZ: null,
  },
  {
    id: 'L09',
    label: 'Hair Front / Fringe',
    group: 'FACE_HAIR',
    attachedNode: 'headFace',
    physicsHook: 'Subtle fringe spring bounce',
    frontZ: 9,
    backZ: null,
  },
  {
    id: 'L10',
    label: 'Headwear',
    group: 'FACE_HAIR',
    attachedNode: 'crownAnchor',
    physicsHook: 'Tip-lag bounce on hop landing',
    frontZ: 10,
    backZ: 11,
  },
  {
    id: 'L11',
    label: 'Near Nub Arm',
    group: 'PROPS',
    attachedNode: 'chestCrossbar',
    physicsHook: 'Reach/carry arc + idle splay',
    frontZ: 11,
    backZ: 8,
  },
  {
    id: 'L12',
    label: 'Held Props (Main & Off-Hand)',
    group: 'PROPS',
    attachedNode: 'nearHand',
    physicsHook: 'Prop Offset X/Y + Auto-Level Held Prop',
    frontZ: 12,
    backZ: 9,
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
  'L07',
  'L08',
  'L09',
  'L10',
  'L11',
  'L12',
];

export const BACK_AUTO_DEPTH_ORDER: CapsuleLayerId[] = [
  'L01',
  'L02',
  'L04',
  'L05',
  'L06',
  'L07',
  'L11',
  'L12',
  'L03',
  'L10',
];

export const DEFAULT_PROPORTIONS: CapsuleProportionsConfig = {
  capsuleHeight: 1.3,
  capsuleWidth: 1.0,
  headScale: 1.0,
  cheekPlushness: 0.55,
  neckSink: 0,
  nubArmLength: 1.0,
  armRestSplay: 20,
  stubFeetScale: 1.0,
  stanceWidth: 1.0,
  faceParallax: 1.0,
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

export const DEFAULT_PHYSICS: CapsulePhysicsConfig = {
  springStiffness: 96,
  springDamping: 9.2,
  hairBounce: 1.0,
  apronSway: 1.0,
  waddleTilt: 1.0,
  hopBounce: 1.0,
  propSocketX: 0,
  propSocketY: 0,
  propAutoLevel: true,
};

export const UNCLAD_WARDROBE: CapsuleWardrobeConfig = {
  woolBaseHex: '#EFE3D1',
  inkHex: '#3B281E',
  inkWidth: 2.3,
  feetTintHex: '#E5D5BF',
  garmentStyle: 'none',
  garmentHex: '#F4ECDF',
  garmentPattern: 'felted_wool',
  apronStyle: 'none',
  apronHex: '#C85A38',
  apronPattern: 'woven_canvas',
  scarfOrBagStyle: 'none',
  scarfOrBagHex: '#8E5B3E',
  hairBackStyle: 'none',
  hairFrontStyle: 'none',
  hairHex: '#5A3B2A',
  faceStyle: 'none',
  eyewearStyle: 'none',
  eyewearHex: '#3B281E',
  hatStyle: 'none',
  hatHex: '#E5D3B8',
  hatPattern: 'ribbed_knit',
  mainPropStyle: 'none',
  offHandPropStyle: 'none',
};

export const QUICK_POSE_PRESETS: {
  id: string;
  label: string;
  pose: CapsulePoseConfig;
}[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    pose: { ...DEFAULT_POSE },
  },
  {
    id: 'hero',
    label: 'Hero Turn',
    pose: {
      headLookX: 0.45,
      headLookY: -0.1,
      headTilt: 5,
      bodyRoll: -5,
      bodyPitch: 4,
      armSwing: 12,
      armReach: 16,
    },
  },
  {
    id: 'cozy',
    label: 'Cozy Tilt',
    pose: {
      headLookX: -0.25,
      headLookY: 0.15,
      headTilt: -10,
      bodyRoll: -8,
      bodyPitch: 5,
      armSwing: 8,
      armReach: 18,
    },
  },
  {
    id: 'peek',
    label: 'Peek Back',
    pose: {
      headLookX: -0.75,
      headLookY: -0.15,
      headTilt: 7,
      bodyRoll: 7,
      bodyPitch: -4,
      armSwing: -14,
      armReach: -6,
    },
  },
];

export const GARMENT_STYLES: StyleOptionDef<GarmentStyleId>[] = [
  { id: 'none', label: 'None (Bare Wool)' },
  { id: 'knit_sweater', label: 'Knit Sweater', defaultColorHex: '#F3EAE0', defaultPattern: 'ribbed_knit' },
  { id: 'cafe_shirt', label: 'Café Shirt', defaultColorHex: '#E4B15A', defaultPattern: 'striped_cotton' },
  { id: 'cardigan', label: 'Cozy Cardigan', defaultColorHex: '#6F8C76', defaultPattern: 'felted_wool' },
  { id: 'hoodie', label: 'Warm Hoodie', defaultColorHex: '#C85A38', defaultPattern: 'felted_wool' },
  { id: 'turtleneck', label: 'Espresso Knit', defaultColorHex: '#463733', defaultPattern: 'ribbed_knit' },
];

export const APRON_STYLES: StyleOptionDef<ApronStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'bib_apron', label: 'Bib Apron', defaultColorHex: '#C85A38', defaultPattern: 'woven_canvas' },
  { id: 'waist_apron', label: 'Waist Apron', defaultColorHex: '#4A3A34', defaultPattern: 'woven_canvas' },
];

export const SCARF_BAG_STYLES: StyleOptionDef<ScarfOrBagStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'knit_scarf', label: 'Knit Scarf', defaultColorHex: '#597C7F' },
  { id: 'crossbody_satchel', label: 'Crossbody Satchel', defaultColorHex: '#8A5636' },
];

export const HAIR_BACK_STYLES: StyleOptionDef<HairBackStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'soft_bob', label: 'Soft Bob' },
  { id: 'long_curtain', label: 'Long Curtain' },
  { id: 'low_buns', label: 'Twin Buns' },
  { id: 'fluffy_puff', label: 'Fluffy Puff' },
];

export const HAIR_FRONT_STYLES: StyleOptionDef<HairFrontStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'swoop_bangs', label: 'Swoop Bangs' },
  { id: 'parted_fringe', label: 'Parted Fringe' },
  { id: 'tuft_curl', label: 'Wool Tuft' },
  { id: 'neat_bangs', label: 'Neat Bangs' },
];

export const FACE_STYLES: StyleOptionDef<FaceStyleId>[] = [
  { id: 'none', label: 'Blank Mannequin' },
  { id: 'cozy_smile', label: 'Cozy Smile' },
  { id: 'happy_beam', label: 'Happy Beam' },
  { id: 'calm_focus', label: 'Calm Focus' },
  { id: 'sleepy_rest', label: 'Sleepy Rest' },
];

export const EYEWEAR_STYLES: StyleOptionDef<EyewearStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'round_glasses', label: 'Round Glasses', defaultColorHex: '#3B281E' },
  { id: 'half_rim', label: 'Half-Rim Frames', defaultColorHex: '#4A5D66' },
  { id: 'tea_shades', label: 'Warm Tea Shades', defaultColorHex: '#5A3A28' },
];

export const HAT_STYLES: StyleOptionDef<HatStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'pom_beanie', label: 'Pom-Pom Beanie', defaultColorHex: '#E5D3B8', defaultPattern: 'ribbed_knit' },
  { id: 'newsboy_cap', label: 'Newsboy Cap', defaultColorHex: '#B68356', defaultPattern: 'woven_canvas' },
  { id: 'cozy_beret', label: 'Felted Beret', defaultColorHex: '#7D4A5E', defaultPattern: 'felted_wool' },
  { id: 'barista_visor', label: 'Barista Cap', defaultColorHex: '#476A63', defaultPattern: 'woven_canvas' },
];

export const PROP_STYLES: StyleOptionDef<PropStyleId>[] = [
  { id: 'none', label: 'None' },
  { id: 'latte_mug', label: 'Latte Mug' },
  { id: 'cafe_tray', label: 'Café Tray' },
  { id: 'notebook', label: 'Notebook' },
  { id: 'pastry_bag', label: 'Pastry Bag' },
  { id: 'takeaway_cup', label: 'Takeaway Cup' },
];

export const VECTOR_PATTERNS: { id: VectorPatternId; label: string; shortLabel: string; desc: string }[] = [
  { id: 'felted_wool', label: 'Felted Wool', shortLabel: 'Felt', desc: 'Warm matte hand-felted fiber grain' },
  { id: 'flat_matte', label: 'Clean Matte', shortLabel: 'Matte', desc: 'Smooth flat vector finish' },
  { id: 'ribbed_knit', label: 'Ribbed Knit', shortLabel: 'Knit', desc: 'Vertical knit stitching' },
  { id: 'striped_cotton', label: 'Striped Cotton', shortLabel: 'Stripes', desc: 'Fine horizontal café weave' },
  { id: 'woven_canvas', label: 'Woven Canvas', shortLabel: 'Canvas', desc: 'Cross-hatched apron weave' },
];

export const WOOL_BASE_SWATCHES: { name: string; hex: string; feetHex: string }[] = [
  { name: 'Oat Cream', hex: '#EFE3D1', feetHex: '#E2D2BA' },
  { name: 'Warm Ivory', hex: '#F5EBDC', feetHex: '#E7DAC6' },
  { name: 'Honey Biscuit', hex: '#E3C39C', feetHex: '#D2AE84' },
  { name: 'Toasted Latte', hex: '#C79A73', feetHex: '#B2845E' },
  { name: 'Cocoa Wool', hex: '#94674B', feetHex: '#7E543A' },
  { name: 'Study Grey', hex: '#D6DADE', feetHex: '#C2C7CD' },
];

export const STUDIO_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Oat Cream', hex: '#F4ECDF' },
  { name: 'Beanie Sand', hex: '#E5D3B8' },
  { name: 'Ochre Gold', hex: '#D99B38' },
  { name: 'Caramel', hex: '#B68356' },
  { name: 'Chestnut', hex: '#6E4832' },
  { name: 'Dark Roast', hex: '#3E2B22' },
  { name: 'B1 Terracotta', hex: '#C85A38' },
  { name: 'Rust Clay', hex: '#A94B31' },
  { name: 'B2 Sage', hex: '#6E8B74' },
  { name: 'Pine Apron', hex: '#43645B' },
  { name: 'Drafting Teal', hex: '#52B3A6' },
  { name: 'Denim Slate', hex: '#4F657E' },
  { name: 'Charcoal Espresso', hex: '#463A36' },
  { name: 'Plum Berry', hex: '#7D4A5E' },
];

export const WARDROBE_CATEGORIES: {
  id: WardrobeCategoryId;
  label: string;
  slots: { id: WardrobeSlotId; label: string }[];
}[] = [
  {
    id: 'HAIR',
    label: 'Hair',
    slots: [
      { id: 'headwear', label: 'Headwear (L10)' },
      { id: 'hairFront', label: 'Front Fringe (L09)' },
      { id: 'hairBack', label: 'Back Hair (L03)' },
    ],
  },
  {
    id: 'FACE',
    label: 'Face',
    slots: [
      { id: 'face', label: 'Expression (L08)' },
      { id: 'eyewear', label: 'Eyewear (L08)' },
    ],
  },
  {
    id: 'OUTFIT',
    label: 'Outfit',
    slots: [
      { id: 'garment', label: 'Torso Garment (L06)' },
      { id: 'apron', label: 'Apron Overlay (L07)' },
      { id: 'scarfOrBag', label: 'Scarf / Satchel (L07)' },
    ],
  },
  {
    id: 'BASE_NUBS',
    label: 'Base & Nubs',
    slots: [
      { id: 'woolBase', label: 'Base Capsule Wool (L05)' },
      { id: 'feet', label: 'Stub Feet Tint (L02)' },
    ],
  },
  {
    id: 'PROPS',
    label: 'Props',
    slots: [
      { id: 'mainProp', label: 'Main Hand Prop (L12)' },
      { id: 'offHandProp', label: 'Off-Hand Prop (L12)' },
    ],
  },
];

/** Hearth & Roast Main-Game Cast Roster: B1–B3 Baristas, 4 Patron Archetypes, and Felted Mannequin */
export const CAST_PRESETS: CapsuleRigPreset[] = [
  {
    rigVersion: RIG_VERSION,
    id: 'b1_terracotta',
    label: 'B1 Terracotta',
    subtitle: 'Lead Barista · Bib Apron & Beanie',
    role: 'barista',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#EFE3D1',
      feetTintHex: '#E0CFBA',
      garmentStyle: 'none',
      apronStyle: 'bib_apron',
      apronHex: '#C26142',
      apronPattern: 'woven_canvas',
      hairBackStyle: 'none',
      hairFrontStyle: 'none',
      faceStyle: 'cozy_smile',
      hatStyle: 'pom_beanie',
      hatHex: '#E6D4BC',
      hatPattern: 'ribbed_knit',
      mainPropStyle: 'latte_mug',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'b2_sage',
    label: 'B2 Sage',
    subtitle: 'Pour-Over Barista · Sage Apron & Tray',
    role: 'barista',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, cheekPlushness: 0.62 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#F3E9DB',
      feetTintHex: '#DFD0BC',
      garmentStyle: 'knit_sweater',
      garmentHex: '#F4EDE2',
      garmentPattern: 'ribbed_knit',
      apronStyle: 'bib_apron',
      apronHex: '#5F7F6B',
      apronPattern: 'woven_canvas',
      hairBackStyle: 'soft_bob',
      hairFrontStyle: 'swoop_bangs',
      hairHex: '#634330',
      faceStyle: 'happy_beam',
      hatStyle: 'barista_visor',
      hatHex: '#43645B',
      hatPattern: 'woven_canvas',
      mainPropStyle: 'cafe_tray',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'b3_ochre',
    label: 'B3 Ochre',
    subtitle: 'Bakery Barista · Ochre Shirt & Pastry Bag',
    role: 'barista',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, capsuleWidth: 1.04 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#E8CDA9',
      feetTintHex: '#D4B690',
      garmentStyle: 'cafe_shirt',
      garmentHex: '#D99B38',
      garmentPattern: 'striped_cotton',
      apronStyle: 'waist_apron',
      apronHex: '#5B4033',
      apronPattern: 'woven_canvas',
      hairBackStyle: 'low_buns',
      hairFrontStyle: 'neat_bangs',
      hairHex: '#4A3123',
      faceStyle: 'cozy_smile',
      hatStyle: 'newsboy_cap',
      hatHex: '#B68356',
      hatPattern: 'woven_canvas',
      mainPropStyle: 'pastry_bag',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'patron_commuter',
    label: 'Commuter',
    subtitle: 'Morning Rush Patron · Hoodie & Cup',
    role: 'patron',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, capsuleHeight: 1.32 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#EFE3D1',
      feetTintHex: '#5C5450',
      garmentStyle: 'hoodie',
      garmentHex: '#C85A38',
      garmentPattern: 'felted_wool',
      scarfOrBagStyle: 'crossbody_satchel',
      scarfOrBagHex: '#8A5636',
      hairBackStyle: 'none',
      hairFrontStyle: 'tuft_curl',
      hairHex: '#563928',
      faceStyle: 'calm_focus',
      hatStyle: 'pom_beanie',
      hatHex: '#4F657E',
      hatPattern: 'ribbed_knit',
      mainPropStyle: 'takeaway_cup',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'patron_reader',
    label: 'Reader',
    subtitle: 'Window Seat Patron · Cardigan & Notebook',
    role: 'patron',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, headScale: 1.03, cheekPlushness: 0.6 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#F4EBDD',
      feetTintHex: '#6A4E3B',
      garmentStyle: 'cardigan',
      garmentHex: '#6E8B74',
      garmentPattern: 'felted_wool',
      scarfOrBagStyle: 'crossbody_satchel',
      scarfOrBagHex: '#7A4D31',
      hairBackStyle: 'long_curtain',
      hairFrontStyle: 'parted_fringe',
      hairHex: '#5A3A29',
      faceStyle: 'calm_focus',
      eyewearStyle: 'round_glasses',
      eyewearHex: '#3B281E',
      hatStyle: 'none',
      mainPropStyle: 'notebook',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'patron_social',
    label: 'Social Pair',
    subtitle: 'Afternoon Chat Patron · Beret & Mug',
    role: 'patron',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, capsuleWidth: 1.03, cheekPlushness: 0.7 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#E7C8A1',
      feetTintHex: '#845943',
      garmentStyle: 'knit_sweater',
      garmentHex: '#D59C68',
      garmentPattern: 'ribbed_knit',
      scarfOrBagStyle: 'knit_scarf',
      scarfOrBagHex: '#F2E7D6',
      hairBackStyle: 'fluffy_puff',
      hairFrontStyle: 'swoop_bangs',
      hairHex: '#4E3326',
      faceStyle: 'happy_beam',
      hatStyle: 'cozy_beret',
      hatHex: '#7D4A5E',
      hatPattern: 'felted_wool',
      mainPropStyle: 'latte_mug',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'patron_night_regular',
    label: 'Night Regular',
    subtitle: 'Late Roast Patron · Turtleneck & Scarf',
    role: 'patron',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS, capsuleHeight: 1.34, capsuleWidth: 0.96 },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: {
      ...UNCLAD_WARDROBE,
      woolBaseHex: '#EEDFCF',
      feetTintHex: '#3E332F',
      garmentStyle: 'turtleneck',
      garmentHex: '#463A36',
      garmentPattern: 'ribbed_knit',
      scarfOrBagStyle: 'knit_scarf',
      scarfOrBagHex: '#52777B',
      hairBackStyle: 'soft_bob',
      hairFrontStyle: 'parted_fringe',
      hairHex: '#2F2420',
      faceStyle: 'sleepy_rest',
      eyewearStyle: 'half_rim',
      eyewearHex: '#526570',
      hatStyle: 'none',
      mainPropStyle: 'latte_mug',
      offHandPropStyle: 'none',
    },
  },
  {
    rigVersion: RIG_VERSION,
    id: 'felted_mannequin',
    label: 'Felted Mannequin',
    subtitle: 'Unclad Style 4 Baseline Capsule',
    role: 'mannequin',
    finish: 'FELTED_WOOL',
    proportions: { ...DEFAULT_PROPORTIONS },
    physics: { ...DEFAULT_PHYSICS },
    pose: { ...DEFAULT_POSE },
    wardrobe: { ...UNCLAD_WARDROBE },
  },
];

export const DEFAULT_PRESET: CapsuleRigPreset = CAST_PRESETS[0];
