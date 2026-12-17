import type {
  BaselinePalette,
  BoneDef,
  BoneId,
  BoneSlotId,
  CharacterSkinSlotConfig,
  CharacterSkinState,
  Direction4,
  DraggableNodeSpec,
  LayerManifestEntry,
  LayerOffsetsConfig,
  LayerTierId,
  ParametricRigConfig,
  PostureRigConfig,
  QuickCafeCastPreset,
  RenderSlotId,
  RigEulerGroups,
  SkinTemplateDef,
  VectorPatternId,
  ViewOrientation,
  WardrobeCategoryId,
} from './types';

export const DIRECTIONS: Direction4[] = ['NE', 'NW', 'SE', 'SW'];

export const DIRECTION_META: Record<
  Direction4,
  {
    code: string;
    shortLabel: string;
    orientation: ViewOrientation;
    mirror: boolean;
    subtitle: string;
    limbMapNote: string;
  }
> = {
  NE: {
    code: '01 · NE',
    shortLabel: 'NE Back',
    orientation: 'BACK_34',
    mirror: false,
    subtitle: 'Rear-Right (Facing Away)',
    limbMapNote: 'L = NEAR · R = FAR',
  },
  NW: {
    code: '02 · NW',
    shortLabel: 'NW Back',
    orientation: 'BACK_34',
    mirror: true,
    subtitle: 'Rear-Left (Facing Away)',
    limbMapNote: 'MIRRORED (R = NEAR · L = FAR)',
  },
  SE: {
    code: '03 · SE',
    shortLabel: 'SE Front',
    orientation: 'FRONT_34',
    mirror: false,
    subtitle: 'Front-Right (Facing Forward)',
    limbMapNote: 'L = NEAR · R = FAR',
  },
  SW: {
    code: '04 · SW',
    shortLabel: 'SW Front',
    orientation: 'FRONT_34',
    mirror: true,
    subtitle: 'Front-Left (Facing Forward)',
    limbMapNote: 'MIRRORED (R = NEAR · L = FAR)',
  },
};

export const DEFAULT_PALETTE: BaselinePalette = {
  ink: '#3B281E',
  skin: '#F4E7D8',
  skinShadow: '#E7D4BE',
  jointFill: '#DEC3A8',
  blush: '#EE9587',
};

export const STUDIO_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Warm Cream', hex: '#F7F1E5' },
  { name: 'Porcelain', hex: '#F4E7D8' },
  { name: 'Toasted Honey', hex: '#E3B261' },
  { name: 'Caramel', hex: '#B68152' },
  { name: 'Espresso', hex: '#5C3A21' },
  { name: 'Dark Roast', hex: '#3B281E' },
  { name: 'Terracotta', hex: '#C4512D' },
  { name: 'Rust Clay', hex: '#A44226' },
  { name: 'Sage Matcha', hex: '#6F8B63' },
  { name: 'Slate Teal', hex: '#2F4D4A' },
  { name: 'Drafting Teal', hex: '#4FB1A5' },
  { name: 'Denim Indigo', hex: '#445A73' },
  { name: 'Cocoa Bark', hex: '#6E5341' },
  { name: 'Plum Berry', hex: '#7A4656' },
];

export const VECTOR_PATTERNS: { id: VectorPatternId; label: string; desc: string }[] = [
  { id: 'flat_matte', label: 'Flat Matte', desc: 'Clean gouache cel fill' },
  { id: 'ribbed_knit', label: 'Ribbed Knit', desc: 'Vertical sweater ribbing' },
  { id: 'striped_cotton', label: 'Striped Cotton', desc: 'Crisp café shirting stripes' },
  { id: 'woven_canvas', label: 'Woven Canvas', desc: 'Crosshatch apron/bag weave' },
  { id: 'soft_wool', label: 'Soft Wool', desc: 'Cozy tweed & cap texture' },
];

export const LIMB_SYMMETRY_PAIRS: Partial<Record<BoneSlotId, BoneSlotId>> = {
  slot_far_sleeve_upper: 'slot_near_sleeve_upper',
  slot_near_sleeve_upper: 'slot_far_sleeve_upper',
  slot_far_sleeve_lower: 'slot_near_sleeve_lower',
  slot_near_sleeve_lower: 'slot_far_sleeve_lower',
  slot_far_leg_upper: 'slot_near_leg_upper',
  slot_near_leg_upper: 'slot_far_leg_upper',
  slot_far_leg_lower: 'slot_near_leg_lower',
  slot_near_leg_lower: 'slot_far_leg_lower',
  slot_far_shoe: 'slot_near_shoe',
  slot_near_shoe: 'slot_far_shoe',
};

export const WARDROBE_CATEGORIES: {
  id: WardrobeCategoryId;
  label: string;
  slots: { id: BoneSlotId; label: string; anchorBone: BoneId; symSupported?: boolean }[];
}[] = [
  {
    id: 'HEAD_HAIR',
    label: 'Hair & Hats',
    slots: [
      { id: 'slot_hair_front', label: 'Front Fringe', anchorBone: 'head_pivot' },
      { id: 'slot_hair_back', label: 'Back Hair', anchorBone: 'hairBackSpring' },
      { id: 'slot_headwear', label: 'Headwear', anchorBone: 'head_pivot' },
      { id: 'slot_head_base', label: 'Skin & Head', anchorBone: 'head_pivot' },
    ],
  },
  {
    id: 'FACE',
    label: 'Face',
    slots: [{ id: 'slot_face_features', label: 'Expression & Glasses', anchorBone: 'head_pivot' }],
  },
  {
    id: 'OUTFIT',
    label: 'Tops & Aprons',
    slots: [
      { id: 'slot_top_garment', label: 'Torso Top', anchorBone: 'chest_pivot' },
      { id: 'slot_apron_overlay', label: 'Apron Overlay', anchorBone: 'apronSpring' },
      { id: 'slot_bag_strap', label: 'Bag & Strap', anchorBone: 'chest_pivot' },
      { id: 'slot_torso_base', label: 'Base Body', anchorBone: 'chest_pivot' },
    ],
  },
  {
    id: 'LIMBS_SHOES',
    label: 'Limbs & Shoes',
    slots: [
      { id: 'slot_near_sleeve_upper', label: 'Upper Sleeve (Near)', anchorBone: 'nearShoulder', symSupported: true },
      { id: 'slot_near_sleeve_lower', label: 'Forearm Cuff (Near)', anchorBone: 'nearElbow', symSupported: true },
      { id: 'slot_near_leg_upper', label: 'Trouser Thigh (Near)', anchorBone: 'nearHip', symSupported: true },
      { id: 'slot_near_leg_lower', label: 'Trouser Hem (Near)', anchorBone: 'nearKnee', symSupported: true },
      { id: 'slot_near_shoe', label: 'Footwear (Near)', anchorBone: 'nearFoot', symSupported: true },
      { id: 'slot_far_sleeve_upper', label: 'Upper Sleeve (Far)', anchorBone: 'farShoulder', symSupported: true },
      { id: 'slot_far_sleeve_lower', label: 'Forearm Cuff (Far)', anchorBone: 'farElbow', symSupported: true },
      { id: 'slot_far_leg_upper', label: 'Trouser Thigh (Far)', anchorBone: 'farHip', symSupported: true },
      { id: 'slot_far_leg_lower', label: 'Trouser Hem (Far)', anchorBone: 'farKnee', symSupported: true },
      { id: 'slot_far_shoe', label: 'Footwear (Far)', anchorBone: 'farFoot', symSupported: true },
    ],
  },
  {
    id: 'PROPS',
    label: 'Props',
    slots: [
      { id: 'slot_far_hand_prop', label: 'Main Hand Prop', anchorBone: 'prop_socket' },
      { id: 'slot_near_hand_prop', label: 'Off-Hand Prop', anchorBone: 'nearHand' },
    ],
  },
];

export const BONE_ATTACHMENT_GROUPS: {
  groupLabel: string;
  parentBone: string;
  slots: { id: BoneSlotId; label: string; anchorBone: BoneId; isBase?: boolean }[];
}[] = [
  {
    groupLabel: 'Head Group',
    parentBone: 'head_pivot',
    slots: [
      { id: 'slot_hair_back', label: 'slot_hair_back', anchorBone: 'hairBackSpring' },
      { id: 'slot_head_base', label: 'slot_head_base', anchorBone: 'head_pivot', isBase: true },
      { id: 'slot_face_features', label: 'slot_face_features', anchorBone: 'head_pivot' },
      { id: 'slot_hair_front', label: 'slot_hair_front', anchorBone: 'head_pivot' },
      { id: 'slot_headwear', label: 'slot_headwear', anchorBone: 'head_pivot' },
    ],
  },
  {
    groupLabel: 'Torso & Pelvis Groups',
    parentBone: 'chest_pivot / pelvis_root',
    slots: [
      { id: 'slot_torso_base', label: 'slot_torso_base', anchorBone: 'chest_pivot', isBase: true },
      { id: 'slot_top_garment', label: 'slot_top_garment', anchorBone: 'chest_pivot' },
      { id: 'slot_apron_overlay', label: 'slot_apron_overlay', anchorBone: 'apronSpring' },
      { id: 'slot_bag_strap', label: 'slot_bag_strap', anchorBone: 'chest_pivot' },
    ],
  },
  {
    groupLabel: 'Far Limb Group',
    parentBone: 'farShoulder → farToe',
    slots: [
      { id: 'slot_far_sleeve_upper', label: 'slot_far_sleeve_upper', anchorBone: 'farShoulder' },
      { id: 'slot_far_sleeve_lower', label: 'slot_far_sleeve_lower', anchorBone: 'farElbow' },
      { id: 'slot_far_hand_prop', label: 'slot_far_hand_prop', anchorBone: 'prop_socket' },
      { id: 'slot_far_leg_upper', label: 'slot_far_leg_upper', anchorBone: 'farHip' },
      { id: 'slot_far_leg_lower', label: 'slot_far_leg_lower', anchorBone: 'farKnee' },
      { id: 'slot_far_shoe', label: 'slot_far_shoe', anchorBone: 'farFoot' },
    ],
  },
  {
    groupLabel: 'Near Limb Group',
    parentBone: 'nearShoulder → nearToe',
    slots: [
      { id: 'slot_near_sleeve_upper', label: 'slot_near_sleeve_upper', anchorBone: 'nearShoulder' },
      { id: 'slot_near_sleeve_lower', label: 'slot_near_sleeve_lower', anchorBone: 'nearElbow' },
      { id: 'slot_near_hand_prop', label: 'slot_near_hand_prop', anchorBone: 'nearHand' },
      { id: 'slot_near_leg_upper', label: 'slot_near_leg_upper', anchorBone: 'nearHip' },
      { id: 'slot_near_leg_lower', label: 'slot_near_leg_lower', anchorBone: 'nearKnee' },
      { id: 'slot_near_shoe', label: 'slot_near_shoe', anchorBone: 'nearFoot' },
    ],
  },
];

export const SKIN_TEMPLATE_REGISTRY: Record<string, SkinTemplateDef> = {
  none: {
    id: 'none',
    label: 'None (Bare Slot)',
    shortLabel: 'None',
    compatibleSlots: 'ALL',
    frontHref: '',
    backHref: '',
  },
  puffy_biscuit_24h: {
    id: 'puffy_biscuit_24h',
    label: 'Chibi Squircle Head (1.0H)',
    shortLabel: '1.0H Head',
    compatibleSlots: ['slot_head_base'],
    frontHref: '#tpl_puffy_biscuit_front_34',
    backHref: '#tpl_puffy_biscuit_back_34',
    defaultColorHex: '#F4E7D8',
    defaultPatternId: 'flat_matte',
  },
  plush_chibi_21h_torso: {
    id: 'plush_chibi_21h_torso',
    label: '2.1H Bean Torso (0.6H)',
    shortLabel: 'Bean Torso',
    compatibleSlots: ['slot_torso_base'],
    frontHref: '',
    backHref: '',
    defaultColorHex: '#F4E7D8',
    defaultPatternId: 'flat_matte',
  },

  // Hair Back (Rule 3: data-driven rear ear occlusion & Z01/Z17 front side-lock split)
  short_bob_back: {
    id: 'short_bob_back',
    label: 'Short Bob Back',
    shortLabel: 'Short Bob',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_short_bob_back_front34',
    backHref: '#tpl_short_bob_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
    coversRearEars: true,
    frontSideLocksHref: '#tpl_short_bob_sidelocks_front34',
  },
  low_bun_back: {
    id: 'low_bun_back',
    label: 'Low Nape Bun',
    shortLabel: 'Low Bun',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_low_bun_back_front34',
    backHref: '#tpl_low_bun_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
    coversRearEars: false,
  },
  wavy_long_back: {
    id: 'wavy_long_back',
    label: 'Wavy Long Hair',
    shortLabel: 'Wavy Long',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_wavy_long_back_front34',
    backHref: '#tpl_wavy_long_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
    coversRearEars: true,
    frontSideLocksHref: '#tpl_wavy_long_sidelocks_front34',
  },

  // Faces
  cozy_dots: {
    id: 'cozy_dots',
    label: 'Cozy Dots & Gentle Smile',
    shortLabel: 'Cozy Dots',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_cozy_dots',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },
  happy_arcs: {
    id: 'happy_arcs',
    label: 'Happy Arcs (^ ^ Smile)',
    shortLabel: 'Happy Arcs',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_happy_arcs',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },
  glasses_scholar: {
    id: 'glasses_scholar',
    label: 'Scholar Round Glasses',
    shortLabel: 'Scholar',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_glasses_scholar',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },

  // Hair Front
  parted_curtain: {
    id: 'parted_curtain',
    label: 'Parted Curtain Bangs',
    shortLabel: 'Curtain',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_parted_curtain',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  blunt_fringe: {
    id: 'blunt_fringe',
    label: 'Blunt Rounded Fringe',
    shortLabel: 'Blunt Fringe',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_blunt_fringe',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  messy_tuft: {
    id: 'messy_tuft',
    label: 'Messy Plush Tuft',
    shortLabel: 'Messy Tuft',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_messy_tuft',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },

  // Headwear
  newsboy_cap: {
    id: 'newsboy_cap',
    label: 'Barista Newsboy Cap',
    shortLabel: 'Newsboy Cap',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_newsboy_front34',
    backHref: '#tpl_hat_newsboy_rear34',
    defaultColorHex: '#B68152',
    defaultPatternId: 'soft_wool',
  },
  knit_beanie: {
    id: 'knit_beanie',
    label: 'Folded Knit Beanie',
    shortLabel: 'Knit Beanie',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_beanie_front34',
    backHref: '#tpl_hat_beanie_rear34',
    defaultColorHex: '#C4512D',
    defaultPatternId: 'ribbed_knit',
  },
  barista_visor: {
    id: 'barista_visor',
    label: 'Open Café Visor',
    shortLabel: 'Café Visor',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_visor_front34',
    backHref: '#tpl_hat_visor_rear34',
    defaultColorHex: '#2F4D4A',
    defaultPatternId: 'woven_canvas',
  },
  chef_beret: {
    id: 'chef_beret',
    label: 'Baker Wool Beret',
    shortLabel: 'Wool Beret',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_beret_front34',
    backHref: '#tpl_hat_beret_rear34',
    defaultColorHex: '#7A4656',
    defaultPatternId: 'soft_wool',
  },

  // Torso Tops (New Realized Modular Garments)
  barista_knit_sweater: {
    id: 'barista_knit_sweater',
    label: 'Barista Ribbed Sweater',
    shortLabel: 'Knit Sweater',
    compatibleSlots: ['slot_top_garment'],
    frontHref: '#tpl_top_sweater_front34',
    backHref: '#tpl_top_sweater_rear34',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'ribbed_knit',
  },
  cafe_button_shirt: {
    id: 'cafe_button_shirt',
    label: 'Collared Café Shirt',
    shortLabel: 'Café Shirt',
    compatibleSlots: ['slot_top_garment'],
    frontHref: '#tpl_top_shirt_front34',
    backHref: '#tpl_top_shirt_rear34',
    defaultColorHex: '#E3B261',
    defaultPatternId: 'striped_cotton',
  },
  cozy_cardigan_vest: {
    id: 'cozy_cardigan_vest',
    label: 'Cardigan Knit Vest',
    shortLabel: 'Cardigan',
    compatibleSlots: ['slot_top_garment'],
    frontHref: '#tpl_top_cardigan_front34',
    backHref: '#tpl_top_cardigan_rear34',
    defaultColorHex: '#6F8B63',
    defaultPatternId: 'soft_wool',
  },
  cropped_cafe_hoodie: {
    id: 'cropped_cafe_hoodie',
    label: 'Cozy Café Hoodie',
    shortLabel: 'Hoodie',
    compatibleSlots: ['slot_top_garment'],
    frontHref: '#tpl_top_hoodie_front34',
    backHref: '#tpl_top_hoodie_rear34',
    defaultColorHex: '#C4512D',
    defaultPatternId: 'flat_matte',
  },

  // Aprons & Overhangs
  full_barista_apron: {
    id: 'full_barista_apron',
    label: 'Full Bib Barista Apron',
    shortLabel: 'Bib Apron',
    compatibleSlots: ['slot_apron_overlay'],
    frontHref: '#tpl_apron_bib_front34',
    backHref: '#tpl_apron_bib_rear34',
    defaultColorHex: '#2F4D4A',
    defaultPatternId: 'woven_canvas',
  },
  waist_bistro_apron: {
    id: 'waist_bistro_apron',
    label: 'Bistro Waist Apron',
    shortLabel: 'Waist Apron',
    compatibleSlots: ['slot_apron_overlay'],
    frontHref: '#tpl_apron_waist_front34',
    backHref: '#tpl_apron_waist_rear34',
    defaultColorHex: '#A44226',
    defaultPatternId: 'woven_canvas',
  },

  // Bag & Crossbody Straps
  leather_satchel_strap: {
    id: 'leather_satchel_strap',
    label: 'Leather Crossbody Satchel',
    shortLabel: 'Satchel',
    compatibleSlots: ['slot_bag_strap'],
    frontHref: '#tpl_bag_satchel_front34',
    backHref: '#tpl_bag_satchel_rear34',
    defaultColorHex: '#8C5230',
    defaultPatternId: 'flat_matte',
  },
  canvas_tote_strap: {
    id: 'canvas_tote_strap',
    label: 'Canvas Messenger Strap',
    shortLabel: 'Canvas Strap',
    compatibleSlots: ['slot_bag_strap'],
    frontHref: '#tpl_bag_tote_front34',
    backHref: '#tpl_bag_tote_rear34',
    defaultColorHex: '#D8C7AE',
    defaultPatternId: 'woven_canvas',
  },

  // Limbs & Shoes
  tpl_chibi_sleeve_upper_cuff: {
    id: 'tpl_chibi_sleeve_upper_cuff',
    label: 'Volumetric Upper Sleeve',
    shortLabel: 'Upper Sleeve',
    compatibleSlots: ['slot_far_sleeve_upper', 'slot_near_sleeve_upper'],
    frontHref: '#tpl_slot_sleeve_upper_vol',
    backHref: '#tpl_slot_sleeve_upper_vol',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'ribbed_knit',
  },
  tpl_chibi_sleeve_lower_cuff: {
    id: 'tpl_chibi_sleeve_lower_cuff',
    label: 'Rolled-Cuff Forearm',
    shortLabel: 'Rolled Cuff',
    compatibleSlots: ['slot_far_sleeve_lower', 'slot_near_sleeve_lower'],
    frontHref: '#tpl_slot_sleeve_lower_vol',
    backHref: '#tpl_slot_sleeve_lower_vol',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'ribbed_knit',
  },
  tpl_chibi_leg_upper_drape: {
    id: 'tpl_chibi_leg_upper_drape',
    label: 'Relaxed Trouser Thigh',
    shortLabel: 'Trouser Thigh',
    compatibleSlots: ['slot_far_leg_upper', 'slot_near_leg_upper'],
    frontHref: '#tpl_slot_leg_upper_vol',
    backHref: '#tpl_slot_leg_upper_vol',
    defaultColorHex: '#6E5341',
    defaultPatternId: 'woven_canvas',
  },
  tpl_chibi_leg_lower_cuff: {
    id: 'tpl_chibi_leg_lower_cuff',
    label: 'Cuffed Trouser Hem',
    shortLabel: 'Cuffed Hem',
    compatibleSlots: ['slot_far_leg_lower', 'slot_near_leg_lower'],
    frontHref: '#tpl_slot_leg_lower_vol',
    backHref: '#tpl_slot_leg_lower_vol',
    defaultColorHex: '#6E5341',
    defaultPatternId: 'woven_canvas',
  },
  tpl_chibi_boot_overlay: {
    id: 'tpl_chibi_boot_overlay',
    label: 'Café Leather Boot',
    shortLabel: 'Leather Boot',
    compatibleSlots: ['slot_far_shoe', 'slot_near_shoe'],
    frontHref: '#tpl_slot_boot_vol',
    backHref: '#tpl_slot_boot_vol',
    defaultColorHex: '#5A3A28',
    defaultPatternId: 'soft_wool',
  },
  tpl_chibi_sneaker_overlay: {
    id: 'tpl_chibi_sneaker_overlay',
    label: 'Canvas Low Sneaker',
    shortLabel: 'Sneaker',
    compatibleSlots: ['slot_far_shoe', 'slot_near_shoe'],
    frontHref: '#tpl_slot_sneaker_vol',
    backHref: '#tpl_slot_sneaker_vol',
    defaultColorHex: '#C4512D',
    defaultPatternId: 'woven_canvas',
  },

  // Held Café Props (Rule 5: global rear-view hip clearance offsets)
  prop_latte_mug: {
    id: 'prop_latte_mug',
    label: 'Steaming Latte Mug',
    shortLabel: 'Latte Mug',
    compatibleSlots: ['slot_far_hand_prop', 'slot_near_hand_prop'],
    frontHref: '#tpl_prop_latte_mug',
    backHref: '#tpl_prop_latte_mug',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'flat_matte',
    rearClearancePx: 3.5,
  },
  prop_serving_tray: {
    id: 'prop_serving_tray',
    label: 'Wood Café Tray & Cup',
    shortLabel: 'Café Tray',
    compatibleSlots: ['slot_far_hand_prop', 'slot_near_hand_prop'],
    frontHref: '#tpl_prop_serving_tray',
    backHref: '#tpl_prop_serving_tray',
    defaultColorHex: '#B68152',
    defaultPatternId: 'flat_matte',
    rearClearancePx: 6.0,
  },
  prop_paperback_book: {
    id: 'prop_paperback_book',
    label: 'Pocket Notebook',
    shortLabel: 'Notebook',
    compatibleSlots: ['slot_far_hand_prop', 'slot_near_hand_prop'],
    frontHref: '#tpl_prop_book',
    backHref: '#tpl_prop_book',
    defaultColorHex: '#445A73',
    defaultPatternId: 'woven_canvas',
    rearClearancePx: 3.5,
  },
  prop_pastry_bag: {
    id: 'prop_pastry_bag',
    label: 'Kraft Pastry Bag',
    shortLabel: 'Pastry Bag',
    compatibleSlots: ['slot_far_hand_prop', 'slot_near_hand_prop'],
    frontHref: '#tpl_prop_pastry_bag',
    backHref: '#tpl_prop_pastry_bag',
    defaultColorHex: '#D8B184',
    defaultPatternId: 'woven_canvas',
    rearClearancePx: 3.5,
  },
};

export const BLANK_SLOTS: Record<BoneSlotId, CharacterSkinSlotConfig> = {
  slot_hair_back: { templateId: 'none', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
  slot_head_base: { templateId: 'puffy_biscuit_24h', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
  slot_face_features: { templateId: 'none', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
  slot_hair_front: { templateId: 'none', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
  slot_headwear: { templateId: 'none', colorHex: '#B68152', patternId: 'soft_wool', scale: 1.0 },
  slot_torso_base: { templateId: 'plush_chibi_21h_torso', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
  slot_top_garment: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
  slot_apron_overlay: { templateId: 'none', colorHex: '#2F4D4A', patternId: 'woven_canvas', scale: 1.0 },
  slot_bag_strap: { templateId: 'none', colorHex: '#8C5230', patternId: 'flat_matte', scale: 1.0 },
  slot_far_sleeve_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
  slot_far_sleeve_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
  slot_far_hand_prop: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
  slot_far_leg_upper: { templateId: 'none', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
  slot_far_leg_lower: { templateId: 'none', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
  slot_far_shoe: { templateId: 'none', colorHex: '#5A3A28', patternId: 'soft_wool', scale: 1.0 },
  slot_near_sleeve_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
  slot_near_sleeve_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
  slot_near_hand_prop: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
  slot_near_leg_upper: { templateId: 'none', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
  slot_near_leg_lower: { templateId: 'none', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
  slot_near_shoe: { templateId: 'none', colorHex: '#5A3A28', patternId: 'soft_wool', scale: 1.0 },
};

export const QUICK_CAFE_CAST_PRESETS: QuickCafeCastPreset[] = [
  {
    id: 'BARISTA_MAYA',
    label: 'Barista Maya',
    subtitle: 'Newsboy Cap · Bib Apron · Latte',
    headScale: 1.02,
    cheekPlushness: 0.72,
    castBase: 'STANDARD_21H',
    slots: {
      ...BLANK_SLOTS,
      slot_hair_back: { templateId: 'low_bun_back', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'cozy_dots', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'parted_curtain', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'newsboy_cap', colorHex: '#B68152', patternId: 'soft_wool', scale: 1.0 },
      slot_top_garment: { templateId: 'barista_knit_sweater', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
      slot_apron_overlay: { templateId: 'full_barista_apron', colorHex: '#2F4D4A', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
      slot_near_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
      slot_far_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
      slot_near_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#F7F1E5', patternId: 'ribbed_knit', scale: 1.0 },
      slot_far_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#6E5341', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#5A3A28', patternId: 'soft_wool', scale: 1.0 },
      slot_near_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#5A3A28', patternId: 'soft_wool', scale: 1.0 },
      slot_far_hand_prop: { templateId: 'prop_latte_mug', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    },
  },
  {
    id: 'BEANIE_CUSTOMER',
    label: 'Beanie Guest',
    subtitle: 'Knit Beanie · Hoodie · Sneakers',
    headScale: 1.0,
    cheekPlushness: 0.65,
    castBase: 'STANDARD_21H',
    slots: {
      ...BLANK_SLOTS,
      slot_hair_back: { templateId: 'short_bob_back', colorHex: '#7A4928', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'happy_arcs', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'blunt_fringe', colorHex: '#7A4928', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'knit_beanie', colorHex: '#C4512D', patternId: 'ribbed_knit', scale: 1.0 },
      slot_top_garment: { templateId: 'cropped_cafe_hoodie', colorHex: '#C4512D', patternId: 'flat_matte', scale: 1.0 },
      slot_bag_strap: { templateId: 'canvas_tote_strap', colorHex: '#D8C7AE', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#C4512D', patternId: 'flat_matte', scale: 1.0 },
      slot_near_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#C4512D', patternId: 'flat_matte', scale: 1.0 },
      slot_far_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#C4512D', patternId: 'flat_matte', scale: 1.0 },
      slot_near_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#C4512D', patternId: 'flat_matte', scale: 1.0 },
      slot_far_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#445A73', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#445A73', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#445A73', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#445A73', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_shoe: { templateId: 'tpl_chibi_sneaker_overlay', colorHex: '#F7F1E5', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_shoe: { templateId: 'tpl_chibi_sneaker_overlay', colorHex: '#F7F1E5', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_hand_prop: { templateId: 'prop_pastry_bag', colorHex: '#D8B184', patternId: 'woven_canvas', scale: 1.0 },
    },
  },
  {
    id: 'SCHOLAR_REGULAR',
    label: 'Scholar Regular',
    subtitle: 'Glasses · Cardigan · Satchel',
    headScale: 1.01,
    cheekPlushness: 0.6,
    castBase: 'STANDARD_21H',
    slots: {
      ...BLANK_SLOTS,
      slot_hair_back: { templateId: 'wavy_long_back', colorHex: '#473022', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'glasses_scholar', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'messy_tuft', colorHex: '#473022', patternId: 'flat_matte', scale: 1.0 },
      slot_top_garment: { templateId: 'cozy_cardigan_vest', colorHex: '#6F8B63', patternId: 'soft_wool', scale: 1.0 },
      slot_bag_strap: { templateId: 'leather_satchel_strap', colorHex: '#8C5230', patternId: 'flat_matte', scale: 1.0 },
      slot_far_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#F7F1E5', patternId: 'striped_cotton', scale: 1.0 },
      slot_near_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#F7F1E5', patternId: 'striped_cotton', scale: 1.0 },
      slot_far_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#F7F1E5', patternId: 'striped_cotton', scale: 1.0 },
      slot_near_sleeve_lower: { templateId: 'tpl_chibi_sleeve_lower_cuff', colorHex: '#F7F1E5', patternId: 'striped_cotton', scale: 1.0 },
      slot_far_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#5C3A21', patternId: 'soft_wool', scale: 1.0 },
      slot_near_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#5C3A21', patternId: 'soft_wool', scale: 1.0 },
      slot_far_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#5C3A21', patternId: 'soft_wool', scale: 1.0 },
      slot_near_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#5C3A21', patternId: 'soft_wool', scale: 1.0 },
      slot_far_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_near_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_far_hand_prop: { templateId: 'prop_paperback_book', colorHex: '#445A73', patternId: 'woven_canvas', scale: 1.0 },
    },
  },
  {
    id: 'PASTRY_CHEF_LEO',
    label: 'Pastry Baker',
    subtitle: 'Beret · Bistro Apron · Tray',
    headScale: 1.0,
    cheekPlushness: 0.78,
    castBase: 'STANDARD_21H',
    slots: {
      ...BLANK_SLOTS,
      slot_hair_back: { templateId: 'short_bob_back', colorHex: '#B68152', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'cozy_dots', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'parted_curtain', colorHex: '#B68152', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'chef_beret', colorHex: '#7A4656', patternId: 'soft_wool', scale: 1.0 },
      slot_top_garment: { templateId: 'cafe_button_shirt', colorHex: '#E3B261', patternId: 'striped_cotton', scale: 1.0 },
      slot_apron_overlay: { templateId: 'waist_bistro_apron', colorHex: '#A44226', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#E3B261', patternId: 'striped_cotton', scale: 1.0 },
      slot_near_sleeve_upper: { templateId: 'tpl_chibi_sleeve_upper_cuff', colorHex: '#E3B261', patternId: 'striped_cotton', scale: 1.0 },
      slot_far_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#3B281E', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_upper: { templateId: 'tpl_chibi_leg_upper_drape', colorHex: '#3B281E', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#3B281E', patternId: 'woven_canvas', scale: 1.0 },
      slot_near_leg_lower: { templateId: 'tpl_chibi_leg_lower_cuff', colorHex: '#3B281E', patternId: 'woven_canvas', scale: 1.0 },
      slot_far_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#5A3A28', patternId: 'flat_matte', scale: 1.0 },
      slot_near_shoe: { templateId: 'tpl_chibi_boot_overlay', colorHex: '#5A3A28', patternId: 'flat_matte', scale: 1.0 },
      slot_far_hand_prop: { templateId: 'prop_serving_tray', colorHex: '#B68152', patternId: 'flat_matte', scale: 1.0 },
    },
  },
  {
    id: 'BLANK_MANNEQUIN',
    label: 'Chibi Mannequin',
    subtitle: '4-Way Articulated Baseline',
    headScale: 1.0,
    cheekPlushness: 0.55,
    castBase: 'STANDARD_21H',
    slots: { ...BLANK_SLOTS },
  },
];

// Default opens directly on the 2.1H ultra-chibi 4-way mannequin baseline
export const DEFAULT_CHARACTER_SKIN_STATE: CharacterSkinState = {
  inkHex: '#3B281E',
  inkWidth: 2.3,
  headScale: 1.0,
  cheekPlushness: 0.58,
  slots: { ...BLANK_SLOTS },
};

export const DEFAULT_RIG_PARAMS: ParametricRigConfig = {
  headHeight: 1.0,
  shoulderWidth: 1.0,
  armLength: 1.0,
  legLength: 1.0,
  torsoTaper: 0.0,
  heightRatio: 1.0,
  pelvisWidth: 1.0,
  armRestSplay: 0,
  elbowBendBias: 0,
  footToeOut: 6.0,
  floorContactY: 0,
  neckSink: 0,
  limbThickness: 1.0,
  torsoBellyDepth: 0.35,
};

export const DEFAULT_EULER_GROUPS: RigEulerGroups = {
  headNeck: { pitch: 0, yaw: 0, roll: 0 },
  torsoPelvis: { pitch: 0, yaw: 0, roll: 0 },
  arms: { pitch: 0, yaw: 0, roll: 0 },
  legs: { pitch: 0, yaw: 0, roll: 0 },
};

export const DEFAULT_POSTURE_PARAMS: PostureRigConfig = {
  wholeBodyTilt: 0,
  chestLean: 0,
  headTilt: 0,
  faceParallax: 1.0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  bodyYaw: 0,
  bodyPitch: 0,
  bodyRoll: 0,
  footYaw: 0,
  eulerGroups: {
    headNeck: { ...DEFAULT_EULER_GROUPS.headNeck },
    torsoPelvis: { ...DEFAULT_EULER_GROUPS.torsoPelvis },
    arms: { ...DEFAULT_EULER_GROUPS.arms },
    legs: { ...DEFAULT_EULER_GROUPS.legs },
  },
};

export const DEFAULT_LAYER_OFFSETS: LayerOffsetsConfig = {
  hairBounce: 1.0,
  apronSway: 0.9,
  springStiffness: 82,
  springDamping: 8.4,
  apronOffset: 0,
  propSocketX: 0,
  propSocketY: 0,
  propAutoLevel: true,
};

export const LAYER_TIERS: {
  id: LayerTierId;
  label: string;
  accentHex: string;
}[] = [
  { id: 'T1', label: 'Baseline & Rig', accentHex: '#4FB1A5' },
  { id: 'T2', label: 'Face & Hair', accentHex: '#E87A3E' },
  { id: 'T3', label: 'Wardrobe', accentHex: '#E3B261' },
  { id: 'T4', label: 'Overhangs', accentHex: '#8FB369' },
  { id: 'T5', label: 'Accessories & Props', accentHex: '#C4512D' },
];

export const LAYER_MANIFEST: LayerManifestEntry[] = [
  // T1: Baseline & Rig
  { id: 'base_farArm', num: '01', tier: 'T1', label: 'Base Far Arm & Hand', anchorBone: 'farElbow', sideTag: 'FAR' },
  { id: 'base_farLeg', num: '02', tier: 'T1', label: 'Base Far Leg & Foot', anchorBone: 'farKnee', sideTag: 'FAR' },
  { id: 'base_torso', num: '03', tier: 'T1', label: 'Base Pelvis & Torso', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'base_nearLeg', num: '04', tier: 'T1', label: 'Base Near Leg & Foot', anchorBone: 'nearKnee', sideTag: 'NEAR' },
  { id: 'base_head', num: '05', tier: 'T1', label: 'Base 1.0H Head', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'base_nearArm', num: '06', tier: 'T1', label: 'Base Near Arm & Hand', anchorBone: 'nearElbow', sideTag: 'NEAR' },
  // T2: Face & Hair
  { id: 'hairBack', num: '07', tier: 'T2', label: 'Hair Back (Spring)', anchorBone: 'hairBackSpring', sideTag: 'CENTER', linkedSlots: ['slot_hair_back'] },
  { id: 'faceFeatures', num: '08', tier: 'T2', label: 'Facial Features', anchorBone: 'head_pivot', sideTag: 'CENTER', linkedSlots: ['slot_face_features'] },
  { id: 'hairFront', num: '09', tier: 'T2', label: 'Hair Front / Fringe', anchorBone: 'head_pivot', sideTag: 'CENTER', linkedSlots: ['slot_hair_front'] },
  // T3: Wardrobe
  { id: 'wardrobe_farSleeve', num: '10', tier: 'T3', label: 'Top Far Sleeve', anchorBone: 'farElbow', sideTag: 'FAR', linkedSlots: ['slot_far_sleeve_upper', 'slot_far_sleeve_lower'] },
  { id: 'wardrobe_farLeg', num: '11', tier: 'T3', label: 'Far Trouser & Shoe', anchorBone: 'farKnee', sideTag: 'FAR', linkedSlots: ['slot_far_leg_upper', 'slot_far_leg_lower', 'slot_far_shoe'] },
  { id: 'wardrobe_top', num: '12', tier: 'T3', label: 'Torso Garment', anchorBone: 'chest_pivot', sideTag: 'CENTER', linkedSlots: ['slot_top_garment'] },
  { id: 'wardrobe_nearLeg', num: '13', tier: 'T3', label: 'Near Trouser & Shoe', anchorBone: 'nearKnee', sideTag: 'NEAR', linkedSlots: ['slot_near_leg_upper', 'slot_near_leg_lower', 'slot_near_shoe'] },
  { id: 'wardrobe_nearSleeve', num: '14', tier: 'T3', label: 'Top Near Sleeve', anchorBone: 'nearElbow', sideTag: 'NEAR', linkedSlots: ['slot_near_sleeve_upper', 'slot_near_sleeve_lower'] },
  // T4: Overhangs
  { id: 'outer_farSleeve', num: '15', tier: 'T4', label: 'Outer Far Cuff', anchorBone: 'farElbow', sideTag: 'FAR' },
  { id: 'outer_apron', num: '16', tier: 'T4', label: 'Apron Overlay (Spring)', anchorBone: 'apronSpring', sideTag: 'CENTER', linkedSlots: ['slot_apron_overlay'] },
  { id: 'outer_coat', num: '17', tier: 'T4', label: 'Outer Torso Layer', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'outer_nearSleeve', num: '18', tier: 'T4', label: 'Outer Near Cuff', anchorBone: 'nearElbow', sideTag: 'NEAR' },
  // T5: Accessories & Props
  { id: 'acc_glasses', num: '19', tier: 'T5', label: 'Eyewear Overlay', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'acc_hat', num: '20', tier: 'T5', label: 'Headwear', anchorBone: 'head_pivot', sideTag: 'CENTER', linkedSlots: ['slot_headwear'] },
  { id: 'acc_gloves', num: '21', tier: 'T5', label: 'Off-Hand Prop', anchorBone: 'farHand', sideTag: 'FAR', linkedSlots: ['slot_near_hand_prop'] },
  { id: 'acc_satchel', num: '22', tier: 'T5', label: 'Crossbody Satchel', anchorBone: 'chest_pivot', sideTag: 'CENTER', linkedSlots: ['slot_bag_strap'] },
  { id: 'acc_prop', num: '23', tier: 'T5', label: 'Main Held Prop', anchorBone: 'prop_socket', sideTag: 'NEAR', linkedSlots: ['slot_far_hand_prop'] },
];

export const LAYER_BY_ID: Record<RenderSlotId, LayerManifestEntry> = Object.fromEntries(
  LAYER_MANIFEST.map((m) => [m.id, m])
) as Record<RenderSlotId, LayerManifestEntry>;

// Normalized 2.1H Ultra-Chibi Bone Hierarchy (H = 100 units -> 210px total height; TOE_PIVOT datum Y = 0)
// Head: 1.0H (Y = -210..-110) | Torso & Pelvis: 0.6H (Y = -110..-50) | Legs: 0.5H (Y = -50..0) | Arms: ~0.45H (22 + 23 = 45)
export const BONE_HIERARCHY: BoneDef[] = [
  { id: 'root', label: 'Root (Floor Datum)', parent: null, restX: 0, restY: 0, restRotation: 0, length: 0 },
  { id: 'pelvis_root', label: 'Pelvis Pivot', parent: 'root', restX: 0, restY: -62, restRotation: 0, length: 23, minDeg: -24, maxDeg: 24 },
  { id: 'chest_pivot', label: 'Chest Pivot', parent: 'pelvis_root', restX: 0, restY: -23, restRotation: 0, length: 25, minDeg: -30, maxDeg: 30 },
  { id: 'neck_pivot', label: 'Neck Pivot', parent: 'chest_pivot', restX: 0, restY: -25, restRotation: 0, length: 0, minDeg: -22, maxDeg: 22 },
  { id: 'head_pivot', label: 'Head Pivot (1.0H)', parent: 'neck_pivot', restX: 0, restY: 0, restRotation: 0, length: 100, minDeg: -36, maxDeg: 36 },

  { id: 'hairBackSpring', label: 'Hair Back Spring', parent: 'head_pivot', restX: -2, restY: -50, restRotation: 0, length: 48, isSpring: true },
  { id: 'apronSpring', label: 'Apron Hem Spring', parent: 'pelvis_root', restX: 0, restY: -14, restRotation: 0, length: 26, isSpring: true },

  { id: 'farShoulder', label: 'Shoulder (Far)', parent: 'chest_pivot', restX: 21, restY: -17, restRotation: -0.22, length: 22, minDeg: -155, maxDeg: 85 },
  { id: 'farElbow', label: 'Elbow (Far)', parent: 'farShoulder', restX: 0, restY: 22, restRotation: 0.04, length: 23, minDeg: -135, maxDeg: 45 },
  { id: 'farHand', label: 'Wrist (Far)', parent: 'farElbow', restX: 0, restY: 23, restRotation: 0, length: 15, minDeg: -45, maxDeg: 45 },

  { id: 'nearShoulder', label: 'Shoulder (Near)', parent: 'chest_pivot', restX: -21, restY: -17, restRotation: 0.22, length: 22, minDeg: -85, maxDeg: 155 },
  { id: 'nearElbow', label: 'Elbow (Near)', parent: 'nearShoulder', restX: 0, restY: 22, restRotation: -0.04, length: 23, minDeg: -135, maxDeg: 45 },
  { id: 'nearHand', label: 'Wrist (Near)', parent: 'nearElbow', restX: 0, restY: 23, restRotation: 0, length: 15, minDeg: -45, maxDeg: 45 },
  { id: 'prop_socket', label: 'Prop Socket (Near Wrist)', parent: 'nearHand', restX: 4.5, restY: 7.5, restRotation: 0, length: 10, minDeg: -55, maxDeg: 55 },

  { id: 'farHip', label: 'Hip (Far)', parent: 'pelvis_root', restX: 14.2, restY: 12, restRotation: -0.02, length: 22, minDeg: -125, maxDeg: 65 },
  { id: 'farKnee', label: 'Knee (Far)', parent: 'farHip', restX: 0, restY: 22, restRotation: 0.02, length: 18, minDeg: -15, maxDeg: 130 },
  { id: 'farFoot', label: 'Ankle (Far)', parent: 'farKnee', restX: 0, restY: 18, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },
  { id: 'farToe', label: 'Toe Roll Pivot (Far)', parent: 'farFoot', restX: 9.0, restY: 10.0, restRotation: 0, length: 8, minDeg: -40, maxDeg: 45 },

  { id: 'nearHip', label: 'Hip (Near)', parent: 'pelvis_root', restX: -14.2, restY: 12, restRotation: 0.02, length: 22, minDeg: -125, maxDeg: 65 },
  { id: 'nearKnee', label: 'Knee (Near)', parent: 'nearHip', restX: 0, restY: 22, restRotation: -0.02, length: 18, minDeg: -15, maxDeg: 130 },
  { id: 'nearFoot', label: 'Ankle (Near)', parent: 'nearKnee', restX: 0, restY: 18, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },
  { id: 'nearToe', label: 'Toe Roll Pivot (Near)', parent: 'nearFoot', restX: 9.0, restY: 10.0, restRotation: 0, length: 8, minDeg: -40, maxDeg: 45 },
];

export const BONE_BY_ID: Record<BoneId, BoneDef> = Object.fromEntries(
  BONE_HIERARCHY.map((b) => [b.id, b])
) as Record<BoneId, BoneDef>;

export const INTERACTIVE_NODES: DraggableNodeSpec[] = [
  { id: 'headNode', label: 'Head Pivot', boneForPosition: 'head_pivot', tipOffsetY: -50, targetRotateBone: 'head_pivot', pivotBone: 'head_pivot', upwardAim: true, isPrimaryOrange: true },
  { id: 'neckNode', label: 'Neck Pivot', boneForPosition: 'neck_pivot', targetRotateBone: 'neck_pivot', pivotBone: 'chest_pivot', upwardAim: true, isPrimaryOrange: true },
  { id: 'chestNode', label: 'Chest Pivot', boneForPosition: 'chest_pivot', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true, isPrimaryOrange: true },
  { id: 'pelvisNode', label: 'Pelvis Root', boneForPosition: 'pelvis_root', targetRotateBone: 'pelvis_root', pivotBone: 'root', upwardAim: true, isPrimaryOrange: true },
  { id: 'shoulderR', label: 'Far Shoulder', boneForPosition: 'farShoulder', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true },
  { id: 'elbowR', label: 'Far Elbow', boneForPosition: 'farElbow', targetRotateBone: 'farShoulder', pivotBone: 'farShoulder' },
  { id: 'wristR', label: 'Far Wrist (IK)', boneForPosition: 'farHand', targetRotateBone: 'farElbow', pivotBone: 'farElbow' },
  { id: 'propNode', label: 'Prop Socket', boneForPosition: 'prop_socket', targetRotateBone: 'prop_socket', pivotBone: 'nearHand', isPropSocket: true },
  { id: 'shoulderL', label: 'Near Shoulder', boneForPosition: 'nearShoulder', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true },
  { id: 'elbowL', label: 'Near Elbow', boneForPosition: 'nearElbow', targetRotateBone: 'nearShoulder', pivotBone: 'nearShoulder' },
  { id: 'wristL', label: 'Near Wrist (IK)', boneForPosition: 'nearHand', targetRotateBone: 'nearElbow', pivotBone: 'nearElbow' },
  { id: 'kneeR', label: 'Far Knee', boneForPosition: 'farKnee', targetRotateBone: 'farHip', pivotBone: 'farHip' },
  { id: 'ankleR', label: 'Far Ankle (IK)', boneForPosition: 'farFoot', targetRotateBone: 'farKnee', pivotBone: 'farKnee' },
  { id: 'toeR', label: 'Far Toe Roll', boneForPosition: 'farToe', targetRotateBone: 'farToe', pivotBone: 'farFoot', isPrimaryOrange: true, isToePivot: true },
  { id: 'kneeL', label: 'Near Knee', boneForPosition: 'nearKnee', targetRotateBone: 'nearHip', pivotBone: 'nearHip' },
  { id: 'ankleL', label: 'Near Ankle (IK)', boneForPosition: 'nearFoot', targetRotateBone: 'nearKnee', pivotBone: 'nearKnee' },
  { id: 'toeL', label: 'Near Toe Roll', boneForPosition: 'nearToe', targetRotateBone: 'nearToe', pivotBone: 'nearFoot', isPrimaryOrange: true, isToePivot: true },
];
