/** @jsxRuntime classic */
/** @jsx React.createElement */
/** @jsxFrag React.Fragment */
import * as ReactModule from 'react';

const HostReact =
  (typeof window !== 'undefined' && (window as unknown as { React?: typeof ReactModule }).React) ||
  ReactModule;

const REACT_ELEMENT_TYPE = Symbol.for('react.element');
const normalizeNode = (node: unknown): unknown => {
  if (Array.isArray(node)) {
    return node.map(normalizeNode);
  }
  if (node && typeof node === 'object' && '$$typeof' in node) {
    const el = node as {
      $$typeof: unknown;
      type: unknown;
      key: unknown;
      ref?: unknown;
      props?: Record<string, unknown>;
      _owner?: unknown;
    };
    const rawProps = el.props ?? {};
    const hasChildren = rawProps.children !== undefined;
    const nextChildren = hasChildren ? normalizeNode(rawProps.children) : undefined;
    if (el.$$typeof !== REACT_ELEMENT_TYPE || (hasChildren && nextChildren !== rawProps.children)) {
      const nextProps = hasChildren ? { ...rawProps, children: nextChildren } : rawProps;
      return {
        $$typeof: REACT_ELEMENT_TYPE,
        type: el.type,
        key: el.key ?? null,
        ref: el.ref ?? rawProps.ref ?? null,
        props: nextProps,
        _owner: el._owner ?? null,
      };
    }
  }
  return node;
};

const React = {
  ...HostReact,
  Fragment: HostReact.Fragment,
  createElement: ((type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) => {
    const normalizedChildren = children.map(normalizeNode);
    const el = (HostReact.createElement as (...a: unknown[]) => unknown)(
      type,
      props,
      ...normalizedChildren
    );
    return normalizeNode(el);
  }) as typeof HostReact.createElement,
};
const { useState, useRef, useEffect, useCallback, useMemo } = React;

// Crisp inline SVG icon primitives (immune to cross-bundle React $$typeof conflicts)
type IconProps = { className?: string };
const IconSvg = ({
  className = 'w-4 h-4',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {children}
  </svg>
);

const Play = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polygon points="5 3 19 12 5 21 5 3" />
  </IconSvg>
);
const Pause = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <rect x="6" y="4" width="4" height="16" />
    <rect x="14" y="4" width="4" height="16" />
  </IconSvg>
);
const RotateCcw = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </IconSvg>
);
const Layers = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </IconSvg>
);
const Sliders = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </IconSvg>
);
const Eye = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </IconSvg>
);
const EyeOff = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </IconSvg>
);
const ChevronUp = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polyline points="18 15 12 9 6 15" />
  </IconSvg>
);
const ChevronDown = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polyline points="6 9 12 15 18 9" />
  </IconSvg>
);
const ChevronRight = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polyline points="9 18 15 12 9 6" />
  </IconSvg>
);
const ZoomIn = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
    <line x1="11" y1="8" x2="11" y2="14" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </IconSvg>
);
const ZoomOut = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </IconSvg>
);
const Crosshair = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="12" cy="12" r="10" />
    <line x1="22" y1="12" x2="18" y2="12" />
    <line x1="6" y1="12" x2="2" y2="12" />
    <line x1="12" y1="6" x2="12" y2="2" />
    <line x1="12" y1="22" x2="12" y2="18" />
  </IconSvg>
);
const Sparkles = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
  </IconSvg>
);
const FileJson = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
  </IconSvg>
);
const ImageIcon = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </IconSvg>
);
const Copy = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </IconSvg>
);
const Code2 = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <polyline points="18 16 22 12 18 8" />
    <polyline points="6 8 2 12 6 16" />
    <line x1="14.5" y1="4" x2="9.5" y2="20" />
  </IconSvg>
);
const Ghost = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M9 10h.01" />
    <path d="M15 10h.01" />
    <path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" />
  </IconSvg>
);
const GripVertical = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="9" cy="5" r="1" />
    <circle cx="9" cy="12" r="1" />
    <circle cx="9" cy="19" r="1" />
    <circle cx="15" cy="5" r="1" />
    <circle cx="15" cy="12" r="1" />
    <circle cx="15" cy="19" r="1" />
  </IconSvg>
);
const Bug = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <rect x="8" y="6" width="8" height="14" rx="4" />
    <path d="m19 7-3 2" />
    <path d="m5 7 3 2" />
    <path d="m19 19-3-2" />
    <path d="m5 19 3-2" />
    <path d="M20 13h-4" />
    <path d="M4 13h4" />
  </IconSvg>
);
const Coffee = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
    <line x1="6" y1="2" x2="6" y2="4" />
    <line x1="10" y1="2" x2="10" y2="4" />
    <line x1="14" y1="2" x2="14" y2="4" />
  </IconSvg>
);
const Hand = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M18 11V6a2 2 0 0 0-4 0v4" />
    <path d="M14 10V4a2 2 0 0 0-4 0v6" />
    <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  </IconSvg>
);
const Footprints = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z" />
    <path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z" />
  </IconSvg>
);
const Wind = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
    <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
    <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
  </IconSvg>
);
const Anchor = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="12" cy="5" r="3" />
    <line x1="12" y1="22" x2="12" y2="8" />
    <path d="M5 12H2a10 10 0 0 0 20 0h-3" />
  </IconSvg>
);
const Compass = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </IconSvg>
);
const Palette = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <circle cx="13.5" cy="6.5" r=".5" />
    <circle cx="17.5" cy="10.5" r=".5" />
    <circle cx="8.5" cy="7.5" r=".5" />
    <circle cx="6.5" cy="12.5" r=".5" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </IconSvg>
);
const BoxSelect = ({ className }: IconProps) => (
  <IconSvg className={className}>
    <path d="M5 3a2 2 0 0 0-2 2" />
    <path d="M19 3a2 2 0 0 1 2 2" />
    <path d="M21 19a2 2 0 0 1-2 2" />
    <path d="M5 21a2 2 0 0 1-2-2" />
    <path d="M9 3h1" />
    <path d="M9 21h1" />
    <path d="M14 3h1" />
    <path d="M14 21h1" />
    <path d="M3 9v1" />
    <path d="M21 9v1" />
    <path d="M3 14v1" />
    <path d="M21 14v1" />
  </IconSvg>
);

// ============================================================================
// 1. RIG TYPES, 23-LAYER MANIFEST & CHARACTER MAKER SKIN STATE (PURE SVG)
// Roast & Glow Palette: #142121 slate-teal, #3B281E warm cocoa ink,
// #F7F1E5 warm cream, #C4512D terracotta, #4FB1A5 cyan rig bones
// ============================================================================

export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';
export type ViewOrientation = 'FRONT_34' | 'BACK_34';
export type ActiveViewFilter = 'ALL' | Direction4;
export type StudioMode = 'RIG_EDIT' | 'LAYER_COMPOSE' | 'ANIM_TEST';
export type AnimPresetId = 'Idle' | 'Walk' | 'Sit' | 'Wave' | 'Sip';
export type InspectorTab = 'CHAR_MAKER' | 'RIG_PARAM';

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
  compatibleSlots: BoneSlotId[] | 'ALL';
  frontHref: string;
  backHref: string;
  defaultColorHex?: string;
  defaultPatternId?: VectorPatternId;
}

export const SKIN_TEMPLATE_REGISTRY: Record<string, SkinTemplateDef> = {
  none: {
    id: 'none',
    label: 'None (Empty <g> Slot)',
    compatibleSlots: 'ALL',
    frontHref: '',
    backHref: '',
  },
  puffy_biscuit_24h: {
    id: 'puffy_biscuit_24h',
    label: 'Puffy Biscuit Head (2.4H Universal)',
    compatibleSlots: ['slot_head_base'],
    frontHref: '#tpl_puffy_biscuit_front_34',
    backHref: '#tpl_puffy_biscuit_back_34',
    defaultColorHex: '#F4E7D8',
    defaultPatternId: 'flat_matte',
  },
  plush_chibi_21h_torso: {
    id: 'plush_chibi_21h_torso',
    label: 'Plush Chibi Bean Torso (2.1H Zero-Seam)',
    compatibleSlots: ['slot_torso_base'],
    frontHref: '',
    backHref: '',
    defaultColorHex: '#F4E7D8',
    defaultPatternId: 'flat_matte',
  },
  tpl_slot_marker_badge: {
    id: 'tpl_slot_marker_badge',
    label: 'Pivot Socket Calibration Badge',
    compatibleSlots: 'ALL',
    frontHref: '#tpl_slot_calibration_front',
    backHref: '#tpl_slot_calibration_back',
    defaultColorHex: '#4FB1A5',
    defaultPatternId: 'flat_matte',
  },
  tpl_chibi_sleeve_upper_cuff: {
    id: 'tpl_chibi_sleeve_upper_cuff',
    label: 'Volumetric Upper Sleeve Shell',
    compatibleSlots: ['slot_far_sleeve_upper', 'slot_near_sleeve_upper'],
    frontHref: '#tpl_slot_sleeve_upper_vol',
    backHref: '#tpl_slot_sleeve_upper_vol',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'ribbed_knit',
  },
  tpl_chibi_sleeve_lower_cuff: {
    id: 'tpl_chibi_sleeve_lower_cuff',
    label: 'Rolled-Cuff Forearm Sleeve',
    compatibleSlots: ['slot_far_sleeve_lower', 'slot_near_sleeve_lower'],
    frontHref: '#tpl_slot_sleeve_lower_vol',
    backHref: '#tpl_slot_sleeve_lower_vol',
    defaultColorHex: '#F7F1E5',
    defaultPatternId: 'ribbed_knit',
  },
  tpl_chibi_leg_upper_drape: {
    id: 'tpl_chibi_leg_upper_drape',
    label: 'Relaxed Thigh Trouser Drape',
    compatibleSlots: ['slot_far_leg_upper', 'slot_near_leg_upper'],
    frontHref: '#tpl_slot_leg_upper_vol',
    backHref: '#tpl_slot_leg_upper_vol',
    defaultColorHex: '#6E5341',
    defaultPatternId: 'woven_canvas',
  },
  tpl_chibi_leg_lower_cuff: {
    id: 'tpl_chibi_leg_lower_cuff',
    label: 'Cuffed Calf Trouser Hem',
    compatibleSlots: ['slot_far_leg_lower', 'slot_near_leg_lower'],
    frontHref: '#tpl_slot_leg_lower_vol',
    backHref: '#tpl_slot_leg_lower_vol',
    defaultColorHex: '#6E5341',
    defaultPatternId: 'woven_canvas',
  },
  tpl_chibi_boot_overlay: {
    id: 'tpl_chibi_boot_overlay',
    label: 'Outsole Boot Overlay Shell',
    compatibleSlots: ['slot_far_shoe', 'slot_near_shoe'],
    frontHref: '#tpl_slot_boot_vol',
    backHref: '#tpl_slot_boot_vol',
    defaultColorHex: '#5A3A28',
    defaultPatternId: 'soft_wool',
  },
  // Step 4: Head & Face Modular Vector Templates (anchored at head_pivot 0,0)
  short_bob_back: {
    id: 'short_bob_back',
    label: 'Short Bob Back (Chunky Chin-Length)',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_short_bob_back_front34',
    backHref: '#tpl_short_bob_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  low_bun_back: {
    id: 'low_bun_back',
    label: 'Low Bun Back (Cozy Nape Chignon)',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_low_bun_back_front34',
    backHref: '#tpl_low_bun_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  wavy_long_back: {
    id: 'wavy_long_back',
    label: 'Wavy Long Back (Spring Bounce)',
    compatibleSlots: ['slot_hair_back'],
    frontHref: '#tpl_wavy_long_back_front34',
    backHref: '#tpl_wavy_long_back_rear34',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  cozy_dots: {
    id: 'cozy_dots',
    label: 'Cozy Dots (Oval Eyes & Gentle Smile)',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_cozy_dots',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },
  happy_arcs: {
    id: 'happy_arcs',
    label: 'Happy Arcs (^ ^ Joyful Open Smile)',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_happy_arcs',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },
  glasses_scholar: {
    id: 'glasses_scholar',
    label: 'Glasses Scholar (Dot Eyes + Round Wire)',
    compatibleSlots: ['slot_face_features'],
    frontHref: '#tpl_face_glasses_scholar',
    backHref: '',
    defaultColorHex: '#3B281E',
    defaultPatternId: 'flat_matte',
  },
  parted_curtain: {
    id: 'parted_curtain',
    label: 'Parted Curtain (3/4 Asymmetric Bangs)',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_parted_curtain',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  blunt_fringe: {
    id: 'blunt_fringe',
    label: 'Blunt Fringe (Rounded Chibi Bangs)',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_blunt_fringe',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  messy_tuft: {
    id: 'messy_tuft',
    label: 'Messy Tuft (Tousled Plush Locks)',
    compatibleSlots: ['slot_hair_front'],
    frontHref: '#tpl_hair_front_messy_tuft',
    backHref: '',
    defaultColorHex: '#5C3A21',
    defaultPatternId: 'flat_matte',
  },
  newsboy_cap: {
    id: 'newsboy_cap',
    label: 'Newsboy Cap (8-Panel Barista Cap)',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_newsboy_front34',
    backHref: '#tpl_hat_newsboy_rear34',
    defaultColorHex: '#B68152',
    defaultPatternId: 'soft_wool',
  },
  knit_beanie: {
    id: 'knit_beanie',
    label: 'Knit Beanie (Folded Ribbed Cuff)',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_beanie_front34',
    backHref: '#tpl_hat_beanie_rear34',
    defaultColorHex: '#C4512D',
    defaultPatternId: 'ribbed_knit',
  },
  barista_visor: {
    id: 'barista_visor',
    label: 'Barista Visor (Open-Top Café Bill)',
    compatibleSlots: ['slot_headwear'],
    frontHref: '#tpl_hat_visor_front34',
    backHref: '#tpl_hat_visor_rear34',
    defaultColorHex: '#2F4D4A',
    defaultPatternId: 'woven_canvas',
  },
};

export interface QuickCafeCastPreset {
  id: 'BLANK_MANNEQUIN' | 'BARISTA_MAYA' | 'BEANIE_CUSTOMER' | 'SCHOLAR_REGULAR';
  label: string;
  badge: string;
  headScale: number;
  cheekPlushness: number;
  slots: Partial<Record<BoneSlotId, CharacterSkinSlotConfig>>;
}

export const QUICK_CAFE_CAST_PRESETS: QuickCafeCastPreset[] = [
  {
    id: 'BLANK_MANNEQUIN',
    label: 'Blank Mannequin',
    badge: '2.4H Blank',
    headScale: 1.0,
    cheekPlushness: 0.55,
    slots: {
      slot_hair_back: { templateId: 'none', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'none', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'none', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'none', colorHex: '#B68152', patternId: 'soft_wool', scale: 1.0 },
    },
  },
  {
    id: 'BARISTA_MAYA',
    label: 'Barista Maya',
    badge: 'Low Bun + Cap',
    headScale: 1.02,
    cheekPlushness: 0.72,
    slots: {
      slot_hair_back: { templateId: 'low_bun_back', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'cozy_dots', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'parted_curtain', colorHex: '#5C3A21', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'newsboy_cap', colorHex: '#B68152', patternId: 'soft_wool', scale: 1.0 },
    },
  },
  {
    id: 'BEANIE_CUSTOMER',
    label: 'Beanie Customer',
    badge: 'Bob + Beanie',
    headScale: 1.0,
    cheekPlushness: 0.65,
    slots: {
      slot_hair_back: { templateId: 'short_bob_back', colorHex: '#7A4928', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'happy_arcs', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'blunt_fringe', colorHex: '#7A4928', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'knit_beanie', colorHex: '#C4512D', patternId: 'ribbed_knit', scale: 1.0 },
    },
  },
  {
    id: 'SCHOLAR_REGULAR',
    label: 'Scholar Regular',
    badge: 'Wavy + Glasses',
    headScale: 1.01,
    cheekPlushness: 0.6,
    slots: {
      slot_hair_back: { templateId: 'wavy_long_back', colorHex: '#473022', patternId: 'flat_matte', scale: 1.0 },
      slot_face_features: { templateId: 'glasses_scholar', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
      slot_hair_front: { templateId: 'messy_tuft', colorHex: '#473022', patternId: 'flat_matte', scale: 1.0 },
      slot_headwear: { templateId: 'none', colorHex: '#2F4D4A', patternId: 'woven_canvas', scale: 1.0 },
    },
  },
];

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
  num: string; // '01' .. '23'
  tier: LayerTierId;
  label: string;
  anchorBone: BoneId;
  sideTag?: 'FAR' | 'NEAR' | 'CENTER';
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

export interface ParametricRigConfig {
  headHeight: number; // 0.85 .. 1.20 (around 2.1H / 2.4H constant)
  shoulderWidth: number; // 0.80 .. 1.25
  armLength: number; // 0.75 .. 1.30
  legLength: number; // 0.75 .. 1.30
  torsoTaper: number; // -0.25 .. +0.35 (bean chest flare vs. taper)
  heightRatio: number; // 0.85 .. 1.18 (torso/pelvis vertical proportion)
  pelvisWidth: number; // 0.82 .. 1.26 (plush hip & pelvis width)
  armRestSplay: number; // -14 .. +26 deg (natural outward shoulder rest angle)
  elbowBendBias: number; // -28 .. +12 deg (neutral forward elbow flexion)
  footToeOut: number; // 0 .. 26 deg (30° isometric stance toe-out angle)
  floorContactY: number; // -12 .. +12 px (ground contact Y offset relative to Y = 0.00m)
}

export type CastPresetId = 'STANDARD_21H' | 'GREYSCALE_MANNEQUIN';

export interface PostureRigConfig {
  wholeBodyTilt: number; // -20 .. +20 deg
  chestLean: number; // -25 .. +25 deg
  headTilt: number; // -25 .. +25 deg
  faceParallax: number; // 0.0 .. 2.0 (2.5D volumetric face/fringe shift)
  // 2.5D Directional Orientation (Pitch / Yaw / Roll)
  headYaw: number; // -45 .. +45 deg
  headPitch: number; // -30 .. +30 deg
  headRoll: number; // -30 .. +30 deg
  bodyYaw: number; // -45 .. +45 deg (cylindrical shoulder/hip projection + auto Z-swap)
  bodyPitch: number; // -30 .. +30 deg (forward/backward chest pitch)
  bodyRoll: number; // -30 .. +30 deg (lateral chest roll)
  footYaw: number; // -45 .. +45 deg (30° isometric floor plane rotation + foreshortening)
}

export interface LayerOffsetsConfig {
  hairBounce: number; // 0.0 .. 2.5
  apronOffset: number; // -10 .. +12 px
  propSocketX: number; // -16 .. +16 px
  propSocketY: number; // -16 .. +16 px
  propAutoLevel: boolean; // keep carried prop level while arms swing
}

export interface BaselinePalette {
  ink: string;
  skin: string;
  skinShadow: string;
  jointFill: string;
  blush: string;
}

export interface CharacterPalette {
  ink: string;
  skin: string;
  skinShadow: string;
  blush: string;
  hair: string;
  hairShadow: string;
  top: string;
  topShadow: string;
  apron: string;
  apronShadow: string;
  outer: string;
  outerShadow: string;
  bottom: string;
  bottomShadow: string;
  shoes: string;
  shoesShadow: string;
}

export interface SolvedDepthResult {
  ordered: RenderSlotId[];
  culled: Set<RenderSlotId>;
  rankMap: Record<RenderSlotId, number>; // 1-based draw index, or -1 if culled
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

export const DIRECTIONS: Direction4[] = ['NE', 'NW', 'SE', 'SW'];

export const DIRECTION_META: Record<
  Direction4,
  { code: string; orientation: ViewOrientation; mirror: boolean; subtitle: string; limbMapNote: string }
> = {
  NE: {
    code: '01 · NE',
    orientation: 'BACK_34',
    mirror: false,
    subtitle: 'AUTHORED VIEW',
    limbMapNote: 'L = FAR · R = NEAR',
  },
  NW: {
    code: '02 · NW',
    orientation: 'BACK_34',
    mirror: true,
    subtitle: 'MIRRORED scaleX = -1',
    limbMapNote: 'INVERTED (R = FAR · L = NEAR)',
  },
  SE: {
    code: '03 · SE',
    orientation: 'FRONT_34',
    mirror: false,
    subtitle: 'AUTHORED VIEW',
    limbMapNote: 'R = FAR · L = NEAR',
  },
  SW: {
    code: '04 · SW',
    orientation: 'FRONT_34',
    mirror: true,
    subtitle: 'MIRRORED scaleX = -1',
    limbMapNote: 'INVERTED (L = FAR · R = NEAR)',
  },
};

export const DEFAULT_PALETTE: BaselinePalette = {
  ink: '#3B281E',
  skin: '#F4E7D8',
  skinShadow: '#DFC9B2',
  jointFill: '#C89D7C',
  blush: '#EE9587',
};

export const VECTOR_PATTERNS: { id: VectorPatternId; label: string; desc: string }[] = [
  { id: 'flat_matte', label: 'flat_matte', desc: 'Clean gouache cel fill' },
  { id: 'ribbed_knit', label: 'ribbed_knit', desc: 'Vertical sweater ribbing' },
  { id: 'striped_cotton', label: 'striped_cotton', desc: 'Crisp café shirting stripes' },
  { id: 'woven_canvas', label: 'woven_canvas', desc: 'Crosshatch apron/bag weave' },
  { id: 'soft_wool', label: 'soft_wool', desc: 'Cozy tweed/cap texture' },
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
    groupLabel: 'Far Limb Group (Back 3/4 Depth)',
    parentBone: 'farShoulder → farToe',
    slots: [
      { id: 'slot_far_sleeve_upper', label: 'slot_sleeve_upper (Far)', anchorBone: 'farShoulder' },
      { id: 'slot_far_sleeve_lower', label: 'slot_sleeve_lower (Far)', anchorBone: 'farElbow' },
      { id: 'slot_far_hand_prop', label: 'slot_hand_prop (Far)', anchorBone: 'prop_socket' },
      { id: 'slot_far_leg_upper', label: 'slot_leg_upper (Far)', anchorBone: 'farHip' },
      { id: 'slot_far_leg_lower', label: 'slot_leg_lower (Far)', anchorBone: 'farKnee' },
      { id: 'slot_far_shoe', label: 'slot_shoe (Far)', anchorBone: 'farFoot' },
    ],
  },
  {
    groupLabel: 'Near Limb Group (Front 3/4 Depth)',
    parentBone: 'nearShoulder → nearToe',
    slots: [
      { id: 'slot_near_sleeve_upper', label: 'slot_sleeve_upper (Near)', anchorBone: 'nearShoulder' },
      { id: 'slot_near_sleeve_lower', label: 'slot_sleeve_lower (Near)', anchorBone: 'nearElbow' },
      { id: 'slot_near_hand_prop', label: 'slot_hand_prop (Near)', anchorBone: 'nearHand' },
      { id: 'slot_near_leg_upper', label: 'slot_leg_upper (Near)', anchorBone: 'nearHip' },
      { id: 'slot_near_leg_lower', label: 'slot_leg_lower (Near)', anchorBone: 'nearKnee' },
      { id: 'slot_near_shoe', label: 'slot_shoe (Near)', anchorBone: 'nearFoot' },
    ],
  },
];

export const DEFAULT_CHARACTER_SKIN_STATE: CharacterSkinState = {
  inkHex: '#3B281E',
  inkWidth: 2.3,
  headScale: 1.0,
  cheekPlushness: 0.55,
  slots: {
    slot_hair_back: { templateId: 'none', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
    slot_head_base: { templateId: 'puffy_biscuit_24h', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
    slot_face_features: { templateId: 'none', colorHex: '#3B281E', patternId: 'flat_matte', scale: 1.0 },
    slot_hair_front: { templateId: 'none', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
    slot_headwear: { templateId: 'none', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
    slot_torso_base: { templateId: 'plush_chibi_21h_torso', colorHex: '#F4E7D8', patternId: 'flat_matte', scale: 1.0 },
    slot_top_garment: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_apron_overlay: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_bag_strap: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_sleeve_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_sleeve_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_hand_prop: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_leg_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_leg_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_far_shoe: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_sleeve_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_sleeve_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_hand_prop: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_leg_upper: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_leg_lower: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
    slot_near_shoe: { templateId: 'none', colorHex: '#F7F1E5', patternId: 'flat_matte', scale: 1.0 },
  },
};

export const LAYER_TIERS: {
  id: LayerTierId;
  label: string;
  accentHex: string;
  badgeClass: string;
}[] = [
  {
    id: 'T1',
    label: 'Baseline & Rig',
    accentHex: '#4FB1A5',
    badgeClass: 'bg-[#4FB1A5]/20 border-[#4FB1A5]/60 text-[#8CE2D7]',
  },
  {
    id: 'T2',
    label: 'Face & Hair',
    accentHex: '#E87A3E',
    badgeClass: 'bg-[#E87A3E]/20 border-[#E87A3E]/60 text-[#F5B089]',
  },
  {
    id: 'T3',
    label: 'Wardrobe',
    accentHex: '#E3B261',
    badgeClass: 'bg-[#E3B261]/20 border-[#E3B261]/60 text-[#F5D293]',
  },
  {
    id: 'T4',
    label: 'Overhang',
    accentHex: '#8FB369',
    badgeClass: 'bg-[#8FB369]/20 border-[#8FB369]/60 text-[#C1DE9F]',
  },
  {
    id: 'T5',
    label: 'Accessories',
    accentHex: '#C4512D',
    badgeClass: 'bg-[#C4512D]/25 border-[#C4512D]/65 text-[#F4A690]',
  },
];

// Exact 23-Layer Specification Manifest (All customization slots clean/empty by default)
export const LAYER_MANIFEST: LayerManifestEntry[] = [
  // T1: Baseline & Rig
  { id: 'base_farArm', num: '01', tier: 'T1', label: 'Baseline Far Arm & Hand', anchorBone: 'farElbow', sideTag: 'FAR' },
  { id: 'base_farLeg', num: '02', tier: 'T1', label: 'Baseline Far Leg & Foot', anchorBone: 'farKnee', sideTag: 'FAR' },
  { id: 'base_torso', num: '03', tier: 'T1', label: 'Baseline Pelvis & Torso', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'base_nearLeg', num: '04', tier: 'T1', label: 'Baseline Near Leg & Foot', anchorBone: 'nearKnee', sideTag: 'NEAR' },
  { id: 'base_head', num: '05', tier: 'T1', label: 'Baseline 2.4H Head', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'base_nearArm', num: '06', tier: 'T1', label: 'Baseline Near Arm & Hand', anchorBone: 'nearElbow', sideTag: 'NEAR' },
  // T2: Face & Hair (Empty Slot Hooks)
  { id: 'hairBack', num: '07', tier: 'T2', label: 'Slot · Hair Back (Spring)', anchorBone: 'hairBackSpring', sideTag: 'CENTER' },
  { id: 'faceFeatures', num: '08', tier: 'T2', label: 'Slot · Facial Features', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'hairFront', num: '09', tier: 'T2', label: 'Slot · Hair Front / Fringe', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  // T3: Wardrobe (Empty Slot Hooks)
  { id: 'wardrobe_farSleeve', num: '10', tier: 'T3', label: 'Slot · Top Far Sleeve', anchorBone: 'farElbow', sideTag: 'FAR' },
  { id: 'wardrobe_farLeg', num: '11', tier: 'T3', label: 'Slot · Bottom & Shoe (Far)', anchorBone: 'farKnee', sideTag: 'FAR' },
  { id: 'wardrobe_top', num: '12', tier: 'T3', label: 'Slot · Top Torso', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'wardrobe_nearLeg', num: '13', tier: 'T3', label: 'Slot · Bottom & Shoe (Near)', anchorBone: 'nearKnee', sideTag: 'NEAR' },
  { id: 'wardrobe_nearSleeve', num: '14', tier: 'T3', label: 'Slot · Top Near Sleeve', anchorBone: 'nearElbow', sideTag: 'NEAR' },
  // T4: Overhang (Empty Slot Hooks)
  { id: 'outer_farSleeve', num: '15', tier: 'T4', label: 'Slot · Outer Far Sleeve', anchorBone: 'farElbow', sideTag: 'FAR' },
  { id: 'outer_apron', num: '16', tier: 'T4', label: 'Slot · Overhang Overlay (Spring)', anchorBone: 'apronSpring', sideTag: 'CENTER' },
  { id: 'outer_coat', num: '17', tier: 'T4', label: 'Slot · Outer Torso', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'outer_nearSleeve', num: '18', tier: 'T4', label: 'Slot · Outer Near Sleeve', anchorBone: 'nearElbow', sideTag: 'NEAR' },
  // T5: Accessories (Empty Slot Hooks)
  { id: 'acc_glasses', num: '19', tier: 'T5', label: 'Slot · Eyewear', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'acc_hat', num: '20', tier: 'T5', label: 'Slot · Headwear', anchorBone: 'head_pivot', sideTag: 'CENTER' },
  { id: 'acc_gloves', num: '21', tier: 'T5', label: 'Slot · Handwear', anchorBone: 'nearHand', sideTag: 'CENTER' },
  { id: 'acc_satchel', num: '22', tier: 'T5', label: 'Slot · Crossbody Strap', anchorBone: 'chest_pivot', sideTag: 'CENTER' },
  { id: 'acc_prop', num: '23', tier: 'T5', label: 'Slot · Held Prop Socket', anchorBone: 'prop_socket', sideTag: 'FAR' },
];

export const LAYER_BY_ID: Record<RenderSlotId, LayerManifestEntry> = Object.fromEntries(
  LAYER_MANIFEST.map((m) => [m.id, m])
) as Record<RenderSlotId, LayerManifestEntry>;

// ============================================================================
// 2. DYNAMIC CAMERA-DIRECTION-AWARE 23-LAYER DEPTH SOLVER
// ============================================================================

const FRONT_34_BASE_ORDER: RenderSlotId[] = [
  'hairBack',
  'base_farArm',
  'wardrobe_farSleeve',
  'outer_farSleeve',
  'base_farLeg',
  'wardrobe_farLeg',
  'base_torso',
  'base_nearLeg',
  'wardrobe_nearLeg',
  'wardrobe_top',
  'outer_apron',
  'outer_coat',
  'acc_satchel',
  'base_head',
  'faceFeatures',
  'acc_glasses',
  'hairFront',
  'acc_hat',
  'acc_prop',
  'base_nearArm',
  'wardrobe_nearSleeve',
  'outer_nearSleeve',
  'acc_gloves',
];

const BACK_34_BASE_ORDER: RenderSlotId[] = [
  'acc_prop',
  'base_farArm',
  'wardrobe_farSleeve',
  'outer_farSleeve',
  'base_nearLeg',
  'wardrobe_nearLeg',
  'base_farLeg',
  'wardrobe_farLeg',
  'base_torso',
  'wardrobe_top',
  'outer_apron',
  'outer_coat',
  'acc_satchel',
  'base_nearArm',
  'wardrobe_nearSleeve',
  'outer_nearSleeve',
  'acc_gloves',
  'base_head',
  'faceFeatures',
  'acc_glasses',
  'hairFront',
  'hairBack',
  'acc_hat',
];

const BACK_34_CULLED: RenderSlotId[] = [];

const DEFAULT_MANIFEST_INDEX: Record<RenderSlotId, number> = Object.fromEntries(
  LAYER_MANIFEST.map((m, idx) => [m.id, idx])
) as Record<RenderSlotId, number>;

export function solveDynamicDepthOrder(
  direction: Direction4,
  userLayerOrder: RenderSlotId[],
  useManualOrderOverride: boolean
): SolvedDepthResult {
  const meta = DIRECTION_META[direction];
  const isBack = meta.orientation === 'BACK_34';
  const culled = new Set<RenderSlotId>(isBack ? BACK_34_CULLED : []);

  let ordered: RenderSlotId[];
  if (useManualOrderOverride) {
    ordered = userLayerOrder.filter((id) => !culled.has(id));
  } else {
    const baseTable = isBack ? BACK_34_BASE_ORDER : FRONT_34_BASE_ORDER;
    const baseRank = Object.fromEntries(baseTable.map((id, idx) => [id, idx])) as Record<
      RenderSlotId,
      number
    >;
    const userIndex = Object.fromEntries(userLayerOrder.map((id, idx) => [id, idx])) as Record<
      RenderSlotId,
      number
    >;

    ordered = baseTable
      .filter((id) => !culled.has(id))
      .sort((a, b) => {
        const biasA = ((userIndex[a] ?? 0) - DEFAULT_MANIFEST_INDEX[a]) * 0.45;
        const biasB = ((userIndex[b] ?? 0) - DEFAULT_MANIFEST_INDEX[b]) * 0.45;
        return baseRank[a] + biasA - (baseRank[b] + biasB);
      });
  }

  const rankMap = {} as Record<RenderSlotId, number>;
  for (const entry of LAYER_MANIFEST) {
    rankMap[entry.id] = -1;
  }
  ordered.forEach((id, idx) => {
    rankMap[id] = idx + 1;
  });

  return {
    ordered,
    culled,
    rankMap,
    invertedLimbs: meta.mirror,
  };
}

// ============================================================================
// 3. 2.4H ISOMETRIC 3/4 SKELETON HIERARCHY, FK SOLVER & DRAGGABLE NODES
// ============================================================================

export const BONE_HIERARCHY: BoneDef[] = [
  { id: 'root', label: 'Root (Floor Datum)', parent: null, restX: 0, restY: 0, restRotation: 0, length: 0 },
  { id: 'pelvis_root', label: 'Root Pelvis Pivot', parent: 'root', restX: 0, restY: -62, restRotation: 0, length: 19, minDeg: -24, maxDeg: 24 },
  { id: 'chest_pivot', label: 'Mid-Spine / Chest Pivot', parent: 'pelvis_root', restX: 0, restY: -19, restRotation: 0, length: 26, minDeg: -30, maxDeg: 30 },
  { id: 'neck_pivot', label: 'Neck Pivot', parent: 'chest_pivot', restX: 1.2, restY: -26, restRotation: 0, length: 7.5, minDeg: -22, maxDeg: 22 },
  { id: 'head_pivot', label: 'Head Pivot (2.1H)', parent: 'neck_pivot', restX: 0, restY: -7.5, restRotation: 0, length: 88, minDeg: -36, maxDeg: 36 },

  { id: 'hairBackSpring', label: 'Hair Back Spring', parent: 'head_pivot', restX: -3, restY: -44, restRotation: 0, length: 46, isSpring: true },
  { id: 'apronSpring', label: 'Apron Hem Spring', parent: 'pelvis_root', restX: 0, restY: -12, restRotation: 0, length: 30, isSpring: true },

  // ~35° Isometric depth-staggered shoulders (Far tucked higher/partially occluded, Near foreground)
  { id: 'farShoulder', label: 'Shoulder (Far)', parent: 'chest_pivot', restX: 19.2, restY: -22.2, restRotation: -0.18, length: 21, minDeg: -155, maxDeg: 85 },
  { id: 'farElbow', label: 'Elbow (Far)', parent: 'farShoulder', restX: 0, restY: 21, restRotation: -0.16, length: 19, minDeg: -135, maxDeg: 45 },
  { id: 'farHand', label: 'Wrist (Far)', parent: 'farElbow', restX: 0, restY: 19, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },
  { id: 'prop_socket', label: 'Prop Socket (Level)', parent: 'farHand', restX: 6.5, restY: -1.0, restRotation: 0, length: 14, minDeg: -55, maxDeg: 55 },

  { id: 'nearShoulder', label: 'Shoulder (Near)', parent: 'chest_pivot', restX: -21.2, restY: -18.8, restRotation: 0.14, length: 21, minDeg: -85, maxDeg: 155 },
  { id: 'nearElbow', label: 'Elbow (Near)', parent: 'nearShoulder', restX: 0, restY: 21, restRotation: -0.12, length: 19, minDeg: -135, maxDeg: 45 },
  { id: 'nearHand', label: 'Wrist (Near)', parent: 'nearElbow', restX: 0, restY: 19, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },

  // ~30° Isometric floor-ring staggered hips + ball-of-foot toe roll pivots
  { id: 'farHip', label: 'Hip (Far)', parent: 'pelvis_root', restX: 12.0, restY: -2.2, restRotation: -0.02, length: 26, minDeg: -115, maxDeg: 65 },
  { id: 'farKnee', label: 'Knee (Far)', parent: 'farHip', restX: 0, restY: 26, restRotation: 0.03, length: 24, minDeg: -15, maxDeg: 125 },
  { id: 'farFoot', label: 'Ankle (Far)', parent: 'farKnee', restX: 0, restY: 24, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },
  { id: 'farToe', label: 'Toe Roll Pivot (Far)', parent: 'farFoot', restX: 8.5, restY: 7.5, restRotation: 0, length: 9, minDeg: -40, maxDeg: 45 },

  { id: 'nearHip', label: 'Hip (Near)', parent: 'pelvis_root', restX: -10.8, restY: 4.8, restRotation: 0.02, length: 26, minDeg: -115, maxDeg: 65 },
  { id: 'nearKnee', label: 'Knee (Near)', parent: 'nearHip', restX: 0, restY: 26, restRotation: -0.02, length: 24, minDeg: -15, maxDeg: 125 },
  { id: 'nearFoot', label: 'Ankle (Near)', parent: 'nearKnee', restX: 0, restY: 24, restRotation: 0, length: 10, minDeg: -45, maxDeg: 45 },
  { id: 'nearToe', label: 'Toe Roll Pivot (Near)', parent: 'nearFoot', restX: 8.5, restY: 7.5, restRotation: 0, length: 9, minDeg: -40, maxDeg: 45 },
];

export const BONE_BY_ID: Record<BoneId, BoneDef> = Object.fromEntries(
  BONE_HIERARCHY.map((b) => [b.id, b])
) as Record<BoneId, BoneDef>;

// Interactive joint nodes drawn on the skeleton overlay
export const INTERACTIVE_NODES: DraggableNodeSpec[] = [
  { id: 'headNode', label: 'head_pivot', boneForPosition: 'head_pivot', tipOffsetY: -46, targetRotateBone: 'head_pivot', pivotBone: 'head_pivot', upwardAim: true, isPrimaryOrange: true },
  { id: 'neckNode', label: 'neck_pivot', boneForPosition: 'neck_pivot', targetRotateBone: 'neck_pivot', pivotBone: 'chest_pivot', upwardAim: true, isPrimaryOrange: true },
  { id: 'chestNode', label: 'chest_pivot', boneForPosition: 'chest_pivot', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true, isPrimaryOrange: true },
  { id: 'pelvisNode', label: 'pelvis_root', boneForPosition: 'pelvis_root', targetRotateBone: 'pelvis_root', pivotBone: 'root', upwardAim: true, isPrimaryOrange: true },
  { id: 'shoulderR', label: 'Shoulder Far', boneForPosition: 'farShoulder', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true },
  { id: 'elbowR', label: 'Elbow Far', boneForPosition: 'farElbow', targetRotateBone: 'farShoulder', pivotBone: 'farShoulder' },
  { id: 'wristR', label: 'Wrist Far', boneForPosition: 'farHand', targetRotateBone: 'farElbow', pivotBone: 'farElbow' },
  { id: 'propNode', label: 'prop_socket', boneForPosition: 'prop_socket', targetRotateBone: 'prop_socket', pivotBone: 'farHand', isPropSocket: true },
  { id: 'shoulderL', label: 'Shoulder Near', boneForPosition: 'nearShoulder', targetRotateBone: 'chest_pivot', pivotBone: 'pelvis_root', upwardAim: true },
  { id: 'elbowL', label: 'Elbow Near', boneForPosition: 'nearElbow', targetRotateBone: 'nearShoulder', pivotBone: 'nearShoulder' },
  { id: 'wristL', label: 'Wrist Near', boneForPosition: 'nearHand', targetRotateBone: 'nearElbow', pivotBone: 'nearElbow' },
  { id: 'kneeR', label: 'Knee Far', boneForPosition: 'farKnee', targetRotateBone: 'farHip', pivotBone: 'farHip' },
  { id: 'ankleR', label: 'Ankle Far', boneForPosition: 'farFoot', targetRotateBone: 'farKnee', pivotBone: 'farKnee' },
  { id: 'toeR', label: 'toe_pivot (Far)', boneForPosition: 'farToe', targetRotateBone: 'farToe', pivotBone: 'farFoot', isPrimaryOrange: true, isToePivot: true },
  { id: 'kneeL', label: 'Knee Near', boneForPosition: 'nearKnee', targetRotateBone: 'nearHip', pivotBone: 'nearHip' },
  { id: 'ankleL', label: 'Ankle Near', boneForPosition: 'nearFoot', targetRotateBone: 'nearKnee', pivotBone: 'nearKnee' },
  { id: 'toeL', label: 'toe_pivot (Near)', boneForPosition: 'nearToe', targetRotateBone: 'nearToe', pivotBone: 'nearFoot', isPrimaryOrange: true, isToePivot: true },
];

export function createSpringStates(): Record<'hairBackSpring' | 'apronSpring', SpringBoneState> {
  return {
    hairBackSpring: { angle: 0, vel: 0, prevParentX: 0, prevParentY: 0, initialized: false },
    apronSpring: { angle: 0, vel: 0, prevParentX: 0, prevParentY: 0, initialized: false },
  };
}

export function solveSkeletonFK(
  orientation: ViewOrientation,
  poseOverrides: Partial<Record<BoneId, LocalBonePose>>,
  manualAngles: Partial<Record<BoneId, number>>,
  rigParams: ParametricRigConfig,
  postureParams: PostureRigConfig,
  layerOffsets: LayerOffsetsConfig,
  springs: Record<'hairBackSpring' | 'apronSpring', SpringBoneState>,
  dt: number
): Record<BoneId, WorldBoneTransform> {
  const world = {} as Record<BoneId, WorldBoneTransform>;
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  // Keep boots planted cleanly on FLOOR DATUM (Y = 0.0H / 0.00m) as legLength & floorContactY adjust
  const legDeltaY = (rigParams.legLength - 1.0) * 50 - rigParams.floorContactY;
  const torsoHeightDelta = (rigParams.heightRatio - 1.0) * 26;
  const deg2rad = Math.PI / 180;
  // Flip posture lean sign cleanly in BACK_34 so forward lean always leans along facing diagonal (+X)
  const facingSign = 1;

  // 2.5D Cylindrical Body Yaw projection (-45° .. +45° around 3/4 stance)
  const bodyYawRad = postureParams.bodyYaw * deg2rad;
  const bodyRollRad = postureParams.bodyRoll * deg2rad;
  const bodyPitchRad = postureParams.bodyPitch * deg2rad;
  const baseBodyAzimuth = orientation === 'FRONT_34' ? -0.44 : 0.92;
  const effBodyAzimuth = baseBodyAzimuth + bodyYawRad;
  const cosBodyYaw = Math.cos(effBodyAzimuth);
  const sinBodyYaw = Math.sin(effBodyAzimuth);

  // 2.5D Head Pitch vertical foreshortening
  const headPitchRad = postureParams.headPitch * deg2rad;
  const headPitchScaleY = 1 - Math.abs(Math.sin(headPitchRad)) * 0.12;

  for (const bone of BONE_HIERARCHY) {
    const ov = poseOverrides[bone.id];
    const manualRot = manualAngles[bone.id] ?? 0;

    let lx = bone.restX + (ov?.dx ?? 0);
    let ly = bone.restY + (ov?.dy ?? 0);
    let lrot = bone.restRotation + (ov?.rot ?? 0) + manualRot;
    let lsx = ov?.scaleX ?? 1;
    let lsy = ov?.scaleY ?? 1;

    // Apply Rig Sculptor Arm Rest Splay & Elbow Bend Bias cleanly across both orientations
    if (bone.id === 'nearShoulder') {
      lrot += rigParams.armRestSplay * deg2rad;
    } else if (bone.id === 'farShoulder') {
      lrot -= rigParams.armRestSplay * deg2rad;
    } else if (bone.id === 'nearElbow' || bone.id === 'farElbow') {
      lrot += rigParams.elbowBendBias * deg2rad;
    }

    // 3D Cylindrical Socket Projection for Shoulders & Hips driven by Body Yaw
    // ~70° oblique rear-side profile in BACK_34 (farShoulder lx ≈ +14 tucked behind chest, nearShoulder lx ≈ -8 near centerline)
    const isBack34 = orientation === 'BACK_34';
    const shoulderRadiusX = (isBack34 ? 18.2 : 21.8) * rigParams.shoulderWidth * (1 + rigParams.torsoTaper * 0.28);
    const shoulderCenterOffsetX = isBack34 ? 3.2 : 0;
    const shoulderDepthY = isBack34 ? 4.4 : 3.8;
    const hipRadiusX = (isBack34 ? 10.6 : 12.6) * rigParams.pelvisWidth;
    const hipDepthY = isBack34 ? 4.8 : 3.8;

    if (bone.id === 'farShoulder') {
      lx = shoulderCenterOffsetX + shoulderRadiusX * cosBodyYaw + (ov?.dx ?? 0);
      ly = (-20.8 - (isBack34 ? 1.4 : 0) + shoulderDepthY * sinBodyYaw) * rigParams.heightRatio + (ov?.dy ?? 0);
    } else if (bone.id === 'nearShoulder') {
      lx = shoulderCenterOffsetX - shoulderRadiusX * cosBodyYaw + (ov?.dx ?? 0);
      ly = (-20.4 - shoulderDepthY * sinBodyYaw) * rigParams.heightRatio + (ov?.dy ?? 0);
    } else if (bone.id === 'farHip') {
      lx = hipRadiusX * cosBodyYaw + (ov?.dx ?? 0);
      ly = (isBack34 ? -1.4 : 1.3) + hipDepthY * sinBodyYaw + (ov?.dy ?? 0);
    } else if (bone.id === 'nearHip') {
      lx = -hipRadiusX * cosBodyYaw + (ov?.dx ?? 0);
      ly = (isBack34 ? 2.6 : 1.3) - hipDepthY * sinBodyYaw + (ov?.dy ?? 0);
    } else if (bone.id === 'neck_pivot') {
      lx = (isBack34 ? 2.4 : -2.4 * sinBodyYaw) + (ov?.dx ?? 0);
      ly = bone.restY * rigParams.heightRatio + (ov?.dy ?? 0);
    }

    // Parametric rig dimensions & 2.5D Pitch / Yaw / Roll posture sliders
    if (bone.id === 'pelvis_root') {
      ly -= legDeltaY;
      lrot += (postureParams.wholeBodyTilt + postureParams.bodyRoll * 0.35) * deg2rad * facingSign;
    } else if (bone.id === 'chest_pivot') {
      ly = bone.restY - torsoHeightDelta * 0.35 + (ov?.dy ?? 0);
      lrot += (postureParams.chestLean + postureParams.bodyPitch * 0.55 + postureParams.bodyRoll * 0.65) * deg2rad * facingSign;
      lsy *= 1 - Math.abs(Math.sin(bodyPitchRad)) * 0.08;
    } else if (bone.id === 'neck_pivot') {
      lrot += (postureParams.headTilt * 0.35 + postureParams.headRoll * 0.3) * deg2rad * facingSign;
    } else if (bone.id === 'head_pivot') {
      lrot += (postureParams.headTilt * 0.65 + postureParams.headRoll * 0.7) * deg2rad * facingSign;
      lsx *= rigParams.headHeight;
      lsy *= rigParams.headHeight * headPitchScaleY;
    } else if (bone.id === 'hairBackSpring') {
      // Hair back spring lives inside head_pivot hierarchy; local offset stays anchored to head_pivot (0,0)
      lx = bone.restX + (ov?.dx ?? 0);
      ly = bone.restY + (ov?.dy ?? 0);
    } else if (bone.id === 'farShoulder' || bone.id === 'nearShoulder') {
      lsy *= rigParams.armLength;
    } else if (bone.id === 'farElbow' || bone.id === 'nearElbow') {
      ly = bone.restY * rigParams.armLength + (ov?.dy ?? 0);
    } else if (bone.id === 'farHand' || bone.id === 'nearHand') {
      ly = bone.restY * rigParams.armLength + (ov?.dy ?? 0);
      lsy /= rigParams.armLength;
    } else if (bone.id === 'prop_socket') {
      lx += layerOffsets.propSocketX;
      ly += layerOffsets.propSocketY;
    } else if (bone.id === 'farHip' || bone.id === 'nearHip') {
      lsy *= rigParams.legLength;
    } else if (bone.id === 'farKnee' || bone.id === 'nearKnee') {
      ly = bone.restY * rigParams.legLength + (ov?.dy ?? 0);
    } else if (bone.id === 'farFoot' || bone.id === 'nearFoot') {
      ly = bone.restY * rigParams.legLength + (ov?.dy ?? 0);
      lsy /= rigParams.legLength;
    } else if (bone.id === 'apronSpring') {
      ly += layerOffsets.apronOffset;
    }

    if (bone.parent === null) {
      world[bone.id] = { x: lx, y: ly, rotation: lrot, scaleX: lsx, scaleY: lsy };
      continue;
    }

    const parentW = world[bone.parent];
    const cosP = Math.cos(parentW.rotation);
    const sinP = Math.sin(parentW.rotation);

    const wx = parentW.x + (lx * parentW.scaleX * cosP - ly * parentW.scaleY * sinP);
    const wy = parentW.y + (lx * parentW.scaleX * sinP + ly * parentW.scaleY * cosP);

    if (bone.isSpring && (bone.id === 'hairBackSpring' || bone.id === 'apronSpring')) {
      const s = springs[bone.id];
      if (!s.initialized) {
        s.prevParentX = wx;
        s.prevParentY = wy;
        s.initialized = true;
      }
      const vx = (wx - s.prevParentX) / safeDt;
      const vy = (wy - s.prevParentY) / safeDt;
      s.prevParentX = wx;
      s.prevParentY = wy;

      const bounceMult = bone.id === 'hairBackSpring' ? layerOffsets.hairBounce : 0.85;
      const impulse = Math.max(-0.65, Math.min(0.65, (-vx * 0.0042 + vy * 0.0018) * bounceMult));
      const targetAngle = impulse - parentW.rotation * 0.35 * bounceMult;
      const stiffness = 78;
      const damping = 7.6;
      const accel = (targetAngle - s.angle) * stiffness - s.vel * damping;
      s.vel += accel * safeDt;
      s.angle += s.vel * safeDt;
      s.angle = Math.max(-0.48, Math.min(0.48, s.angle));
      lrot += s.angle;
    }

    // Independent Prop Orientation: auto-level carried mug/tray unless disabled or manually tilted
    let finalWorldRot = parentW.rotation + lrot;
    if (bone.id === 'prop_socket' && layerOffsets.propAutoLevel) {
      finalWorldRot = (ov?.rot ?? 0) + manualRot;
    }

    world[bone.id] = {
      x: wx,
      y: wy,
      rotation: finalWorldRot,
      scaleX: parentW.scaleX * lsx,
      scaleY: parentW.scaleY * lsy,
    };
  }

  return world;
}

// ============================================================================
// 4. ANIMATION ENGINE: Idle, Walk (Heel-to-Toe), Sit (Chair 90°), Wave, Sip
// ============================================================================

export function evaluateAnimationPreset(
  animId: AnimPresetId,
  timeSec: number,
  orientation: ViewOrientation
): {
  pose: Partial<Record<BoneId, LocalBonePose>>;
  isSitting: boolean;
} {
  const pose: Partial<Record<BoneId, LocalBonePose>> = {};
  let isSitting = false;

  if (animId === 'Idle') {
    const breath = Math.sin(timeSec * 2.3);
    pose.pelvis_root = { dy: breath * 1.3, rot: 0 };
    pose.chest_pivot = { rot: 0, dy: breath * 0.45 };
    pose.neck_pivot = { rot: 0 };
    pose.head_pivot = { rot: 0, dy: Math.sin(timeSec * 2.3 - 0.5) * 0.55 };

    pose.farHip = { dy: -breath * 0.7 };
    pose.nearHip = { dy: -breath * 0.7 };

    // Symmetrical relaxed baseline arm rest across FRONT_34 and BACK_34
    pose.nearShoulder = { rot: 0.06 + breath * 0.026 };
    pose.nearElbow = { rot: -0.08 };
    pose.farShoulder = { rot: -0.05 - breath * 0.026 };
    pose.farElbow = { rot: -0.08 };
  } else if (animId === 'Walk') {
    const freq = 6.6;
    const phase = timeSec * freq;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const bounce = Math.abs(s);

    // Dead-straight upright spine with subtle vertical bounce & head follow-through
    pose.pelvis_root = { dy: -2.8 * bounce + 0.9, rot: 0 };
    pose.chest_pivot = { rot: 0 };
    pose.neck_pivot = { rot: 0 };
    pose.head_pivot = { rot: 0, dy: -Math.abs(Math.sin(phase - 0.45)) * 1.15 };

    const farLift = Math.max(0, -s) * 5.2;
    const nearLift = Math.max(0, s) * 5.2;
    const farHeelRoll = Math.max(0, c) * 0.42;
    const nearHeelRoll = Math.max(0, -c) * 0.42;

    if (orientation === 'FRONT_34') {
      pose.farHip = { rot: -c * 0.24, dx: c * 1.4, dy: -farLift + c * 2.1 };
      pose.farKnee = { rot: 0.14 + Math.max(0, -s) * 0.38 };
      pose.farFoot = { rot: -farHeelRoll * 0.55 };
      pose.farToe = { rot: farHeelRoll };

      pose.nearHip = { rot: c * 0.24, dx: -c * 1.4, dy: -nearLift - c * 2.1 };
      pose.nearKnee = { rot: 0.14 + Math.max(0, s) * 0.38 };
      pose.nearFoot = { rot: -nearHeelRoll * 0.55 };
      pose.nearToe = { rot: nearHeelRoll };

      pose.nearShoulder = { rot: -c * 0.32 };
      pose.nearElbow = { rot: -0.18 - Math.max(0, c) * 0.18 };
      pose.farShoulder = { rot: c * 0.32 };
      pose.farElbow = { rot: -0.18 - Math.max(0, -c) * 0.18 };
    } else {
      pose.nearHip = { rot: c * 0.23, dx: -c * 1.3, dy: -nearLift + c * 1.9 };
      pose.nearKnee = { rot: 0.14 + Math.max(0, s) * 0.36 };
      pose.nearFoot = { rot: -nearHeelRoll * 0.55 };
      pose.nearToe = { rot: nearHeelRoll };

      pose.farHip = { rot: -c * 0.23, dx: c * 1.3, dy: -farLift - c * 1.9 };
      pose.farKnee = { rot: 0.14 + Math.max(0, -s) * 0.36 };
      pose.farFoot = { rot: -farHeelRoll * 0.55 };
      pose.farToe = { rot: farHeelRoll };

      pose.nearShoulder = { rot: 0.08 + c * 0.26 };
      pose.nearElbow = { rot: -0.14 - Math.max(0, -c) * 0.16 };
      pose.farShoulder = { rot: -0.08 - c * 0.26 };
      pose.farElbow = { rot: -0.14 - Math.max(0, c) * 0.16 };
    }
  } else if (animId === 'Sit') {
    isSitting = true;
    const breath = Math.sin(timeSec * 1.9);
    pose.pelvis_root = { dy: 19.5 + breath * 0.6, rot: -0.04 };
    pose.chest_pivot = { rot: 0.11 + breath * 0.015 };
    pose.neck_pivot = { rot: -0.05 };
    pose.head_pivot = { rot: 0.04 + Math.sin(timeSec * 1.2) * 0.025 };

    if (orientation === 'FRONT_34') {
      pose.farHip = { dx: 3, dy: 2, rot: -1.16, scaleY: 0.72 };
      pose.farKnee = { dy: -2, rot: 1.18, scaleY: 0.94 };
      pose.farFoot = { rot: 0.06 };
      pose.farToe = { rot: 0.08 };

      pose.nearHip = { dx: 2, dy: 1, rot: -1.22, scaleY: 0.74 };
      pose.nearKnee = { dy: -2, rot: 1.24, scaleY: 0.94 };
      pose.nearFoot = { rot: 0.06 };
      pose.nearToe = { rot: 0.08 };

      pose.nearShoulder = { rot: 0.24 + breath * 0.02 };
      pose.nearElbow = { rot: -0.68 };
      pose.farShoulder = { rot: -0.18 };
      pose.farElbow = { rot: -0.58 };
    } else {
      pose.nearHip = { dx: 1, dy: 2, rot: -0.92, scaleY: 0.62 };
      pose.nearKnee = { dy: -2, rot: 0.96, scaleY: 0.92 };
      pose.farHip = { dx: 2, dy: 1, rot: -0.96, scaleY: 0.64 };
      pose.farKnee = { dy: -2, rot: 1.0, scaleY: 0.92 };

      pose.nearShoulder = { rot: 0.22 };
      pose.nearElbow = { rot: -0.52 };
      pose.farShoulder = { rot: -0.14 };
      pose.farElbow = { rot: -0.45 };
    }
  } else if (animId === 'Wave') {
    const waveOsc = Math.sin(timeSec * 8.2);
    const breath = Math.sin(timeSec * 2.4);
    pose.pelvis_root = { dy: breath * 0.9 };
    pose.chest_pivot = { rot: 0.045 + waveOsc * 0.018 };
    pose.neck_pivot = { rot: -0.02 };
    pose.head_pivot = { rot: -0.09 + waveOsc * 0.035 };

    if (orientation === 'FRONT_34') {
      pose.nearShoulder = { rot: 2.15 + waveOsc * 0.12 };
      pose.nearElbow = { rot: -0.52 + waveOsc * 0.26 };
      pose.nearHand = { rot: waveOsc * 0.22 };
      pose.farShoulder = { rot: -0.08 };
      pose.farElbow = { rot: -0.12 };
    } else {
      pose.nearShoulder = { rot: 2.08 + waveOsc * 0.12 };
      pose.nearElbow = { rot: -0.45 + waveOsc * 0.24 };
      pose.farShoulder = { rot: -0.06 };
      pose.farElbow = { rot: -0.1 };
    }
  } else if (animId === 'Sip') {
    // Neutral socket-reach motion (no mug or facial expression coupled)
    const cycle = (timeSec % 3.4) / 3.4;
    let lift = 0;
    if (cycle < 0.25) {
      const t = cycle / 0.25;
      lift = t * t * (3 - 2 * t);
    } else if (cycle < 0.65) {
      lift = 1;
    } else if (cycle < 0.9) {
      const t = (cycle - 0.65) / 0.25;
      lift = 1 - t * t * (3 - 2 * t);
    }

    pose.pelvis_root = { dy: Math.sin(timeSec * 2.1) * 0.8 };
    pose.chest_pivot = { rot: -0.035 * lift };
    pose.neck_pivot = { rot: 0.04 * lift };
    pose.head_pivot = { rot: 0.08 * lift };

    if (orientation === 'FRONT_34') {
      pose.farShoulder = { dx: -3.5 * lift, dy: -2 * lift, rot: -0.12 - 0.92 * lift };
      pose.farElbow = { rot: -0.18 - 1.38 * lift };
      pose.prop_socket = { rot: -0.18 * lift };
      pose.nearShoulder = { rot: 0.08 + 0.05 * lift };
      pose.nearElbow = { rot: -0.12 - 0.1 * lift };
    } else {
      pose.farShoulder = { dx: -3 * lift, rot: -0.14 - 0.86 * lift };
      pose.farElbow = { rot: -0.18 - 1.28 * lift };
      pose.prop_socket = { rot: -0.15 * lift };
      pose.nearShoulder = { rot: 0.08 };
      pose.nearElbow = { rot: -0.1 };
    }
  }

  return { pose, isSitting };
}

// ============================================================================
// 5. VOLUMETRIC STORYBOOK VECTOR RENDERER (ALL 23 SEPARATED LAYERS)
// ============================================================================

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function boneMatrix(b: WorldBoneTransform): string {
  const cos = Math.cos(b.rotation);
  const sin = Math.sin(b.rotation);
  const a = (cos * b.scaleX).toFixed(4);
  const bVal = (sin * b.scaleX).toFixed(4);
  const c = (-sin * b.scaleY).toFixed(4);
  const d = (cos * b.scaleY).toFixed(4);
  return `matrix(${a} ${bVal} ${c} ${d} ${b.x.toFixed(2)} ${b.y.toFixed(2)})`;
}

function getInteractiveNodeWorldPos(
  node: DraggableNodeSpec,
  world: Record<BoneId, WorldBoneTransform>
): { x: number; y: number } {
  const b = world[node.boneForPosition];
  const ox = node.tipOffsetX ?? 0;
  const oy = node.tipOffsetY ?? 0;
  if (ox === 0 && oy === 0) {
    return { x: b.x, y: b.y };
  }
  const cos = Math.cos(b.rotation);
  const sin = Math.sin(b.rotation);
  return {
    x: b.x + ox * b.scaleX * cos - oy * b.scaleY * sin,
    y: b.y + ox * b.scaleX * sin + oy * b.scaleY * cos,
  };
}

// ============================================================================
// 6. PURE INLINE SVG TEXTURE <DEFS>, STICKER FILTER & BONE-ANCHORED SLOTS
// Zero Raster / Zero Blur · shape-rendering="geometricPrecision"
// ============================================================================

function StudioSvgDefs({ inkHex, inkWidth }: { inkHex: string; inkWidth: number }) {
  return (
    <defs>
      {/* 5 Pre-registered Vector Texture Patterns */}
      <pattern id="pat_flat_matte" width="16" height="16" patternUnits="userSpaceOnUse">
        <rect width="16" height="16" fill="transparent" />
      </pattern>

      <pattern id="pat_ribbed_knit" width="6" height="10" patternUnits="userSpaceOnUse">
        <line x1="2" y1="0" x2="2" y2="10" stroke="#2B1B17" strokeOpacity="0.14" strokeWidth="1.2" />
        <line x1="5" y1="0" x2="5" y2="10" stroke="#FFFDF8" strokeOpacity="0.18" strokeWidth="0.9" />
      </pattern>

      <pattern id="pat_striped_cotton" width="8" height="8" patternUnits="userSpaceOnUse">
        <line x1="0" y1="4" x2="8" y2="4" stroke="#2B1B17" strokeOpacity="0.12" strokeWidth="1.1" />
      </pattern>

      <pattern id="pat_woven_canvas" width="8" height="8" patternUnits="userSpaceOnUse">
        <path
          d="M0 4 H8 M4 0 V8"
          stroke="#2B1B17"
          strokeOpacity="0.11"
          strokeWidth="0.9"
          fill="none"
        />
        <rect x="0.8" y="0.8" width="1.6" height="1.6" fill="#FFFDF8" fillOpacity="0.12" />
      </pattern>

      <pattern id="pat_soft_wool" width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="2.5" cy="2.5" r="1.1" fill="#FFFDF8" fillOpacity="0.16" />
        <circle cx="7.5" cy="7.5" r="1.2" fill="#2B1B17" fillOpacity="0.12" />
        <path
          d="M1 8 Q3 6 5 8 T9 8"
          stroke="#2B1B17"
          strokeOpacity="0.11"
          strokeWidth="0.9"
          fill="none"
        />
      </pattern>

      {/* Subtle Vector Linear & Radial Shading Overlays */}
      <linearGradient id="shade_vertical_soft" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.22" />
        <stop offset="55%" stopColor="#FFFDF8" stopOpacity="0" />
        <stop offset="100%" stopColor="#2B1B17" stopOpacity="0.22" />
      </linearGradient>

      <linearGradient id="shade_iso_34" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.2" />
        <stop offset="65%" stopColor="#000000" stopOpacity="0" />
        <stop offset="100%" stopColor="#2B1B17" stopOpacity="0.24" />
      </linearGradient>

      <radialGradient id="shade_cheek_blush" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#EE9587" stopOpacity="0.58" />
        <stop offset="100%" stopColor="#EE9587" stopOpacity="0" />
      </radialGradient>

      {/* Reusable Universal Puffy Biscuit 2.4H Head & Baseline Vector Paths (anchored at head_pivot 0,0) */}
      <g id="tpl_puffy_biscuit_front_34">
        {/* Smooth round top cranium dome + plush lower-right cheek bulge ("Puffy Biscuit"), far ear completely hidden */}
        <path d="M -2 -96 C 28 -96, 47 -76, 47.5 -44 C 52.2 -20, 43.8 -2.2, 13.5 -0.2 C -17.5 1.4, -44.8 -12.0, -48.0 -40 C -50.8 -72, -31 -96, -2 -96 Z" />
        {/* Single tucked left-side ear flush with left cranium edge */}
        <path d="M -47.4 -39.5 C -56.2 -41.5, -59.0 -25.5, -50.0 -20.2 C -46.6 -18.4, -44.2 -21.0, -44.8 -25.5" />
      </g>

      <g id="tpl_puffy_biscuit_back_34">
        {/* ~70° Rear-Side Profile: Full rounded rear cranium dome (-X) with subtle chibi forehead, nose/cheek contour, and soft chin peeking out (+X) */}
        <path d="M -6 -96 C 19 -96, 36 -83, 41.5 -60 C 44.5 -49, 43.5 -40, 45.2 -34.5 C 47.4 -31.8, 46.8 -28.2, 43.2 -26.8 C 44.6 -17.5, 38.2 -4.5, 19.5 -0.8 C -6.5 2.0, -37.5 -9.5, -45.5 -38 C -51.5 -68, -33 -96, -6 -96 Z" />
        {/* Centered rear-side ear (cx ≈ 10, cy ≈ -34) sitting naturally between rear skull and cheek profile */}
        <path d="M 7.5 -41.5 C 15.8 -42.5, 16.5 -26.5, 8.2 -25.8 C 4.8 -25.5, 4.2 -29.5, 5.2 -33.5" />
      </g>

      {/* 2.1H Standard Chibi Upper Arm Capsule with Soft Organic Cubic Bézier Curves */}
      <path
        id="tpl_upper_arm"
        d="M -7.6 0 C -7.6 -4.6, -4.4 -7.6, 0 -7.6 C 4.4 -7.6, 7.6 -4.6, 7.6 0 C 8.0 7.2, 7.4 14.5, 6.4 21 C 6.4 24.8, 3.6 27.4, 0 27.4 C -3.6 27.4, -6.4 24.8, -6.4 21 C -7.4 14.5, -8.0 7.2, -7.6 0 Z"
      />

      {/* 2.1H Standard Chibi Forearm Capsule with Soft Organic Cubic Bézier Curves */}
      <path
        id="tpl_forearm"
        d="M -6.4 0 C -6.4 -3.8, -3.6 -6.4, 0 -6.4 C 3.6 -6.4, 6.4 -3.8, 6.4 0 C 6.8 6.5, 6.1 13.0, 5.2 19 C 5.2 22.0, 2.9 24.2, 0 24.2 C -2.9 24.2, -5.2 22.0, -5.2 19 C -6.1 13.0, -6.8 6.5, -6.4 0 Z"
      />

      {/* 2.1H Chibi Thumb-Mitten Hand:
          - Front 3/4: inner thumb curve facing forward (+X)
          - Rear 3/4 (01 NE / 02 NW): smooth back of mitten facing camera, thumb tucked inward away from viewer */}
      <path
        id="tpl_hand_mitten_front"
        d="M -4.6 -1.5 Q 0 -3.5 4.8 -1.5 C 6.4 -0.4, 7.6 1.6, 8.8 3.2 C 9.8 4.6, 8.8 6.8, 6.8 6.4 C 6.2 6.3, 5.8 5.9, 5.5 5.4 C 5.8 9.8, 3.6 13.0, -0.4 13.0 C -4.4 13.0, -6.5 9.6, -6.1 4.4 C -5.9 1.6, -5.4 -0.4, -4.6 -1.5 Z"
      />

      <path
        id="tpl_hand_mitten_back"
        d="M -4.6 -1.6 Q 0 -3.4 4.6 -1.6 C 5.8 0.2, 6.4 3.4, 6.0 7.4 C 5.6 11.2, 3.2 13.2, -0.2 13.2 C -3.6 13.2, -5.8 11.0, -6.0 7.2 C -6.2 3.4, -5.6 0.2, -4.6 -1.6 Z"
      />

      {/* 2.1H 90° Sit-Ready Plush Chibi Thigh (Smooth Cubic Bézier Taper, Zero Boxiness) */}
      <path
        id="tpl_thigh"
        d="M -9.8 0 C -9.8 -5.8, -5.6 -9.8, 0 -9.8 C 5.6 -9.8, 9.8 -5.8, 9.8 0 C 10.6 8.8, 9.6 18.0, 8.2 26 C 8.2 30.8, 4.6 34.2, 0 34.2 C -4.6 34.2, -8.2 30.8, -8.2 26 C -9.6 18.0, -10.6 8.8, -9.8 0 Z"
      />

      {/* 2.1H 90° Sit-Ready Plush Chibi Calf (Smooth Cubic Bézier Taper, Zero Boxiness) */}
      <path
        id="tpl_calf"
        d="M -8.0 0 C -8.0 -4.8, -4.6 -8.0, 0 -8.0 C 4.6 -8.0, 8.0 -4.8, 8.0 0 C 8.8 8.0, 7.8 16.5, 6.4 24 C 6.4 27.8, 3.6 30.4, 0 30.4 C -3.6 30.4, -6.4 27.8, -6.4 24 C -7.8 16.5, -8.8 8.0, -8.0 0 Z"
      />

      {/* 2.1H Rounded Stubby Chibi Shoe / Boot (Sole flush at Y = 11.2, Toe-Roll Pivot at 8.5, 7.5) */}
      <path
        id="tpl_foot"
        d="M -6.8 -2.2 Q 0 -3.6 6.4 -1.8 C 9.2 -0.6, 12.2 0.8, 15.6 2.8 C 18.2 4.4, 18.2 8.4, 15.2 10.2 C 11.4 11.4, -2.2 11.6, -7.2 10.2 C -9.6 9.2, -9.6 4.8, -8.2 1.2 C -7.8 -0.4, -7.4 -1.6, -6.8 -2.2 Z"
      />

      {/* Reusable Modular Slot Vector Templates for <PureSvgMaskedPart> */}
      <g id="tpl_slot_calibration_front">
        <circle cx="0" cy="0" r="6.5" />
        <path d="M -9 0 H 9 M 0 -9 V 9" />
      </g>
      <g id="tpl_slot_calibration_back">
        <rect x="-5.5" y="-5.5" width="11" height="11" rx="3" />
      </g>
      <path
        id="tpl_slot_sleeve_upper_vol"
        d="M -9.2 0 C -9.2 -5.5, -5.2 -9.0, 0 -9.0 C 5.2 -9.0, 9.2 -5.5, 9.2 0 C 9.8 7.5, 9.2 15.2, 8.2 21.8 C 8.2 25.6, 4.4 28.0, 0 28.0 C -4.4 28.0, -8.2 25.6, -8.2 21.8 C -9.2 15.2, -9.8 7.5, -9.2 0 Z"
      />
      <path
        id="tpl_slot_sleeve_lower_vol"
        d="M -8.2 0 C -8.2 -4.6, -4.6 -7.8, 0 -7.8 C 4.6 -7.8, 8.2 -4.6, 8.2 0 C 8.8 6.8, 8.4 13.5, 7.6 18.5 C 7.6 21.2, 3.8 23.0, 0 23.0 C -3.8 23.0, -7.6 21.2, -7.6 18.5 C -8.4 13.5, -8.8 6.8, -8.2 0 Z"
      />
      <path
        id="tpl_slot_leg_upper_vol"
        d="M -11.4 0 C -11.4 -6.6, -6.4 -11.2, 0 -11.2 C 6.4 -11.2, 11.4 -6.6, 11.4 0 C 12.2 9.0, 11.2 18.5, 9.8 26.5 C 9.8 31.2, 5.2 34.6, 0 34.6 C -5.2 34.6, -9.8 31.2, -9.8 26.5 C -11.2 18.5, -12.2 9.0, -11.4 0 Z"
      />
      <path
        id="tpl_slot_leg_lower_vol"
        d="M -9.6 0 C -9.6 -5.4, -5.4 -9.2, 0 -9.2 C 5.4 -9.2, 9.6 -5.4, 9.6 0 C 10.4 8.2, 9.6 16.5, 8.4 22.8 C 8.4 26.2, 4.4 28.6, 0 28.6 C -4.4 28.6, -8.4 26.2, -8.4 22.8 C -9.6 16.5, -10.4 8.2, -9.6 0 Z"
      />
      <path
        id="tpl_slot_boot_vol"
        d="M -7.6 -3.0 Q 0 -4.4 7.2 -2.4 C 10.2 -1.0, 13.4 0.6, 16.8 2.8 C 19.4 4.6, 19.4 8.8, 16.2 10.6 C 12.0 11.8, -2.6 12.0, -8.0 10.6 C -10.4 9.6, -10.4 4.8, -9.0 1.0 C -8.6 -0.8, -8.2 -2.2, -7.6 -3.0 Z"
      />

      {/* ==================================================================== */}
      {/* STEP 4: HEAD, HAIR, FACE & HEADWEAR VECTOR TEMPLATES (head_pivot 0,0)*/}
      {/* Chunky plush vinyl toy overpaint (+5px) & ear notch clearance         */}
      {/* ==================================================================== */}

      {/* 1A. slot_hair_back: short_bob_back (FRONT_34 & BACK_34) */}
      <g id="tpl_short_bob_back_front34">
        <path d="M -3 -102 C 33 -102, 54 -79, 55 -40 C 56 -16, 52 2, 43 8 C 36 11, 28 7, 25 2 C 12 5, -14 6, -34 10 C -46 12, -56 2, -55 -24 C -54 -30, -49 -34, -46 -32 C -45 -22, -54 -19, -56 -27 C -57 -72, -36 -102, -3 -102 Z" />
      </g>
      <g id="tpl_short_bob_back_rear34">
        <path d="M 0 -102 C 35 -102, 55 -78, 54 -38 C 53 -26, 48 -22, 45 -26 C 44 -34, 52 -36, 54 -25 C 55 -10, 50 4, 41 7 C 33 9, 25 4, 21 -1 C 10 3, -12 4, -26 6 C -42 8, -56 -2, -56 -36 C -56 -78, -35 -102, 0 -102 Z" />
        <path
          d="M -28 -8 C -10 -2, 8 -2, 22 -7 M -14 -94 C -24 -70, -28 -36, -24 -8 M 14 -94 C 22 -70, 26 -38, 22 -8"
          fill="none"
          strokeOpacity="0.28"
        />
      </g>

      {/* 1B. slot_hair_back: low_bun_back (FRONT_34 & BACK_34) */}
      <g id="tpl_low_bun_back_front34">
        {/* Plush spherical low bun tucked behind left-rear nape */}
        <circle cx="-48" cy="-14" r="16.5" />
        {/* Smooth overpainted rear hair cap */}
        <path d="M -2 -101 C 32 -101, 52 -78, 52 -42 C 52 -16, 36 -1, 12 1 C -16 2, -45 -9, -51 -36 C -54 -72, -34 -101, -2 -101 Z" />
      </g>
      <g id="tpl_low_bun_back_rear34">
        {/* Smooth rear hair cap with ear notch clearance on right-rear ear */}
        <path d="M 0 -101 C 34 -101, 53 -77, 52 -40 C 51 -28, 46 -24, 44 -28 C 43 -36, 50 -38, 52 -26 C 51 -11, 34 0, 6 1 C -24 2, -49 -12, -52 -40 C -54 -77, -34 -101, 0 -101 Z" />
        {/* Plush spherical low bun on rear-left nape */}
        <path d="M -36 -30 C -52 -32, -62 -18, -56 -4 C -50 9, -30 9, -23 -3 C -18 -13, -24 -28, -36 -30 Z" />
        <path
          d="M -46 -22 C -38 -20, -34 -12, -39 -5 M -16 -96 C -26 -72, -28 -44, -22 -22 M 16 -95 C 24 -72, 26 -46, 20 -20"
          fill="none"
          strokeOpacity="0.3"
        />
      </g>

      {/* 1C. slot_hair_back: wavy_long_back (connects to hairBackSpring for walk bounce) */}
      <g id="tpl_wavy_long_back_front34">
        <path d="M -2 -102 C 34 -102, 55 -78, 56 -38 C 57 -14, 62 4, 54 19 C 47 30, 34 26, 29 17 C 16 24, -10 26, -28 22 C -38 29, -54 27, -59 13 C -64 -2, -56 -20, -55 -40 C -54 -78, -35 -102, -2 -102 Z" />
      </g>
      <g id="tpl_wavy_long_back_rear34">
        <path d="M 0 -102 C 35 -102, 55 -77, 54 -38 C 53 -26, 48 -22, 45 -26 C 44 -34, 52 -36, 54 -25 C 56 -6, 61 11, 52 24 C 44 33, 31 28, 25 20 C 12 28, -12 28, -25 20 C -32 29, -46 33, -54 22 C -62 10, -56 -10, -55 -38 C -54 -77, -35 -102, 0 -102 Z" />
        <path
          d="M -22 -94 C -34 -62, -38 -20, -34 14 M 0 -98 C -4 -60, -4 -18, 0 18 M 22 -94 C 32 -62, 36 -20, 32 14"
          fill="none"
          strokeOpacity="0.28"
        />
      </g>

      {/* 2A. slot_face_features: cozy_dots (FRONT_34 full face + BACK_34 ~70° side temple/eyebrow peek) */}
      <g id="tpl_face_cozy_dots">
        {/* Soft brows */}
        <path d="M -18 -47 Q -12 -50 -6 -47" fill="none" strokeWidth="1.9" />
        <path d="M 16 -47 Q 22 -50 28 -47" fill="none" strokeWidth="1.9" />
        {/* Warm oval dot eyes with crisp catchlights */}
        <ellipse cx="-11.5" cy="-35.5" rx="3.4" ry="4.6" />
        <ellipse cx="21.5" cy="-35.5" rx="3.4" ry="4.6" />
        <circle cx="-12.6" cy="-37.2" r="1.15" fill="#FFFDF8" stroke="none" />
        <circle cx="20.4" cy="-37.2" r="1.15" fill="#FFFDF8" stroke="none" />
        {/* Tiny 3/4 nose curve & gentle U-smile */}
        <path d="M 6.5 -28.5 Q 8.5 -26.2 6.2 -24.5" fill="none" strokeWidth="1.6" />
        <path d="M 0.5 -19.5 Q 5.8 -14.8 11.2 -19.5" fill="none" strokeWidth="2.0" />
        {/* Subtle cheek highlight dashes */}
        <path
          d="M -23 -23 L -25 -20 M -19 -23 L -21 -20 M 25 -22 L 23 -19 M 29 -22 L 27 -19"
          fill="none"
          stroke="#E87A3E"
          strokeOpacity="0.7"
          strokeWidth="1.35"
        />
      </g>
      <g id="tpl_face_side_peek_rear34">
        {/* Subtle side eyebrow & outer eyelash/temple peek on +70° rear-side cheek */}
        <path d="M 32.5 -47.2 Q 37.8 -49.5 41.5 -46.8" fill="none" strokeWidth="1.8" />
        <ellipse cx="37.2" cy="-36.2" rx="2.1" ry="3.8" />
        <circle cx="37.8" cy="-37.6" r="0.85" fill="#FFFDF8" stroke="none" />
      </g>

      {/* 2B. slot_face_features: happy_arcs (^ ^ joyful eyes + warm open smile) */}
      <g id="tpl_face_happy_arcs">
        <path d="M -18 -46 Q -12 -49 -6 -46" fill="none" strokeWidth="1.8" />
        <path d="M 16 -46 Q 22 -49 28 -46" fill="none" strokeWidth="1.8" />
        {/* Curved ^ ^ joyful eyes */}
        <path d="M -16.5 -34.5 Q -11.5 -41.5 -6.5 -34.5" fill="none" strokeWidth="2.4" />
        <path d="M 16.5 -34.5 Q 21.5 -41.5 26.5 -34.5" fill="none" strokeWidth="2.4" />
        {/* Tiny 3/4 nose */}
        <path d="M 6.5 -28.2 Q 8.5 -26.0 6.2 -24.4" fill="none" strokeWidth="1.6" />
        {/* Warm open D-smile */}
        <path d="M -0.5 -20.2 Q 6.0 -19.2 12.2 -20.2 C 11.5 -12.8, 0.5 -12.8, -0.5 -20.2 Z" fill="#C4512D" />
      </g>

      {/* 2C. slot_face_features: glasses_scholar (dot eyes + crisp round wire-frame glasses) */}
      <g id="tpl_face_glasses_scholar">
        {/* Dot eyes */}
        <ellipse cx="-11.5" cy="-35.5" rx="3.1" ry="4.2" />
        <ellipse cx="21.5" cy="-35.5" rx="3.1" ry="4.2" />
        <circle cx="-12.5" cy="-37.0" r="1.05" fill="#FFFDF8" stroke="none" />
        <circle cx="20.5" cy="-37.0" r="1.05" fill="#FFFDF8" stroke="none" />
        {/* Gentle smile & nose */}
        <path d="M 6.5 -27.8 Q 8.3 -25.8 6.2 -24.2" fill="none" strokeWidth="1.5" />
        <path d="M 1.2 -19.2 Q 6.0 -15.4 10.8 -19.2" fill="none" strokeWidth="1.9" />
        {/* Round wire-frame glasses (#3B281E 1.6px stroke) with subtle lens tint */}
        <circle cx="-11.5" cy="-35.2" r="11.2" fill="#FFFDF8" fillOpacity="0.16" strokeWidth="1.65" />
        <circle cx="21.5" cy="-35.2" r="11.2" fill="#FFFDF8" fillOpacity="0.16" strokeWidth="1.65" />
        <path d="M -0.3 -36.2 Q 5.0 -38.4 10.3 -36.2" fill="none" strokeWidth="1.65" />
        <path d="M -22.7 -36.2 L -44.0 -33.5" fill="none" strokeWidth="1.65" />
      </g>
      <g id="tpl_face_glasses_side_rear34">
        {/* Side temple arm & foreshortened front lens rim peeking on +70° rear-side profile */}
        <ellipse cx="38.2" cy="-35.5" rx="4.2" ry="9.8" fill="#FFFDF8" fillOpacity="0.18" strokeWidth="1.65" />
        <path d="M 34.0 -35.8 L 12.2 -34.2" fill="none" strokeWidth="1.75" />
      </g>

      {/* 3A. slot_hair_front: parted_curtain (3/4 asymmetric parted bangs) */}
      <g id="tpl_hair_front_parted_curtain">
        <path d="M -3 -102 C 28 -102, 50 -81, 52 -46 C 52 -34, 49 -25, 45 -22 C 44 -36, 37 -52, 23 -63 C 16 -53, 8 -46, 2 -44 C 5 -54, 7 -64, 6 -72 C -4 -57, -19 -46, -34 -42 C -36 -28, -35 -14, -31 -4 C -42 -9, -51 -24, -52 -45 C -53 -79, -33 -102, -3 -102 Z" />
      </g>
      <g id="tpl_hair_side_fringe_rear34">
        {/* Side fringe & swept temple lock peeking forward in +70° rear-side view */}
        <path d="M -4 -101 C 22 -101, 41 -84, 45 -54 C 46 -46, 44 -39, 41 -36 C 39 -48, 33 -58, 24 -64 C 22 -52, 19 -40, 15 -28 C 9 -36, 6 -48, 6 -60 C -2 -68, -6 -84, -4 -101 Z" />
      </g>

      {/* 3B. slot_hair_front: blunt_fringe (chunky rounded chibi bangs tucked above brows) */}
      <g id="tpl_hair_front_blunt_fringe">
        <path d="M -3 -102 C 29 -102, 51 -80, 52 -45 C 52 -33, 49 -24, 45 -21 C 44 -35, 39 -48, 32 -55 C 24 -51, 15 -50, 7 -52 C 2 -49, -6 -49, -12 -52 C -20 -49, -28 -50, -34 -54 C -36 -36, -34 -18, -30 -5 C -42 -10, -51 -25, -52 -46 C -53 -80, -33 -102, -3 -102 Z" />
      </g>

      {/* 3C. slot_hair_front: messy_tuft (tousled plush front hair locks) */}
      <g id="tpl_hair_front_messy_tuft">
        <path d="M -12 -108 C -4 -104, 2 -101, 6 -107 C 14 -103, 21 -98, 25 -102 C 38 -94, 51 -77, 53 -52 C 57 -49, 60 -44, 55 -40 C 52 -33, 48 -26, 44 -23 C 43 -36, 38 -48, 30 -56 C 26 -48, 21 -44, 17 -43 C 18 -50, 17 -56, 14 -61 C 7 -50, -2 -44, -9 -43 C -7 -50, -6 -56, -8 -61 C -17 -51, -27 -46, -35 -45 C -36 -31, -34 -16, -30 -6 C -42 -11, -51 -24, -52 -42 C -58 -44, -61 -50, -54 -55 C -52 -78, -39 -96, -21 -102 C -18 -105, -15 -107, -12 -108 Z" />
      </g>

      {/* 4A. slot_headwear: newsboy_cap (puffy 8-panel barista cap + curved +45° 3/4 brim) */}
      <g id="tpl_hat_newsboy_front34">
        {/* Puffy slouch crown enveloping upper cranium */}
        <path d="M -4 -116 C 32 -116, 56 -98, 56 -72 C 56 -61, 46 -56, 26 -56 C -4 -56, -44 -58, -56 -68 C -60 -94, -38 -116, -4 -116 Z" />
        {/* Curved front brim angled along +45° 3/4 diagonal */}
        <path d="M -28 -68 C -4 -73, 34 -72, 59 -62 C 64 -59, 60 -52, 46 -50 C 22 -47, -12 -52, -31 -61 C -34 -64, -32 -67, -28 -68 Z" />
        {/* Crown button & 8-panel gore seam lines */}
        <ellipse cx="-3" cy="-116" rx="4.5" ry="2.6" />
        <path
          d="M -3 -114 C -24 -102, -36 -84, -36 -66 M -3 -114 C -10 -98, -12 -82, -10 -67 M -3 -114 C 14 -98, 22 -82, 22 -67 M -3 -114 C 32 -102, 44 -84, 44 -66"
          fill="none"
          strokeOpacity="0.45"
        />
      </g>
      <g id="tpl_hat_newsboy_rear34">
        {/* Puffy rear newsboy crown */}
        <path d="M 0 -116 C 36 -116, 58 -96, 56 -69 C 54 -58, 28 -54, 0 -54 C -28 -54, -54 -58, -56 -69 C -58 -96, -36 -116, 0 -116 Z" />
        {/* Side-peeking front visor edge on +135° rear-right */}
        <path d="M 48 -67 C 57 -65, 62 -61, 59 -56 C 55 -53, 47 -54, 43 -57" />
        {/* Rear leather adjuster strap & buckle + panel seams */}
        <rect x="-15" y="-63" width="30" height="7.5" rx="3.5" />
        <ellipse cx="0" cy="-116" rx="4.5" ry="2.6" />
        <path
          d="M 0 -114 C -26 -102, -38 -82, -38 -61 M 0 -114 C -10 -96, -12 -78, -11 -63 M 0 -114 C 10 -96, 12 -78, 11 -63 M 0 -114 C 26 -102, 38 -82, 38 -61"
          fill="none"
          strokeOpacity="0.45"
        />
      </g>

      {/* 4B. slot_headwear: knit_beanie (snug dome + folded ribbed cuff) */}
      <g id="tpl_hat_beanie_front34">
        {/* Knit dome */}
        <path d="M -2 -114 C 28 -114, 49 -94, 51 -67 L -53 -67 C -51 -94, -31 -114, -2 -114 Z" />
        {/* Folded ribbed cuff hugging top cranium */}
        <path d="M -53 -74 C -26 -68, 24 -68, 52 -74 C 55 -66, 54 -56, 50 -52 C 24 -47, -26 -47, -51 -52 C -55 -56, -56 -66, -53 -74 Z" />
        <path
          d="M -38 -70 V -50 M -22 -69 V -49 M -6 -68 V -48 M 10 -68 V -48 M 26 -69 V -49 M 40 -70 V -50"
          fill="none"
          strokeOpacity="0.4"
        />
      </g>
      <g id="tpl_hat_beanie_rear34">
        <path d="M 0 -114 C 30 -114, 51 -94, 52 -67 L -52 -67 C -51 -94, -30 -114, 0 -114 Z" />
        <path d="M -52 -74 C -24 -68, 24 -68, 52 -74 C 55 -66, 54 -56, 50 -52 C 24 -47, -24 -47, -50 -52 C -54 -56, -55 -66, -52 -74 Z" />
        <path
          d="M -38 -70 V -50 M -22 -69 V -49 M -6 -68 V -48 M 10 -68 V -48 M 26 -69 V -49 M 40 -70 V -50"
          fill="none"
          strokeOpacity="0.4"
        />
      </g>

      {/* 4C. slot_headwear: barista_visor (open-top café visor + curved front bill & rear strap) */}
      <g id="tpl_hat_visor_front34">
        {/* Headband */}
        <path d="M -51 -68 C -22 -61, 22 -61, 51 -68 L 51 -56 C 22 -49, -22 -49, -51 -56 Z" />
        {/* Curved front café bill */}
        <path d="M -24 -60 C 2 -65, 36 -63, 60 -52 C 63 -49, 57 -43, 42 -42 C 18 -40, -10 -46, -26 -54 Z" />
      </g>
      <g id="tpl_hat_visor_rear34">
        {/* Rear headband & elastic café strap */}
        <path d="M -51 -68 C -22 -61, 22 -61, 51 -68 L 51 -56 C 22 -49, -22 -49, -51 -56 Z" />
        <rect x="-14" y="-64" width="28" height="8" rx="4" />
        <path d="M 48 -58 C 56 -56, 61 -52, 57 -48 C 53 -45, 46 -47, 43 -50" />
      </g>

      {/* Dynamic Pure-Vector Sticker Die-Cut Outline Filter (feMorphology dilate + feFlood) */}
      <filter id="vector-sticker-cutout" x="-24%" y="-20%" width="148%" height="140%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="5.4" result="DILATED_OUTER" />
        <feFlood floodColor="#F7F1E5" floodOpacity="1" result="CREAM_FILL" />
        <feComposite in="CREAM_FILL" in2="DILATED_OUTER" operator="in" result="CREAM_SILHOUETTE" />

        <feMorphology in="SourceAlpha" operator="dilate" radius="6.2" result="DILATED_BEVEL" />
        <feFlood floodColor={inkHex} floodOpacity="0.28" result="BEVEL_INK" />
        <feComposite in="BEVEL_INK" in2="DILATED_BEVEL" operator="in" result="BEVEL_RING" />

        <feOffset in="DILATED_BEVEL" dx="2" dy="3.5" result="SHADOW_OFFSET" />
        <feFlood floodColor="#070E0E" floodOpacity="0.42" result="SHADOW_COLOR" />
        <feComposite in="SHADOW_COLOR" in2="SHADOW_OFFSET" operator="in" result="DROP_SHADOW" />

        <feMerge>
          <feMergeNode in="DROP_SHADOW" />
          <feMergeNode in="BEVEL_RING" />
          <feMergeNode in="CREAM_SILHOUETTE" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      {/* Reusable crisp ink style reference */}
      <g id="hr_ink_meta" data-ink={inkHex} data-width={inkWidth} />
    </defs>
  );
}

/**
 * Reusable Pure-SVG Masked Part Renderer for any Bone-Anchored Attachment Slot (<g>)
 * Automatically applies colorHex, <pattern> texture mask, shade_iso_34, and crisp inkHex outline
 */
function PureSvgMaskedPart({
  slotConfig,
  isFront,
  ink,
  sw,
}: {
  slotConfig: CharacterSkinSlotConfig;
  isFront: boolean;
  ink: string;
  sw: number;
}) {
  if (!slotConfig || slotConfig.templateId === 'none') return null;
  const tpl = SKIN_TEMPLATE_REGISTRY[slotConfig.templateId];
  if (!tpl) return null;
  const href = isFront ? tpl.frontHref : tpl.backHref;
  if (!href) return null;

  return (
    <g transform={`scale(${slotConfig.scale.toFixed(4)})`}>
      <use href={href} fill={slotConfig.colorHex} />
      <use href={href} fill={`url(#pat_${slotConfig.patternId})`} />
      <use href={href} fill="url(#shade_iso_34)" />
      <use
        href={href}
        fill="none"
        stroke={ink}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * Pure-SVG Baseline Arm Component (Upper Arm, Elbow Joint, Forearm, Mitten Hand & Bound Sleeve/Prop Slots)
 */
function PureSvgBaselineArm({
  dir,
  side,
  isFront,
  world,
  skinSlots,
  layerOpacity,
  isShown,
  ink,
  sw,
  jointFill,
  limbLightFill,
  limbShadeFill,
  propAutoLevel,
}: {
  dir: Direction4;
  side: 'FAR' | 'NEAR';
  isFront: boolean;
  world: Record<BoneId, WorldBoneTransform>;
  skinSlots: Record<BoneSlotId, CharacterSkinSlotConfig>;
  layerOpacity: Record<RenderSlotId, number>;
  isShown: boolean;
  ink: string;
  sw: number;
  jointFill: string;
  limbLightFill: string;
  limbShadeFill: string;
  propAutoLevel: boolean;
}) {
  const isNear = side === 'NEAR';
  const baseLayerId: RenderSlotId = isNear ? 'base_nearArm' : 'base_farArm';
  const op = layerOpacity[baseLayerId] ?? 1;
  const shoulderId: BoneId = isNear ? 'nearShoulder' : 'farShoulder';
  const elbowId: BoneId = isNear ? 'nearElbow' : 'farElbow';
  const handId: BoneId = isNear ? 'nearHand' : 'farHand';
  const upperSleeveSlotId: BoneSlotId = isNear ? 'slot_near_sleeve_upper' : 'slot_far_sleeve_upper';
  const lowerSleeveSlotId: BoneSlotId = isNear ? 'slot_near_sleeve_lower' : 'slot_far_sleeve_lower';
  const handPropSlotId: BoneSlotId = isNear ? 'slot_near_hand_prop' : 'slot_far_hand_prop';
  const isFrontFlank = isFront ? isNear : !isNear;
  const fill = isFrontFlank ? limbLightFill : limbShadeFill;
  const handTemplateHref = isFront ? '#tpl_hand_mitten_front' : '#tpl_hand_mitten_back';
  const handLevelDeg = -(world[handId].rotation * 180) / Math.PI;
  // In rear 3/4 (01 NE), tuck the subtle thumb nub inward toward the body center (away from camera)
  const rearThumbPath = isNear
    ? 'M 4.6 1.8 C 7.0 2.4, 7.6 4.8, 5.2 5.4'
    : 'M -4.6 1.8 C -7.0 2.4, -7.6 4.8, -5.2 5.4';

  return (
    <g>
      {isShown && (
        <g opacity={op}>
          <g transform={boneMatrix(world[shoulderId])}>
            <use href="#tpl_upper_arm" fill={fill} />
            <use href="#tpl_upper_arm" fill="url(#shade_iso_34)" />
            <use href="#tpl_upper_arm" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="0" cy="0" r="7.4" fill={jointFill} stroke={ink} strokeWidth={sw * 0.88} />
            <path
              d="M -4.2 -3.2 A 5.2 5.2 0 0 1 3.8 -3.6"
              fill="none"
              stroke="#FFFDF8"
              strokeOpacity="0.28"
              strokeWidth="1.2"
            />
          </g>
          <g transform={boneMatrix(world[elbowId])}>
            <use href="#tpl_forearm" fill={fill} />
            <use href="#tpl_forearm" fill="url(#shade_iso_34)" />
            <use href="#tpl_forearm" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="0" cy="0" r="5.6" fill={jointFill} stroke={ink} strokeWidth={sw * 0.85} />
            <path
              d="M -3.2 -2.4 A 4.0 4.0 0 0 1 2.8 -2.6"
              fill="none"
              stroke="#FFFDF8"
              strokeOpacity="0.24"
              strokeWidth="1.1"
            />
          </g>
          <g transform={boneMatrix(world[handId])}>
            {!isFront && (
              <path
                d={rearThumbPath}
                fill={limbShadeFill}
                stroke={ink}
                strokeWidth={sw * 0.92}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <use href={handTemplateHref} fill={fill} />
            <use href={handTemplateHref} fill="url(#shade_vertical_soft)" />
            <use href={handTemplateHref} fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            {isFront ? (
              <path
                d="M 4.4 2.2 Q 5.2 4.2 3.8 5.6"
                fill="none"
                stroke={ink}
                strokeOpacity="0.48"
                strokeWidth="1.35"
              />
            ) : (
              <path
                d="M -2.2 2.4 Q 0 1.4 2.2 2.4"
                fill="none"
                stroke="#FFFDF8"
                strokeOpacity="0.32"
                strokeWidth="1.2"
              />
            )}
            <g
              id={`${dir}_${isNear ? 'near' : 'far'}_palm_prop_socket`}
              data-slot="prop_socket"
              transform={`translate(${isFront ? 2.4 : isNear ? 2.6 : -2.6} 5.4) rotate(${propAutoLevel ? handLevelDeg.toFixed(2) : '0'})`}
            />
          </g>
        </g>
      )}

      {/* Bone-Anchored Arm Wardrobe & Held Prop Slots (Swap depth automatically with swapBodyZ) */}
      <g
        id={`${dir}_${upperSleeveSlotId}`}
        data-slot={upperSleeveSlotId}
        transform={boneMatrix(world[shoulderId])}
      >
        <PureSvgMaskedPart slotConfig={skinSlots[upperSleeveSlotId]} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g
        id={`${dir}_${lowerSleeveSlotId}`}
        data-slot={lowerSleeveSlotId}
        transform={boneMatrix(world[elbowId])}
      >
        <PureSvgMaskedPart slotConfig={skinSlots[lowerSleeveSlotId]} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g
        id={`${dir}_${handPropSlotId}`}
        data-slot={handPropSlotId}
        transform={boneMatrix(isNear ? world.nearHand : world.prop_socket)}
      >
        <PureSvgMaskedPart slotConfig={skinSlots[handPropSlotId]} isFront={isFront} ink={ink} sw={sw} />
      </g>
    </g>
  );
}

/**
 * Pure-SVG Baseline Leg Component (90° Sit-Ready Thigh, Calf, Floor-Locked Shoe & Bound Leg/Shoe Slots)
 */
function PureSvgBaselineLeg({
  dir,
  side,
  isFront,
  world,
  skinSlots,
  layerOpacity,
  isShown,
  ink,
  sw,
  jointFill,
  limbLightFill,
  limbShadeFill,
  footToeOut,
  footYaw,
}: {
  dir: Direction4;
  side: 'FAR' | 'NEAR';
  isFront: boolean;
  world: Record<BoneId, WorldBoneTransform>;
  skinSlots: Record<BoneSlotId, CharacterSkinSlotConfig>;
  layerOpacity: Record<RenderSlotId, number>;
  isShown: boolean;
  ink: string;
  sw: number;
  jointFill: string;
  limbLightFill: string;
  limbShadeFill: string;
  footToeOut: number;
  footYaw: number;
}) {
  const isNear = side === 'NEAR';
  const baseLayerId: RenderSlotId = isNear ? 'base_nearLeg' : 'base_farLeg';
  const op = layerOpacity[baseLayerId] ?? 1;
  const hipId: BoneId = isNear ? 'nearHip' : 'farHip';
  const kneeId: BoneId = isNear ? 'nearKnee' : 'farKnee';
  const footId: BoneId = isNear ? 'nearFoot' : 'farFoot';
  const toeId: BoneId = isNear ? 'nearToe' : 'farToe';
  const upperLegSlotId: BoneSlotId = isNear ? 'slot_near_leg_upper' : 'slot_far_leg_upper';
  const lowerLegSlotId: BoneSlotId = isNear ? 'slot_near_leg_lower' : 'slot_far_leg_lower';
  const shoeSlotId: BoneSlotId = isNear ? 'slot_near_shoe' : 'slot_far_shoe';
  const toeRollDeg = ((world[toeId].rotation - world[footId].rotation) * 180) / Math.PI;
  const isFrontFlank = isFront ? isNear : !isNear;
  const fill = isFrontFlank ? limbLightFill : limbShadeFill;
  // Rotate each shoe along the 30° isometric floor plane with perspective foreshortening locked to FLOOR DATUM (Y = 0.0H)
  // 03 SE: downward-right 30° diagonal (farFoot higher -Y & back, nearFoot lower +Y & forward)
  // 01 NE: upward-right 30° diagonal (farFoot higher -Y & forward-right, nearFoot lower +Y & back-left)
  const isFarFromCamera = isFront ? !isNear : isNear;
  const baseIsoRot = isFront
    ? isNear
      ? 16 + footToeOut * 0.45
      : 12 + footToeOut * 0.35
    : isNear
      ? -(13 + footToeOut * 0.4)
      : -(17 + footToeOut * 0.45);
  const totalFootYawDeg = baseIsoRot + footYaw * 0.65;
  const footYawRad = (footYaw * Math.PI) / 180;
  // Foreshorten shoe length slightly as yaw turns toward/away from camera while keeping sole flush at Y = 0.0H
  const shoeScaleX = (1 - Math.abs(Math.sin(footYawRad)) * 0.16).toFixed(4);
  const shoeScaleY = (1 + Math.sin(footYawRad) * (isFront ? 0.05 : -0.05)).toFixed(4);
  const isoStaggerX =
    (isFront ? (isNear ? 2.4 : -2.2) : isNear ? -2.6 : 3.2) + Math.sin(footYawRad) * 2.2;
  const isoStaggerY = isFront ? (isNear ? 1.4 : -3.2) : isNear ? 1.2 : -3.6;
  const shoeIsoTransform = `translate(${isoStaggerX.toFixed(2)} ${isoStaggerY.toFixed(2)}) rotate(${totalFootYawDeg.toFixed(2)}) scale(${shoeScaleX} ${shoeScaleY}) rotate(${(-toeRollDeg).toFixed(2)} 8.5 7.5)`;

  return (
    <g>
      {isShown && (
        <g opacity={op}>
          <g transform={boneMatrix(world[hipId])}>
            <use href="#tpl_thigh" fill={fill} />
            <use href="#tpl_thigh" fill="url(#shade_iso_34)" />
            <use href="#tpl_thigh" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="0" cy="0" r="8.2" fill={jointFill} stroke={ink} strokeWidth={sw * 0.85} />
          </g>
          <g transform={boneMatrix(world[kneeId])}>
            <use href="#tpl_calf" fill={fill} />
            <use href="#tpl_calf" fill="url(#shade_iso_34)" />
            <use href="#tpl_calf" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="0" cy="0" r="7.0" fill={jointFill} stroke={ink} strokeWidth={sw * 0.88} />
            <path
              d="M -3.8 -3.0 A 4.8 4.8 0 0 1 3.6 -3.2"
              fill="none"
              stroke="#FFFDF8"
              strokeOpacity="0.25"
              strokeWidth="1.2"
            />
          </g>
          <g transform={boneMatrix(world[footId])}>
            <g transform={shoeIsoTransform}>
              <use href="#tpl_foot" fill={fill} />
              <use href="#tpl_foot" fill="url(#shade_vertical_soft)" />
              <use href="#tpl_foot" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
              <path
                d="M -7.4 7.4 Q 4.2 8.6 15.8 7.2"
                fill="none"
                stroke={ink}
                strokeOpacity="0.52"
                strokeWidth="1.35"
              />
              <path
                d="M -6.2 0.6 Q 0 2.0 6.2 0.8"
                fill="none"
                stroke={ink}
                strokeOpacity="0.48"
                strokeWidth="1.3"
              />
              <path
                d="M 5.6 1.4 L 8.2 0.5 M 7.8 2.8 L 10.4 1.9"
                fill="none"
                stroke={ink}
                strokeOpacity="0.65"
                strokeWidth="1.35"
              />
            </g>
          </g>
        </g>
      )}

      {/* Bone-Anchored Leg & Shoe Wardrobe Slots (Swap depth automatically with swapBodyZ) */}
      <g
        id={`${dir}_${upperLegSlotId}`}
        data-slot={upperLegSlotId}
        transform={boneMatrix(world[hipId])}
      >
        <PureSvgMaskedPart slotConfig={skinSlots[upperLegSlotId]} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g
        id={`${dir}_${lowerLegSlotId}`}
        data-slot={lowerLegSlotId}
        transform={boneMatrix(world[kneeId])}
      >
        <PureSvgMaskedPart slotConfig={skinSlots[lowerLegSlotId]} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g
        id={`${dir}_${shoeSlotId}`}
        data-slot={shoeSlotId}
        transform={boneMatrix(world[footId])}
      >
        <g transform={shoeIsoTransform}>
          <PureSvgMaskedPart slotConfig={skinSlots[shoeSlotId]} isFront={isFront} ink={ink} sw={sw} />
        </g>
      </g>
    </g>
  );
}

/**
 * Pure-SVG Puppet Assembly with Standardized Bone-Anchored Attachment Slots (<g>)
 */
function PureSvgPuppetView({
  dir,
  world,
  skinState,
  rigParams,
  postureParams,
  layerOffsets,
  castPreset,
  hiddenSlots,
  soloSlots,
  layerOpacity,
}: {
  dir: Direction4;
  world: Record<BoneId, WorldBoneTransform>;
  skinState: CharacterSkinState;
  rigParams: ParametricRigConfig;
  postureParams: PostureRigConfig;
  layerOffsets: LayerOffsetsConfig;
  castPreset: CastPresetId;
  hiddenSlots: Set<RenderSlotId>;
  soloSlots: Set<RenderSlotId>;
  layerOpacity: Record<RenderSlotId, number>;
}) {
  const meta = DIRECTION_META[dir];
  const isFront = meta.orientation === 'FRONT_34';
  const isGrey = castPreset === 'GREYSCALE_MANNEQUIN';
  const ink = skinState.inkHex;
  const sw = skinState.inkWidth;
  const jointFill = isGrey ? '#9FA4A8' : DEFAULT_PALETTE.jointFill;
  const limbLightFill = isGrey ? '#D8DCE0' : DEFAULT_PALETTE.skin;
  const limbShadeFill = isGrey ? '#BCC1C6' : DEFAULT_PALETTE.skinShadow;
  const headSlotCfg = skinState.slots.slot_head_base;
  const torsoSlotCfg = skinState.slots.slot_torso_base;
  const activeHeadFill = isGrey ? '#D8DCE0' : headSlotCfg.colorHex;
  const activeTorsoFill = isGrey ? '#D8DCE0' : torsoSlotCfg.colorHex;
  const effectiveHeadScale = Math.min(1.15, Math.max(0.85, skinState.headScale));
  const plush = Math.min(1, Math.max(0, skinState.cheekPlushness));
  const cheekBulgeX = (1 + (plush - 0.55) * 0.14).toFixed(4);
  const hairSpringLocalDeg =
    ((world.hairBackSpring.rotation - world.head_pivot.rotation) * 180) / Math.PI;
  // 2.5D Head Yaw & Pitch pseudo-3D parallax offsets (Cranium stays anchored over head_pivot 0,0)
  const headYawNorm = postureParams.headYaw / 45; // -1 .. +1
  const headPitchNorm = postureParams.headPitch / 30; // -1 .. +1
  const parallaxMult = postureParams.faceParallax;
  const headCheekShiftX = headYawNorm * 9.5 * parallaxMult;
  const faceParallaxX = headYawNorm * 13.5 * parallaxMult;
  const faceParallaxY = headPitchNorm * 9.5 * parallaxMult;
  // Ears shift horizontally with Head Yaw and vertically opposite chin Pitch
  const frontEarShiftX = headYawNorm * 5.2;
  const frontEarShiftY = -headPitchNorm * 6.5;
  const rearEarShiftX = headYawNorm * 5.2;
  const rearEarShiftY = -headPitchNorm * 6.5;
  // Smooth ear emergence (scaleX 0.2 -> 1.0) when head turns past -10° / +10°
  const frontRightEarEmergence = isFront
    ? Math.min(1, Math.max(0, (-postureParams.headYaw - 10) / 22))
    : 0;
  const backLeftEarEmergence = !isFront
    ? Math.min(1, Math.max(0, (postureParams.headYaw - 10) / 22))
    : 0;
  const frontRightEarScaleX = 0.2 + 0.8 * frontRightEarEmergence;
  const backLeftEarScaleX = 0.2 + 0.8 * backLeftEarEmergence;

  // 2.5D Cylindrical Body Yaw & automatic Z-order swap if turned past center
  const baseBodyAzimuth = isFront ? -0.44 : 0.92;
  const effBodyAzimuth = baseBodyAzimuth + (postureParams.bodyYaw * Math.PI) / 180;
  const swapBodyZ = isFront ? effBodyAzimuth > 0.08 : effBodyAzimuth < -0.08;
  const backArmSide: 'FAR' | 'NEAR' = swapBodyZ ? 'NEAR' : 'FAR';
  const frontArmSide: 'FAR' | 'NEAR' = swapBodyZ ? 'FAR' : 'NEAR';
  const defaultBackLegSide: 'FAR' | 'NEAR' = isFront ? 'FAR' : 'NEAR';
  const defaultFrontLegSide: 'FAR' | 'NEAR' = isFront ? 'NEAR' : 'FAR';
  const backLegSide: 'FAR' | 'NEAR' = swapBodyZ ? defaultFrontLegSide : defaultBackLegSide;
  const frontLegSide: 'FAR' | 'NEAR' = swapBodyZ ? defaultBackLegSide : defaultFrontLegSide;
  const bodyYawShiftX = Math.sin(effBodyAzimuth) * 4.5;

  // Narrow BACK_34 chest & pelvis horizontal width (~0.85x) for readable ~70° oblique rear-side profile
  const obliqueWidthScale = isFront ? 1.0 : 0.85;
  const hr = rigParams.heightRatio;
  const pw = rigParams.pelvisWidth * obliqueWidthScale;
  const taper = rigParams.torsoTaper;
  const shoulderHalfW = 19.6 * rigParams.shoulderWidth * obliqueWidthScale * (1 + taper * 0.35);
  const chestBellyHalfW = 21.8 * obliqueWidthScale * (1 - taper * 0.22);
  const chestTopY = -26.5 * hr;
  const chestBottomY = 4.8 * hr;
  const pelvisHalfW = 21.2 * pw;
  const pelvisTopY = -14.2 * hr;
  const pelvisBottomY = 12.2 * hr;

  const chestBeanPath = isFront
    ? `M ${(-shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)}
       C ${(-shoulderHalfW * 0.2).toFixed(2)} ${(chestTopY - 2.4).toFixed(2)}, ${(shoulderHalfW * 0.28).toFixed(2)} ${(chestTopY - 2.4).toFixed(2)}, ${(shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)}
       C ${(shoulderHalfW + 3.4).toFixed(2)} ${(chestTopY + 3.8).toFixed(2)}, ${(chestBellyHalfW + 2.2).toFixed(2)} ${(-8.5 * hr).toFixed(2)}, ${(chestBellyHalfW * 0.88).toFixed(2)} ${(chestBottomY - 1.2).toFixed(2)}
       C ${(chestBellyHalfW * 0.45).toFixed(2)} ${(chestBottomY + 4.2).toFixed(2)}, ${(-chestBellyHalfW * 0.35).toFixed(2)} ${(chestBottomY + 4.2).toFixed(2)}, ${(-chestBellyHalfW * 0.88).toFixed(2)} ${(chestBottomY - 1.0).toFixed(2)}
       C ${(-chestBellyHalfW - 2.2).toFixed(2)} ${(-8.5 * hr).toFixed(2)}, ${(-shoulderHalfW - 3.4).toFixed(2)} ${(chestTopY + 3.8).toFixed(2)}, ${(-shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)} Z`
    : `M ${(-shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)}
       C ${(-shoulderHalfW * 0.28).toFixed(2)} ${(chestTopY - 2.4).toFixed(2)}, ${(shoulderHalfW * 0.2).toFixed(2)} ${(chestTopY - 2.4).toFixed(2)}, ${(shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)}
       C ${(shoulderHalfW + 3.4).toFixed(2)} ${(chestTopY + 3.8).toFixed(2)}, ${(chestBellyHalfW + 2.2).toFixed(2)} ${(-8.5 * hr).toFixed(2)}, ${(chestBellyHalfW * 0.88).toFixed(2)} ${(chestBottomY - 1.0).toFixed(2)}
       C ${(chestBellyHalfW * 0.35).toFixed(2)} ${(chestBottomY + 4.2).toFixed(2)}, ${(-chestBellyHalfW * 0.45).toFixed(2)} ${(chestBottomY + 4.2).toFixed(2)}, ${(-chestBellyHalfW * 0.88).toFixed(2)} ${(chestBottomY - 1.2).toFixed(2)}
       C ${(-chestBellyHalfW - 2.2).toFixed(2)} ${(-8.5 * hr).toFixed(2)}, ${(-shoulderHalfW - 3.4).toFixed(2)} ${(chestTopY + 3.8).toFixed(2)}, ${(-shoulderHalfW * 0.58).toFixed(2)} ${chestTopY.toFixed(2)} Z`;

  const pelvisBeanPath = `M ${(-pelvisHalfW * 0.82).toFixed(2)} ${pelvisTopY.toFixed(2)}
    C ${(-pelvisHalfW * 0.35).toFixed(2)} ${(pelvisTopY - 2.6).toFixed(2)}, ${(pelvisHalfW * 0.35).toFixed(2)} ${(pelvisTopY - 2.6).toFixed(2)}, ${(pelvisHalfW * 0.82).toFixed(2)} ${pelvisTopY.toFixed(2)}
    C ${(pelvisHalfW + 2.8).toFixed(2)} ${(-4.2 * hr).toFixed(2)}, ${(pelvisHalfW * 0.96).toFixed(2)} ${(pelvisBottomY - 2.4).toFixed(2)}, ${(pelvisHalfW * 0.52).toFixed(2)} ${(pelvisBottomY - 0.4).toFixed(2)}
    C ${(pelvisHalfW * 0.22).toFixed(2)} ${(pelvisBottomY + 3.6).toFixed(2)}, ${(-pelvisHalfW * 0.22).toFixed(2)} ${(pelvisBottomY + 3.6).toFixed(2)}, ${(-pelvisHalfW * 0.52).toFixed(2)} ${(pelvisBottomY - 0.4).toFixed(2)}
    C ${(-pelvisHalfW * 0.96).toFixed(2)} ${(pelvisBottomY - 2.4).toFixed(2)}, ${(-pelvisHalfW - 2.8).toFixed(2)} ${(-4.2 * hr).toFixed(2)}, ${(-pelvisHalfW * 0.82).toFixed(2)} ${pelvisTopY.toFixed(2)} Z`;

  const isLayerShown = (id: RenderSlotId) =>
    soloSlots.size > 0 ? soloSlots.has(id) : !hiddenSlots.has(id);

  return (
    <g
      id={`puppet_root_${dir}`}
      transform={meta.mirror ? 'scale(-1 1)' : undefined}
      filter="url(#vector-sticker-cutout)"
    >
      {/* 1. CAMERA-FAR ARM & LEG (All sleeves, pants, shoes & props bound inside swap depth together with limbs) */}
      <PureSvgBaselineArm
        dir={dir}
        side={backArmSide}
        isFront={isFront}
        world={world}
        skinSlots={skinState.slots}
        layerOpacity={layerOpacity}
        isShown={isLayerShown(backArmSide === 'FAR' ? 'base_farArm' : 'base_nearArm')}
        ink={ink}
        sw={sw}
        jointFill={jointFill}
        limbLightFill={limbLightFill}
        limbShadeFill={limbShadeFill}
        propAutoLevel={layerOffsets.propAutoLevel}
      />

      <PureSvgBaselineLeg
        dir={dir}
        side={backLegSide}
        isFront={isFront}
        world={world}
        skinSlots={skinState.slots}
        layerOpacity={layerOpacity}
        isShown={isLayerShown(backLegSide === 'FAR' ? 'base_farLeg' : 'base_nearLeg')}
        ink={ink}
        sw={sw}
        jointFill={jointFill}
        limbLightFill={limbLightFill}
        limbShadeFill={limbShadeFill}
        footToeOut={rigParams.footToeOut}
        footYaw={postureParams.footYaw}
      />

      {/* 2. 2.1H STANDARD PLUSH CHIBI TORSO & PELVIS (slot_torso_base) + WARDROBE SLOTS */}
      <g
        id={`${dir}_slot_torso_base`}
        data-slot="slot_torso_base"
        opacity={isLayerShown('base_torso') ? (layerOpacity.base_torso ?? 1) : 0}
      >
        <g transform={boneMatrix(world.pelvis_root)}>
          <g transform={`translate(${(bodyYawShiftX * 0.45).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
            <path d={pelvisBeanPath} fill={activeTorsoFill} />
            <path d={pelvisBeanPath} fill={`url(#pat_${torsoSlotCfg.patternId})`} />
            <path d={pelvisBeanPath} fill="url(#shade_iso_34)" />
            <path
              d={pelvisBeanPath}
              fill="none"
              stroke={ink}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse
              cx={world.farHip.x - world.pelvis_root.x}
              cy={world.farHip.y - world.pelvis_root.y}
              rx={(6.8 * pw).toFixed(2)}
              ry="7.4"
              fill={jointFill}
              stroke={ink}
              strokeWidth={sw * 0.85}
            />
            <ellipse
              cx={world.nearHip.x - world.pelvis_root.x}
              cy={world.nearHip.y - world.pelvis_root.y}
              rx={(7.2 * pw).toFixed(2)}
              ry="7.6"
              fill={jointFill}
              stroke={ink}
              strokeWidth={sw * 0.85}
            />
            <ellipse
              cx="0"
              cy={(-14.5 * hr).toFixed(2)}
              rx={(17.8 * Math.max(0.92, pw)).toFixed(2)}
              ry={(11.4 * hr).toFixed(2)}
              fill={jointFill}
              stroke={ink}
              strokeWidth={sw * 0.92}
            />
          </g>
        </g>

        <g transform={boneMatrix(world.neck_pivot)}>
          <path
            d={`M -9.2 2.5 C -9.6 -3.5, -8.8 -8.2, -7.8 -10.2 Q 0 -11.8 7.8 -10.2 C 8.8 -8.2, 9.6 -3.5, 9.2 2.5 Q 0 5.2 -9.2 2.5 Z`}
            fill={activeTorsoFill}
            stroke={ink}
            strokeWidth={sw * 0.92}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M -8.4 -3.2 Q 0 -1.2 8.4 -3.2"
            fill="none"
            stroke={ink}
            strokeOpacity="0.38"
            strokeWidth="1.35"
          />
        </g>

        <g transform={boneMatrix(world.chest_pivot)}>
          <g transform={`translate(${(bodyYawShiftX * 0.65).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
            <path d={chestBeanPath} fill={activeTorsoFill} />
            <path d={chestBeanPath} fill={`url(#pat_${torsoSlotCfg.patternId})`} />
            <path d={chestBeanPath} fill="url(#shade_iso_34)" />
            <path
              d={chestBeanPath}
              fill="none"
              stroke={ink}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </g>

      <PureSvgBaselineLeg
        dir={dir}
        side={frontLegSide}
        isFront={isFront}
        world={world}
        skinSlots={skinState.slots}
        layerOpacity={layerOpacity}
        isShown={isLayerShown(frontLegSide === 'NEAR' ? 'base_nearLeg' : 'base_farLeg')}
        ink={ink}
        sw={sw}
        jointFill={jointFill}
        limbLightFill={limbLightFill}
        limbShadeFill={limbShadeFill}
        footToeOut={rigParams.footToeOut}
        footYaw={postureParams.footYaw}
      />

      {/* Empty Torso Wardrobe Attachment Slots */}
      <g id={`${dir}_slot_top_garment`} data-slot="slot_top_garment" transform={boneMatrix(world.chest_pivot)}>
        <PureSvgMaskedPart slotConfig={skinState.slots.slot_top_garment} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g id={`${dir}_slot_apron_overlay`} data-slot="slot_apron_overlay" transform={boneMatrix(world.apronSpring)}>
        <PureSvgMaskedPart slotConfig={skinState.slots.slot_apron_overlay} isFront={isFront} ink={ink} sw={sw} />
      </g>
      <g id={`${dir}_slot_bag_strap`} data-slot="slot_bag_strap" transform={boneMatrix(world.chest_pivot)}>
        <PureSvgMaskedPart slotConfig={skinState.slots.slot_bag_strap} isFront={isFront} ink={ink} sw={sw} />
      </g>

      {/* 3. UNIFIED HEAD ATTACHMENT HIERARCHY (head_pivot 0,0) */}
      <g
        id={`${dir}_head_pivot_group`}
        transform={`${boneMatrix(world.head_pivot)} scale(${effectiveHeadScale.toFixed(4)})`}
      >
        <ellipse
          cx="0"
          cy="0.5"
          rx="9.4"
          ry="6.8"
          fill={jointFill}
          stroke={ink}
          strokeWidth={sw * 0.92}
          opacity={isLayerShown('base_head') ? (layerOpacity.base_head ?? 1) : 0}
        />

        {/* In FRONT_34 (03 SE / 04 SW), slot_hair_back sits behind the cranium */}
        {isFront && (
          <g
            id={`${dir}_slot_hair_back`}
            data-slot="slot_hair_back"
            opacity={isLayerShown('hairBack') ? (layerOpacity.hairBack ?? 1) : 0}
            transform={`translate(${(-faceParallaxX * 0.35).toFixed(2)} ${(-faceParallaxY * 0.25).toFixed(2)}) rotate(${(hairSpringLocalDeg * 0.55).toFixed(2)} 0 -48)`}
          >
            <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_back} isFront={true} ink={ink} sw={sw} />
          </g>
        )}

        <g
          id={`${dir}_slot_head_base`}
          data-slot="slot_head_base"
          opacity={isLayerShown('base_head') ? (layerOpacity.base_head ?? 1) : 0}
        >
          {/* In 01 NE / 02 NW ~70° rear-side view, optional far-left ear emerges only if yawed strongly */}
          {!isFront && backLeftEarEmergence > 0 && (
            <g
              transform={`translate(${(-43.5 + rearEarShiftX).toFixed(2)} ${rearEarShiftY.toFixed(2)}) scale(${backLeftEarScaleX.toFixed(4)} 1) translate(43.5 0)`}
              opacity={Math.min(1, backLeftEarEmergence * 1.4).toFixed(3)}
            >
              <path
                d="M -45.4 -39.5 C -54.2 -41.5, -57.0 -25.5, -48.0 -20.2 C -44.6 -18.4, -42.2 -21.0, -42.8 -25.5 Z"
                fill={activeHeadFill}
                stroke={ink}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* Cranium anchored centrally over head_pivot (0,0) while Puffy Biscuit cheek contour shifts internally */}
          <g transform={`scale(${cheekBulgeX} 1)`}>
            {isFront ? (
              <>
                <path
                  d={`M ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(28 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(47 + headCheekShiftX * 0.55).toFixed(2)} -76, ${(47.5 + headCheekShiftX * 0.65).toFixed(2)} -44 C ${(52.2 + headCheekShiftX * 0.75).toFixed(2)} -20, ${(43.8 + headCheekShiftX * 0.6).toFixed(2)} -2.2, ${(13.5 + headCheekShiftX * 0.45).toFixed(2)} -0.2 C ${(-17.5 + headCheekShiftX * 0.3).toFixed(2)} 1.4, ${(-44.8 + headCheekShiftX * 0.25).toFixed(2)} -12.0, ${(-48.0 + headCheekShiftX * 0.25).toFixed(2)} -40 C ${(-50.8 + headCheekShiftX * 0.2).toFixed(2)} -72, ${(-31 + headCheekShiftX * 0.25).toFixed(2)} -96, ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill={activeHeadFill}
                />
                <path
                  d={`M ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(28 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(47 + headCheekShiftX * 0.55).toFixed(2)} -76, ${(47.5 + headCheekShiftX * 0.65).toFixed(2)} -44 C ${(52.2 + headCheekShiftX * 0.75).toFixed(2)} -20, ${(43.8 + headCheekShiftX * 0.6).toFixed(2)} -2.2, ${(13.5 + headCheekShiftX * 0.45).toFixed(2)} -0.2 C ${(-17.5 + headCheekShiftX * 0.3).toFixed(2)} 1.4, ${(-44.8 + headCheekShiftX * 0.25).toFixed(2)} -12.0, ${(-48.0 + headCheekShiftX * 0.25).toFixed(2)} -40 C ${(-50.8 + headCheekShiftX * 0.2).toFixed(2)} -72, ${(-31 + headCheekShiftX * 0.25).toFixed(2)} -96, ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill={`url(#pat_${headSlotCfg.patternId})`}
                />
                <path
                  d={`M ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(28 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(47 + headCheekShiftX * 0.55).toFixed(2)} -76, ${(47.5 + headCheekShiftX * 0.65).toFixed(2)} -44 C ${(52.2 + headCheekShiftX * 0.75).toFixed(2)} -20, ${(43.8 + headCheekShiftX * 0.6).toFixed(2)} -2.2, ${(13.5 + headCheekShiftX * 0.45).toFixed(2)} -0.2 C ${(-17.5 + headCheekShiftX * 0.3).toFixed(2)} 1.4, ${(-44.8 + headCheekShiftX * 0.25).toFixed(2)} -12.0, ${(-48.0 + headCheekShiftX * 0.25).toFixed(2)} -40 C ${(-50.8 + headCheekShiftX * 0.2).toFixed(2)} -72, ${(-31 + headCheekShiftX * 0.25).toFixed(2)} -96, ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill="url(#shade_iso_34)"
                />
                <path
                  d={`M ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(28 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(47 + headCheekShiftX * 0.55).toFixed(2)} -76, ${(47.5 + headCheekShiftX * 0.65).toFixed(2)} -44 C ${(52.2 + headCheekShiftX * 0.75).toFixed(2)} -20, ${(43.8 + headCheekShiftX * 0.6).toFixed(2)} -2.2, ${(13.5 + headCheekShiftX * 0.45).toFixed(2)} -0.2 C ${(-17.5 + headCheekShiftX * 0.3).toFixed(2)} 1.4, ${(-44.8 + headCheekShiftX * 0.25).toFixed(2)} -12.0, ${(-48.0 + headCheekShiftX * 0.25).toFixed(2)} -40 C ${(-50.8 + headCheekShiftX * 0.2).toFixed(2)} -72, ${(-31 + headCheekShiftX * 0.25).toFixed(2)} -96, ${(-2 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill="none"
                  stroke={ink}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                {/* ~70° Rear-Side Profile: Full rounded cranium dome (-X) + subtle forehead, tiny nose/cheek contour & soft chin (+X) */}
                <path
                  d={`M ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(19 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(36 + headCheekShiftX * 0.55).toFixed(2)} -83, ${(41.5 + headCheekShiftX * 0.65).toFixed(2)} -60 C ${(44.5 + headCheekShiftX * 0.7).toFixed(2)} -49, ${(43.5 + headCheekShiftX * 0.72).toFixed(2)} -40, ${(45.4 + headCheekShiftX * 0.78).toFixed(2)} -34.5 C ${(47.6 + headCheekShiftX * 0.82).toFixed(2)} -31.8, ${(47.0 + headCheekShiftX * 0.8).toFixed(2)} -28.2, ${(43.2 + headCheekShiftX * 0.72).toFixed(2)} -26.8 C ${(44.6 + headCheekShiftX * 0.68).toFixed(2)} -17.5, ${(38.2 + headCheekShiftX * 0.55).toFixed(2)} -4.5, ${(19.5 + headCheekShiftX * 0.4).toFixed(2)} -0.8 C ${(-6.5 + headCheekShiftX * 0.3).toFixed(2)} 2.0, ${(-37.5 + headCheekShiftX * 0.35).toFixed(2)} -9.5, ${(-45.5 + headCheekShiftX * 0.4).toFixed(2)} -38 C ${(-51.5 + headCheekShiftX * 0.35).toFixed(2)} -68, ${(-33 + headCheekShiftX * 0.35).toFixed(2)} -96, ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill={activeHeadFill}
                />
                <path
                  d={`M ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(19 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(36 + headCheekShiftX * 0.55).toFixed(2)} -83, ${(41.5 + headCheekShiftX * 0.65).toFixed(2)} -60 C ${(44.5 + headCheekShiftX * 0.7).toFixed(2)} -49, ${(43.5 + headCheekShiftX * 0.72).toFixed(2)} -40, ${(45.4 + headCheekShiftX * 0.78).toFixed(2)} -34.5 C ${(47.6 + headCheekShiftX * 0.82).toFixed(2)} -31.8, ${(47.0 + headCheekShiftX * 0.8).toFixed(2)} -28.2, ${(43.2 + headCheekShiftX * 0.72).toFixed(2)} -26.8 C ${(44.6 + headCheekShiftX * 0.68).toFixed(2)} -17.5, ${(38.2 + headCheekShiftX * 0.55).toFixed(2)} -4.5, ${(19.5 + headCheekShiftX * 0.4).toFixed(2)} -0.8 C ${(-6.5 + headCheekShiftX * 0.3).toFixed(2)} 2.0, ${(-37.5 + headCheekShiftX * 0.35).toFixed(2)} -9.5, ${(-45.5 + headCheekShiftX * 0.4).toFixed(2)} -38 C ${(-51.5 + headCheekShiftX * 0.35).toFixed(2)} -68, ${(-33 + headCheekShiftX * 0.35).toFixed(2)} -96, ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill={`url(#pat_${headSlotCfg.patternId})`}
                />
                <path
                  d={`M ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(19 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(36 + headCheekShiftX * 0.55).toFixed(2)} -83, ${(41.5 + headCheekShiftX * 0.65).toFixed(2)} -60 C ${(44.5 + headCheekShiftX * 0.7).toFixed(2)} -49, ${(43.5 + headCheekShiftX * 0.72).toFixed(2)} -40, ${(45.4 + headCheekShiftX * 0.78).toFixed(2)} -34.5 C ${(47.6 + headCheekShiftX * 0.82).toFixed(2)} -31.8, ${(47.0 + headCheekShiftX * 0.8).toFixed(2)} -28.2, ${(43.2 + headCheekShiftX * 0.72).toFixed(2)} -26.8 C ${(44.6 + headCheekShiftX * 0.68).toFixed(2)} -17.5, ${(38.2 + headCheekShiftX * 0.55).toFixed(2)} -4.5, ${(19.5 + headCheekShiftX * 0.4).toFixed(2)} -0.8 C ${(-6.5 + headCheekShiftX * 0.3).toFixed(2)} 2.0, ${(-37.5 + headCheekShiftX * 0.35).toFixed(2)} -9.5, ${(-45.5 + headCheekShiftX * 0.4).toFixed(2)} -38 C ${(-51.5 + headCheekShiftX * 0.35).toFixed(2)} -68, ${(-33 + headCheekShiftX * 0.35).toFixed(2)} -96, ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill="url(#shade_iso_34)"
                />
                <path
                  d={`M ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 C ${(19 + headCheekShiftX * 0.45).toFixed(2)} -96, ${(36 + headCheekShiftX * 0.55).toFixed(2)} -83, ${(41.5 + headCheekShiftX * 0.65).toFixed(2)} -60 C ${(44.5 + headCheekShiftX * 0.7).toFixed(2)} -49, ${(43.5 + headCheekShiftX * 0.72).toFixed(2)} -40, ${(45.4 + headCheekShiftX * 0.78).toFixed(2)} -34.5 C ${(47.6 + headCheekShiftX * 0.82).toFixed(2)} -31.8, ${(47.0 + headCheekShiftX * 0.8).toFixed(2)} -28.2, ${(43.2 + headCheekShiftX * 0.72).toFixed(2)} -26.8 C ${(44.6 + headCheekShiftX * 0.68).toFixed(2)} -17.5, ${(38.2 + headCheekShiftX * 0.55).toFixed(2)} -4.5, ${(19.5 + headCheekShiftX * 0.4).toFixed(2)} -0.8 C ${(-6.5 + headCheekShiftX * 0.3).toFixed(2)} 2.0, ${(-37.5 + headCheekShiftX * 0.35).toFixed(2)} -9.5, ${(-45.5 + headCheekShiftX * 0.4).toFixed(2)} -38 C ${(-51.5 + headCheekShiftX * 0.35).toFixed(2)} -68, ${(-33 + headCheekShiftX * 0.35).toFixed(2)} -96, ${(-6 + headCheekShiftX * 0.35).toFixed(2)} -96 Z`}
                  fill="none"
                  stroke={ink}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Subtle nape / occipital skull-base shadow arc above head_pivot */}
                <path
                  d={`M ${(-26.5 + headCheekShiftX * 0.25).toFixed(2)} -16.2 C ${(-12.5 + headCheekShiftX * 0.3).toFixed(2)} -8.2, ${(6.5 + headCheekShiftX * 0.3).toFixed(2)} -8.6, ${(20.5 + headCheekShiftX * 0.25).toFixed(2)} -16.8`}
                  fill="none"
                  stroke={ink}
                  strokeOpacity="0.22"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                {/* Centered Rear-Side Ear (cx ≈ 10, cy ≈ -34) sitting naturally between rear skull and cheek profile */}
                <g transform={`translate(${rearEarShiftX.toFixed(2)} ${rearEarShiftY.toFixed(2)})`}>
                  <path
                    d="M 7.5 -41.5 C 15.8 -42.5, 16.5 -26.5, 8.2 -25.8 C 4.8 -25.5, 4.2 -29.5, 5.2 -33.5"
                    fill={activeHeadFill}
                    stroke={ink}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 9.2 -37.2 C 12.2 -36.0, 12.0 -30.5, 8.8 -29.8"
                    fill="none"
                    stroke={ink}
                    strokeOpacity="0.48"
                    strokeWidth="1.45"
                  />
                </g>
                {!isGrey && (
                  <ellipse
                    cx={(35.5 + faceParallaxX * 0.45).toFixed(2)}
                    cy={(-21.5 + faceParallaxY * 0.6).toFixed(2)}
                    rx={7.2 + plush * 2.5}
                    ry={4.8 + plush * 1.6}
                    fill="url(#shade_cheek_blush)"
                    opacity={0.45 + plush * 0.3}
                  />
                )}
              </>
            )}
          </g>

          {/* Front 3/4 ears & cheek blush shifted with Head Yaw & Pitch */}
          {isFront && (
            <>
              <g transform={`translate(${frontEarShiftX.toFixed(2)} ${frontEarShiftY.toFixed(2)})`}>
                <path
                  d="M -47.4 -39.5 C -56.2 -41.5, -59.0 -25.5, -50.0 -20.2 C -46.6 -18.4, -44.2 -21.0, -44.8 -25.5"
                  fill={activeHeadFill}
                  stroke={ink}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M -49.5 -34.2 C -53.2 -32.8, -53.0 -26.2, -49.2 -25.0"
                  fill="none"
                  stroke={ink}
                  strokeOpacity="0.48"
                  strokeWidth="1.5"
                />
              </g>
              {frontRightEarEmergence > 0 && (
                <g
                  transform={`translate(${(45.5 + frontEarShiftX).toFixed(2)} ${frontEarShiftY.toFixed(2)}) scale(${frontRightEarScaleX.toFixed(4)} 1) translate(-45.5 0)`}
                  opacity={Math.min(1, frontRightEarEmergence * 1.4).toFixed(3)}
                >
                  <path
                    d="M 46.8 -39.2 C 55.6 -41.2, 58.2 -25.2, 49.4 -20.0 C 46.0 -18.2, 43.8 -20.8, 44.4 -25.2"
                    fill={activeHeadFill}
                    stroke={ink}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
              {!isGrey && (
                <>
                  <ellipse
                    cx={(-18 + faceParallaxX).toFixed(2)}
                    cy={(-22 + faceParallaxY).toFixed(2)}
                    rx={11.5 + plush * 4}
                    ry={6.5 + plush * 2.2}
                    fill="url(#shade_cheek_blush)"
                    opacity={0.55 + plush * 0.45}
                  />
                  <ellipse
                    cx={(25 + plush * 3.5 + faceParallaxX).toFixed(2)}
                    cy={(-21 + faceParallaxY).toFixed(2)}
                    rx={11.0 + plush * 4.5}
                    ry={6.5 + plush * 2.5}
                    fill="url(#shade_cheek_blush)"
                    opacity={0.65 + plush * 0.35}
                  />
                </>
              )}
            </>
          )}
        </g>

        {/* Unculled Side Features & Fringe in BACK_34 (~70° rear-side temple/eyebrow/glasses/side-bangs peek) */}
        {!isFront && (
          <>
            <g
              id={`${dir}_slot_face_features`}
              data-slot="slot_face_features"
              opacity={isLayerShown('faceFeatures') ? (layerOpacity.faceFeatures ?? 1) : 0}
              transform={`translate(${(faceParallaxX * 0.35).toFixed(2)} ${(faceParallaxY * 0.65).toFixed(2)})`}
            >
              {skinState.slots.slot_face_features.templateId !== 'none' && (
                <g>
                  <use
                    href={
                      skinState.slots.slot_face_features.templateId === 'glasses_scholar'
                        ? '#tpl_face_glasses_side_rear34'
                        : '#tpl_face_side_peek_rear34'
                    }
                    fill={skinState.slots.slot_face_features.colorHex}
                    stroke={ink}
                    strokeWidth={sw * 0.85}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </g>

            <g
              id={`${dir}_slot_hair_front`}
              data-slot="slot_hair_front"
              opacity={isLayerShown('hairFront') ? (layerOpacity.hairFront ?? 1) : 0}
              transform={`translate(${(faceParallaxX * 0.3).toFixed(2)} ${(faceParallaxY * 0.45).toFixed(2)})`}
            >
              {skinState.slots.slot_hair_front.templateId !== 'none' && (
                <g transform={`scale(${skinState.slots.slot_hair_front.scale.toFixed(4)})`}>
                  <use
                    href="#tpl_hair_side_fringe_rear34"
                    fill={skinState.slots.slot_hair_front.colorHex}
                  />
                  <use
                    href="#tpl_hair_side_fringe_rear34"
                    fill={`url(#pat_${skinState.slots.slot_hair_front.patternId})`}
                  />
                  <use href="#tpl_hair_side_fringe_rear34" fill="url(#shade_iso_34)" />
                  <use
                    href="#tpl_hair_side_fringe_rear34"
                    fill="none"
                    stroke={ink}
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </g>

            {/* In BACK_34 (01 NE / 02 NW), slot_hair_back renders ON TOP of the rear cranium */}
            <g
              id={`${dir}_slot_hair_back`}
              data-slot="slot_hair_back"
              opacity={isLayerShown('hairBack') ? (layerOpacity.hairBack ?? 1) : 0}
              transform={`translate(${(faceParallaxX * 0.25).toFixed(2)} ${(-faceParallaxY * 0.22).toFixed(2)}) rotate(${(hairSpringLocalDeg * 0.45).toFixed(2)} 0 -55)`}
            >
              <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_back} isFront={false} ink={ink} sw={sw} />
            </g>
          </>
        )}

        {isFront && (
          <>
            <g
              id={`${dir}_slot_face_features`}
              data-slot="slot_face_features"
              opacity={isLayerShown('faceFeatures') ? (layerOpacity.faceFeatures ?? 1) : 0}
              transform={`translate(${faceParallaxX.toFixed(2)} ${faceParallaxY.toFixed(2)})`}
            >
              <PureSvgMaskedPart slotConfig={skinState.slots.slot_face_features} isFront={true} ink={ink} sw={sw} />
            </g>
            <g
              id={`${dir}_slot_hair_front`}
              data-slot="slot_hair_front"
              opacity={isLayerShown('hairFront') ? (layerOpacity.hairFront ?? 1) : 0}
              transform={`translate(${(faceParallaxX * 0.55).toFixed(2)} ${(faceParallaxY * 0.42).toFixed(2)})`}
            >
              <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_front} isFront={true} ink={ink} sw={sw} />
            </g>
          </>
        )}

        <g
          id={`${dir}_slot_headwear`}
          data-slot="slot_headwear"
          opacity={isLayerShown('acc_hat') ? (layerOpacity.acc_hat ?? 1) : 0}
          transform={`translate(${(faceParallaxX * 0.35).toFixed(2)} ${(faceParallaxY * 0.3).toFixed(2)})`}
        >
          <PureSvgMaskedPart slotConfig={skinState.slots.slot_headwear} isFront={isFront} ink={ink} sw={sw} />
        </g>
      </g>

      {/* 4. CAMERA-NEAR ARM (All near sleeves & props bound inside swap depth together with limb) */}
      <PureSvgBaselineArm
        dir={dir}
        side={frontArmSide}
        isFront={isFront}
        world={world}
        skinSlots={skinState.slots}
        layerOpacity={layerOpacity}
        isShown={isLayerShown(frontArmSide === 'NEAR' ? 'base_nearArm' : 'base_farArm')}
        ink={ink}
        sw={sw}
        jointFill={jointFill}
        limbLightFill={limbLightFill}
        limbShadeFill={limbShadeFill}
        propAutoLevel={layerOffsets.propAutoLevel}
      />
    </g>
  );
}

/**
 * Pure-SVG Cyan & Orange Interactive Skeleton Overlay (Zero Raster)
 */
function PureSvgSkeletonOverlay({
  dir,
  world,
  hoveredNodeKey,
  activeDragKey,
  onNodePointerDown,
  onNodeHover,
}: {
  dir: Direction4;
  world: Record<BoneId, WorldBoneTransform>;
  hoveredNodeKey: string | null;
  activeDragKey: string | null;
  onNodePointerDown: (e: React.PointerEvent<SVGGElement>, dir: Direction4, node: DraggableNodeSpec) => void;
  onNodeHover: (key: string | null) => void;
}) {
  const mirror = DIRECTION_META[dir].mirror ? -1 : 1;
  const headTip = getInteractiveNodeWorldPos(INTERACTIVE_NODES[0], world);
  const sock = world.prop_socket;

  return (
    <g transform={mirror === -1 ? 'scale(-1 1)' : undefined}>
      {/* Cyan bone links (#4FB1A5) */}
      {BONE_HIERARCHY.map((bone) => {
        if (!bone.parent || bone.id === 'hairBackSpring' || bone.id === 'apronSpring') return null;
        const p = world[bone.parent];
        const c = world[bone.id];
        const isProp = bone.id === 'prop_socket';
        const isToe = bone.id === 'farToe' || bone.id === 'nearToe';
        return (
          <line
            key={bone.id}
            x1={p.x}
            y1={p.y}
            x2={c.x}
            y2={c.y}
            stroke={isProp ? '#7AD6CA' : '#4FB1A5'}
            strokeWidth={isToe ? 2.0 : 2.4}
            strokeDasharray={isProp ? '3 2.5' : undefined}
          />
        );
      })}

      {/* Head spine extension */}
      <line
        x1={world.head_pivot.x}
        y1={world.head_pivot.y}
        x2={headTip.x}
        y2={headTip.y}
        stroke="#4FB1A5"
        strokeWidth="2.4"
      />

      {/* Prop Socket horizon crosshair */}
      <g transform={`translate(${sock.x} ${sock.y}) rotate(${(sock.rotation * 180) / Math.PI})`}>
        <line x1="-7" y1="0" x2="7" y2="0" stroke="#4FB1A5" strokeOpacity="0.85" strokeWidth="1.4" />
        <line x1="0" y1="-5" x2="0" y2="5" stroke="#4FB1A5" strokeOpacity="0.85" strokeWidth="1.4" />
      </g>

      {/* Secondary spring links */}
      {(['hairBackSpring', 'apronSpring'] as const).map((spId) => {
        const bone = BONE_BY_ID[spId];
        const p = world[bone.parent!];
        const c = world[spId];
        return (
          <line
            key={spId}
            x1={p.x}
            y1={p.y}
            x2={c.x}
            y2={c.y}
            stroke="#E3B261"
            strokeOpacity="0.75"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        );
      })}

      {/* Draggable FK Joint Nodes */}
      {INTERACTIVE_NODES.map((node) => {
        const pos = getInteractiveNodeWorldPos(node, world);
        const key = `${dir}:${node.id}`;
        const isActive = activeDragKey === key;
        const isHovered = hoveredNodeKey === key;
        const baseR = node.isToePivot ? 3.8 : node.isPrimaryOrange ? 5.2 : 4.0;
        const r = isActive || isHovered ? baseR * 1.38 : baseR;

        return (
          <g
            key={node.id}
            transform={`translate(${pos.x} ${pos.y})`}
            onPointerDown={(e) => onNodePointerDown(e, dir, node)}
            onPointerEnter={() => onNodeHover(key)}
            onPointerLeave={() => onNodeHover(null)}
            className="cursor-grab active:cursor-grabbing"
          >
            {/* Enlarged invisible hit target for effortless mouse & touch dragging */}
            <circle r="13" fill="transparent" />
            {(isActive || isHovered) && (
              <circle
                r={r * 1.85}
                fill={node.isPrimaryOrange ? 'rgba(232,122,62,0.34)' : 'rgba(79,177,165,0.34)'}
              />
            )}
            <circle
              r={r}
              fill={node.isPrimaryOrange ? '#E87A3E' : '#142121'}
              stroke={
                node.isPrimaryOrange
                  ? '#F7F1E5'
                  : isActive
                    ? '#F7F1E5'
                    : node.isPropSocket
                      ? '#E3B261'
                      : '#4FB1A5'
              }
              strokeWidth="2.1"
            />
          </g>
        );
      })}
    </g>
  );
}

/**
 * Pure-SVG Dynamic Camera-Depth Debug Callouts
 */
function PureSvgDebugDepth({
  dir,
  world,
  solved,
  hiddenSlots,
}: {
  dir: Direction4;
  world: Record<BoneId, WorldBoneTransform>;
  solved: SolvedDepthResult;
  hiddenSlots: Set<RenderSlotId>;
}) {
  const mirror = DIRECTION_META[dir].mirror ? -1 : 1;
  const highlights: RenderSlotId[] = [
    'hairBack',
    'base_farArm',
    'outer_coat',
    'base_head',
    'acc_hat',
    'outer_nearSleeve',
    'acc_prop',
  ];
  const badgeText = DIRECTION_META[dir].limbMapNote;
  const bw = badgeText.length * 5.6 + 14;

  return (
    <g>
      <rect
        x={-bw * 0.5}
        y={-236}
        width={bw}
        height={16}
        rx={4}
        fill={solved.invertedLimbs ? 'rgba(196,81,45,0.9)' : 'rgba(20,33,33,0.9)'}
        stroke={solved.invertedLimbs ? '#F4A690' : '#4FB1A5'}
        strokeWidth="1"
      />
      <text
        x="0"
        y="-228"
        fill="#F7F1E5"
        fontSize="8.5"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="600"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {badgeText}
      </text>

      {highlights.map((slotId, idx) => {
        if (hiddenSlots.has(slotId)) return null;
        const rank = solved.rankMap[slotId];
        if (rank < 0) return null;
        const meta = LAYER_BY_ID[slotId];
        const b = world[meta.anchorBone];
        const wx = b.x * mirror;
        const wy = b.y;
        const side = idx % 2 === 0 ? -1 : 1;
        const px = side * 66;
        const py = wy - 8 + (idx - 3) * 4;
        return (
          <g key={slotId}>
            <line x1={wx} y1={wy} x2={px} y2={py} stroke="rgba(79,177,165,0.55)" strokeWidth="1" />
            <rect
              x={px - 24}
              y={py - 7.5}
              width="48"
              height="15"
              rx="3"
              fill="rgba(20,33,33,0.92)"
              stroke="#4FB1A5"
              strokeWidth="1"
            />
            <text
              x={px}
              y={py}
              fill="#F7F1E5"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {`Z${String(rank).padStart(2, '0')}·#${meta.num}`}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Pure-SVG Isometric Floor Pedestal Ring & Facing Vector Arrow
 */
function PureSvgPedestalRing({
  direction,
  isFocused,
}: {
  direction: Direction4;
  isFocused: boolean;
}) {
  const vecs: Record<Direction4, [number, number]> = {
    NE: [1, -0.44],
    NW: [-1, -0.44],
    SE: [1, 0.44],
    SW: [-1, 0.44],
  };
  const [vx, vy] = vecs[direction];
  const sx = vx * 34;
  const sy = vy * 12;
  const ex = vx * 56;
  const ey = vy * 19.5;
  const ang = Math.atan2(ey - sy, ex - sx);
  const head = 5.5;
  const p1x = ex - head * Math.cos(ang - 0.5);
  const p1y = ey - head * Math.sin(ang - 0.5);
  const p2x = ex - head * Math.cos(ang + 0.5);
  const p2y = ey - head * Math.sin(ang + 0.5);
  const strokeCol = isFocused ? '#E87A3E' : '#4FB1A5';

  return (
    <g>
      <ellipse cx="0" cy="1.5" rx="40" ry="12.5" fill="rgba(7, 15, 15, 0.42)" />
      <ellipse
        cx="0"
        cy="0"
        rx="45"
        ry="14"
        fill="none"
        stroke={isFocused ? 'rgba(196, 81, 45, 0.9)' : 'rgba(79, 177, 165, 0.45)'}
        strokeWidth={isFocused ? 1.8 : 1.25}
      />
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={strokeCol} strokeWidth="1.6" />
      <polygon points={`${ex},${ey} ${p1x},${p1y} ${p2x},${p2y}`} fill={strokeCol} />
    </g>
  );
}

// ============================================================================
// 7. MAIN STUDIO APPLICATION (PURE INLINE SVG CHARACTER MAKER + RIG STUDIO)
// ============================================================================

const BUF_W = 280;
const BUF_H = 340;

interface RenderedViewSlot {
  dir: Direction4;
  cx: number;
  floorY: number;
  scale: number;
  mirror: 1 | -1;
  world: Record<BoneId, WorldBoneTransform>;
}

export default function App() {
  // Top control bar state
  const [activeView, setActiveView] = useState<ActiveViewFilter>('ALL');
  const [studioMode, setStudioMode] = useState<StudioMode>('RIG_EDIT');
  const [showRig, setShowRig] = useState<boolean>(true);
  const [showGhosts, setShowGhosts] = useState<boolean>(false);
  const [debugDepth, setDebugDepth] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1.0);

  // Right Inspector Tab ('CHAR_MAKER' | 'RIG_PARAM') & Centralized characterSkinState JSON Store
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('CHAR_MAKER');
  const [castPreset, setCastPreset] = useState<CastPresetId>('STANDARD_21H');
  const [selectedSlotId, setSelectedSlotId] = useState<BoneSlotId>('slot_torso_base');
  const [characterSkinState, setCharacterSkinState] = useState<CharacterSkinState>(
    DEFAULT_CHARACTER_SKIN_STATE
  );

  // Animation playback state
  const [animPreset, setAnimPreset] = useState<AnimPresetId>('Idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [animTime, setAnimTime] = useState<number>(0);

  // 23-Layer tree state (visibility, solo, opacity, collapsible tiers, drag order)
  const [collapsedTiers, setCollapsedTiers] = useState<Set<LayerTierId>>(new Set());
  const [hiddenSlots, setHiddenSlots] = useState<Set<RenderSlotId>>(() => new Set<RenderSlotId>());
  const [soloSlots, setSoloSlots] = useState<Set<RenderSlotId>>(new Set());
  const [layerOpacity, setLayerOpacity] = useState<Record<RenderSlotId, number>>(() =>
    Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<RenderSlotId, number>
  );
  const [userLayerOrder, setUserLayerOrder] = useState<RenderSlotId[]>(() =>
    LAYER_MANIFEST.map((m) => m.id)
  );
  const [useManualOrderOverride, setUseManualOrderOverride] = useState<boolean>(false);
  const [draggedLayerId, setDraggedLayerId] = useState<RenderSlotId | null>(null);

  // Parametric rig, posture & layer offset inspector state
  const [rigParams, setRigParams] = useState<ParametricRigConfig>({
    headHeight: 1.0,
    shoulderWidth: 1.0,
    armLength: 1.0,
    legLength: 1.0,
    torsoTaper: 0.0,
    heightRatio: 1.0,
    pelvisWidth: 1.0,
    armRestSplay: 0,
    elbowBendBias: 0,
    footToeOut: 11.5,
    floorContactY: 0,
  });
  const [postureParams, setPostureParams] = useState<PostureRigConfig>({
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
  });
  const [layerOffsets, setLayerOffsets] = useState<LayerOffsetsConfig>({
    hairBounce: 1.0,
    apronOffset: 0,
    propSocketX: 0,
    propSocketY: 0,
    propAutoLevel: true,
  });

  // Interactive FK & 2-Bone Cosine-Law IK manual bone angles & drag feedback
  const [manualBoneAngles, setManualBoneAngles] = useState<Partial<Record<BoneId, number>>>({});
  const [capturedKeyframes, setCapturedKeyframes] = useState<CapturedPoseKeyframe[]>([]);
  const [hoveredNodeKey, setHoveredNodeKey] = useState<string | null>(null);
  const [activeDragInfo, setActiveDragInfo] = useState<{
    key: string;
    label: string;
    boneId: BoneId;
    angleDeg: number;
    isIk?: boolean;
  } | null>(null);

  // Viewport size tracking for responsive pure-SVG viewBox
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 560 });

  // Mobile panel switcher for narrow screens
  const [mobilePanel, setMobilePanel] = useState<'canvas' | 'layers' | 'inspector'>('canvas');

  // Toast feedback (never uses alert/confirm)
  const [toast, setToast] = useState<string | null>(null);
  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  // Refs for pure-SVG interactive FK dragging & spring physics
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastTsRef = useRef<number>(0);
  const springsFrontRef = useRef(createSpringStates());
  const springsBackRef = useRef(createSpringStates());
  const renderedViewsRef = useRef<RenderedViewSlot[]>([]);

  const dragSessionRef = useRef<{
    dir: Direction4;
    node: DraggableNodeSpec;
  } | null>(null);

  // Live dynamic depth solver preview for the currently inspected view
  const inspectDir: Direction4 = activeView === 'ALL' ? 'SE' : activeView;
  const inspectedDepth = useMemo(
    () => solveDynamicDepthOrder(inspectDir, userLayerOrder, useManualOrderOverride),
    [inspectDir, userLayerOrder, useManualOrderOverride]
  );

  // Character Maker slot updater
  const updateSkinSlot = (slotId: BoneSlotId, patch: Partial<CharacterSkinSlotConfig>) => {
    setCharacterSkinState((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotId]: {
          ...prev.slots[slotId],
          ...patch,
        },
      },
    }));
  };

  // Layer visibility / solo / reorder handlers
  const toggleTierCollapse = (tier: LayerTierId) => {
    setCollapsedTiers((prev) => {
      const next = new Set(prev);
      if (next.has(tier)) next.delete(tier);
      else next.add(tier);
      return next;
    });
  };

  const toggleSlotHidden = (id: RenderSlotId) => {
    setHiddenSlots((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSlotSolo = (id: RenderSlotId) => {
    setSoloSlots((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleTierVisibility = (tier: LayerTierId) => {
    const tierIds = LAYER_MANIFEST.filter((m) => m.tier === tier).map((m) => m.id);
    setHiddenSlots((prev) => {
      const next = new Set(prev);
      const allHidden = tierIds.every((id) => next.has(id));
      tierIds.forEach((id) => {
        if (allHidden) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  };

  const reorderLayer = (sourceId: RenderSlotId, targetId: RenderSlotId) => {
    if (sourceId === targetId) return;
    setUserLayerOrder((prev) => {
      const next = [...prev];
      const fromIdx = next.indexOf(sourceId);
      const toIdx = next.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const nudgeLayerOrder = (id: RenderSlotId, delta: -1 | 1) => {
    setUserLayerOrder((prev) => {
      const idx = prev.indexOf(id);
      const target = idx + delta;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  // ============================================================================
  // PURE-SVG INTERACTIVE FK & 2-BONE COSINE-LAW IK POINTER HANDLERS
  // ============================================================================

  const solveTwoBoneIkChain = (
    rootBoneId: BoneId,
    midBoneId: BoneId,
    targetX: number,
    targetY: number,
    view: RenderedViewSlot,
    bendDirectionSign: 1 | -1
  ): { rootLocalManual: number; midLocalManual: number; angleDeg: number } | null => {
    const rootDef = BONE_BY_ID[rootBoneId];
    const midDef = BONE_BY_ID[midBoneId];
    const rootW = view.world[rootBoneId];
    const parentWorldRot = rootDef.parent ? view.world[rootDef.parent].rotation : 0;

    const isArm = rootBoneId === 'nearShoulder' || rootBoneId === 'farShoulder';
    const lenScale = isArm ? rigParams.armLength : rigParams.legLength;
    const L1 = rootDef.length * lenScale;
    const L2 = midDef.length * lenScale;

    const dx = targetX - rootW.x;
    const dy = targetY - rootW.y;
    const rawDist = Math.hypot(dx, dy);
    if (rawDist < 2) return null;

    const minReach = Math.max(4, Math.abs(L1 - L2) + 1.5);
    const maxReach = Math.max(minReach + 1, L1 + L2 - 1.2);
    const d = Math.max(minReach, Math.min(maxReach, rawDist));

    // Cosine-Law interior angles
    const cosMid = Math.max(-1, Math.min(1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
    const midBendRad = bendDirectionSign * Math.acos(cosMid);

    const cosShoulderOffset = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const shoulderOffsetRad = bendDirectionSign * Math.acos(cosShoulderOffset);

    // Bone rest direction points along +Y (angle = atan2(dy, dx) - PI/2)
    const targetAimWorld = Math.atan2(dy, dx) - Math.PI * 0.5;
    const desiredRootWorld = targetAimWorld - shoulderOffsetRad;

    const splayOffset =
      rootBoneId === 'nearShoulder'
        ? (rigParams.armRestSplay * Math.PI) / 180
        : rootBoneId === 'farShoulder'
          ? (-rigParams.armRestSplay * Math.PI) / 180
          : 0;
    const elbowBiasOffset = isArm ? (rigParams.elbowBendBias * Math.PI) / 180 : 0;

    let rootLocalManual = desiredRootWorld - parentWorldRot - rootDef.restRotation - splayOffset;
    rootLocalManual = Math.atan2(Math.sin(rootLocalManual), Math.cos(rootLocalManual));
    const rootMin = ((rootDef.minDeg ?? -150) * Math.PI) / 180;
    const rootMax = ((rootDef.maxDeg ?? 150) * Math.PI) / 180;
    rootLocalManual = Math.max(rootMin, Math.min(rootMax, rootLocalManual));

    let midLocalManual = midBendRad - midDef.restRotation - elbowBiasOffset;
    midLocalManual = Math.atan2(Math.sin(midLocalManual), Math.cos(midLocalManual));
    const midMin = ((midDef.minDeg ?? -135) * Math.PI) / 180;
    const midMax = ((midDef.maxDeg ?? 135) * Math.PI) / 180;
    midLocalManual = Math.max(midMin, Math.min(midMax, midLocalManual));

    return {
      rootLocalManual,
      midLocalManual,
      angleDeg: Math.round((midLocalManual * 180) / Math.PI),
    };
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    dir: Direction4,
    node: DraggableNodeSpec
  ) => {
    if (!showRig && studioMode !== 'RIG_EDIT') return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragSessionRef.current = { dir, node };
    const isIkNode =
      node.id === 'wristL' || node.id === 'wristR' || node.id === 'ankleL' || node.id === 'ankleR';
    const currentDeg = Math.round(((manualBoneAngles[node.targetRotateBone] ?? 0) * 180) / Math.PI);
    setActiveDragInfo({
      key: `${dir}:${node.id}`,
      label: isIkNode ? `${node.label} (2-Bone IK)` : node.label,
      boneId: node.targetRotateBone,
      angleDeg: currentDeg,
      isIk: isIkNode,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragSessionRef.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const { dir, node } = dragSessionRef.current;
    const view = renderedViewsRef.current.find((v) => v.dir === dir);
    if (!view) return;

    const lx = (x - view.cx) / (view.scale * view.mirror);
    const ly = (y - view.floorY) / view.scale;

    // 2-Bone Analytical Cosine-Law IK when dragging Wrist (L/R) or Ankle (L/R)
    if (node.id === 'wristL' || node.id === 'wristR' || node.id === 'ankleL' || node.id === 'ankleR') {
      const chainMap: Record<
        'wristL' | 'wristR' | 'ankleL' | 'ankleR',
        { root: BoneId; mid: BoneId; bendSign: 1 | -1 }
      > = {
        wristL: { root: 'nearShoulder', mid: 'nearElbow', bendSign: -1 },
        wristR: { root: 'farShoulder', mid: 'farElbow', bendSign: -1 },
        ankleL: { root: 'nearHip', mid: 'nearKnee', bendSign: 1 },
        ankleR: { root: 'farHip', mid: 'farKnee', bendSign: 1 },
      };
      const chain = chainMap[node.id];
      const solvedIk = solveTwoBoneIkChain(chain.root, chain.mid, lx, ly, view, chain.bendSign);
      if (!solvedIk) return;

      setManualBoneAngles((prev) => ({
        ...prev,
        [chain.root]: solvedIk.rootLocalManual,
        [chain.mid]: solvedIk.midLocalManual,
      }));
      setActiveDragInfo({
        key: `${dir}:${node.id}`,
        label: `${node.label} (2-Bone IK)`,
        boneId: chain.mid,
        angleDeg: solvedIk.angleDeg,
        isIk: true,
      });
      return;
    }

    const rotBoneDef = BONE_BY_ID[node.targetRotateBone];
    const pivotW = view.world[node.pivotBone];
    const parentWorldRot = rotBoneDef.parent ? view.world[rotBoneDef.parent].rotation : 0;

    const dx = lx - pivotW.x;
    const dy = ly - pivotW.y;
    if (Math.hypot(dx, dy) < 3) return;

    const desiredWorldAngle =
      node.isPropSocket || node.isToePivot
        ? Math.atan2(dy, dx)
        : node.upwardAim
          ? Math.atan2(dy, dx) + Math.PI * 0.5
          : Math.atan2(dy, dx) - Math.PI * 0.5;

    let localManual =
      node.isPropSocket && layerOffsets.propAutoLevel
        ? desiredWorldAngle
        : desiredWorldAngle - parentWorldRot - rotBoneDef.restRotation;
    localManual = Math.atan2(Math.sin(localManual), Math.cos(localManual));

    const minRad = ((rotBoneDef.minDeg ?? -120) * Math.PI) / 180;
    const maxRad = ((rotBoneDef.maxDeg ?? 120) * Math.PI) / 180;
    const clamped = Math.max(minRad, Math.min(maxRad, localManual));

    setManualBoneAngles((prev) => ({ ...prev, [node.targetRotateBone]: clamped }));
    setActiveDragInfo({
      key: `${dir}:${node.id}`,
      label: node.label,
      boneId: node.targetRotateBone,
      angleDeg: Math.round((clamped * 180) / Math.PI),
    });
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragSessionRef.current) {
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
      dragSessionRef.current = null;
      setActiveDragInfo(null);
    }
  };

  const handleCapturePoseKeyframe = () => {
    const idx = capturedKeyframes.length + 1;
    const now = new Date();
    const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const nextKf: CapturedPoseKeyframe = {
      id: `kf_${Date.now()}`,
      name: `Pose #${idx} (${animPreset})`,
      capturedAt: stamp,
      manualBoneAngles: { ...manualBoneAngles },
      postureParams: { ...postureParams },
    };
    setCapturedKeyframes((prev) => [...prev, nextKf]);
    pushToast(`Captured ${nextKf.name} at ${stamp}`);
  };

  const handleApplyPoseKeyframe = (kf: CapturedPoseKeyframe) => {
    setManualBoneAngles({ ...kf.manualBoneAngles });
    setPostureParams({ ...kf.postureParams });
    setStudioMode('RIG_EDIT');
    pushToast(`Restored ${kf.name}`);
  };

  // ============================================================================
  // EXPORT PIPELINE: Copy Rig JSON, Export Layer Map, Pure SVG Sheet, TS Bundle
  // ============================================================================

  const buildRigPayload = useCallback(() => {
    const depthTables = Object.fromEntries(
      DIRECTIONS.map((dir) => {
        const res = solveDynamicDepthOrder(dir, userLayerOrder, useManualOrderOverride);
        return [
          dir,
          {
            orientation: DIRECTION_META[dir].orientation,
            mirrorScaleX: DIRECTION_META[dir].mirror ? -1 : 1,
            invertedLimbs: res.invertedLimbs,
            drawOrderBackToFront: res.ordered,
            culled: Array.from(res.culled),
          },
        ];
      })
    );

    return {
      studio: 'Hearth & Roast • Pure-SVG Character Maker & Puppet Studio (V3.0)',
      scaleConstant: '2.4H',
      characterSkinState,
      rigParams,
      postureParams,
      layerOffsets,
      manualBoneAnglesRad: manualBoneAngles,
      capturedKeyframes,
      activeAnimPreset: animPreset,
      layers23: LAYER_MANIFEST.map((m) => ({
        ...m,
        visible: soloSlots.size > 0 ? soloSlots.has(m.id) : !hiddenSlots.has(m.id),
        solo: soloSlots.has(m.id),
        opacity: layerOpacity[m.id] ?? 1,
      })),
      dynamicDepthTables: depthTables,
    };
  }, [
    characterSkinState,
    rigParams,
    postureParams,
    layerOffsets,
    manualBoneAngles,
    animPreset,
    userLayerOrder,
    useManualOrderOverride,
    hiddenSlots,
    soloSlots,
    layerOpacity,
  ]);

  const handleCopyRigJson = async () => {
    const json = JSON.stringify(buildRigPayload(), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      pushToast('Copied Pure-SVG Character Maker & Rig JSON to clipboard');
    } catch {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hearth-roast-character-skin-v3.json';
      a.click();
      URL.revokeObjectURL(url);
      pushToast('Downloaded Character Skin & Rig JSON');
    }
  };

  const handleExportLayerMap = () => {
    const payload = buildRigPayload();
    const layerMap = {
      studio: payload.studio,
      boneAttachmentGroups: BONE_ATTACHMENT_GROUPS,
      characterSkinState: payload.characterSkinState,
      layers23: payload.layers23,
      dynamicDepthTables: payload.dynamicDepthTables,
    };
    const blob = new Blob([JSON.stringify(layerMap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hearth-roast-svg-slots-map.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported Pure-SVG Slot & Depth Map JSON');
  };

  const handleDownloadSvgSheet = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hearth-roast-4way-vector-${animPreset.toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Downloaded Pure-Vector 4-Way SVG Sheet (.svg)');
  };

  const handleExportTsBundle = () => {
    const payload = buildRigPayload();
    const tsCode = `// Generated by Hearth & Roast • Pure-SVG Character Maker & Puppet Studio (V3.0)
// Zero-Raster 2.4H Chibi Puppet Rig Bundle & Bone-Anchored SVG Slot Manifest

export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';

export const CHARACTER_MAKER_BUNDLE = ${JSON.stringify(
      {
        scaleConstant: payload.scaleConstant,
        characterSkinState: payload.characterSkinState,
        rigParams: payload.rigParams,
        postureParams: payload.postureParams,
        layerOffsets: payload.layerOffsets,
        manualBoneAnglesRad: payload.manualBoneAnglesRad,
        bones: BONE_HIERARCHY,
        boneAttachmentGroups: BONE_ATTACHMENT_GROUPS,
        dynamicDepthTables: payload.dynamicDepthTables,
      },
      null,
      2
    )} as const;
`;
    const blob = new Blob([tsCode], { type: 'text/typescript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hearthRoastCharacterMakerBundle.ts';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported TypeScript Character Maker Bundle (.ts)');
  };

  // ============================================================================
  // VIEWPORT RESIZE & ANIMATION CLOCK
  // ============================================================================

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      setViewportSize({
        w: Math.max(320, Math.floor(rect.width)),
        h: Math.max(300, Math.floor(rect.height)),
      });
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    syncSize();
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!isPlaying || studioMode === 'RIG_EDIT') {
      lastTsRef.current = 0;
      return;
    }
    let rafId = 0;
    const tick = (ts: number) => {
      const dt = lastTsRef.current ? Math.min(0.05, (ts - lastTsRef.current) / 1000) : 0.016;
      lastTsRef.current = ts;
      setAnimTime((t) => t + dt * animSpeed);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, studioMode, animSpeed]);

  // Solve 2.4H FK Skeletons for FRONT_34 (SE/SW) and BACK_34 (NE/NW)
  const evalFront = evaluateAnimationPreset(animPreset, animTime, 'FRONT_34');
  const evalBack = evaluateAnimationPreset(animPreset, animTime, 'BACK_34');

  const worldFront = solveSkeletonFK(
    'FRONT_34',
    studioMode === 'RIG_EDIT' ? {} : evalFront.pose,
    manualBoneAngles,
    rigParams,
    postureParams,
    layerOffsets,
    springsFrontRef.current,
    0.016
  );
  const worldBack = solveSkeletonFK(
    'BACK_34',
    studioMode === 'RIG_EDIT' ? {} : evalBack.pose,
    manualBoneAngles,
    rigParams,
    postureParams,
    layerOffsets,
    springsBackRef.current,
    0.016
  );

  const ghostFront = showGhosts
    ? solveSkeletonFK(
        'FRONT_34',
        studioMode === 'ANIM_TEST'
          ? evaluateAnimationPreset(animPreset, animTime - 0.14, 'FRONT_34').pose
          : {},
        manualBoneAngles,
        rigParams,
        postureParams,
        layerOffsets,
        createSpringStates(),
        0.016
      )
    : null;

  const ghostBack = showGhosts
    ? solveSkeletonFK(
        'BACK_34',
        studioMode === 'ANIM_TEST'
          ? evaluateAnimationPreset(animPreset, animTime - 0.14, 'BACK_34').pose
          : {},
        manualBoneAngles,
        rigParams,
        postureParams,
        layerOffsets,
        createSpringStates(),
        0.016
      )
    : null;

  const cw = viewportSize.w;
  const ch = viewportSize.h;
  const visibleDirs: Direction4[] = activeView === 'ALL' ? DIRECTIONS : [activeView];
  const floorY = Math.round(ch * 0.78);
  const baseScale =
    activeView === 'ALL'
      ? Math.min(cw / 900, ch / 370) * 1.02 * zoom
      : Math.min(cw / 310, ch / 360) * 1.06 * zoom;
  const headH = 88 * rigParams.headHeight * characterSkinState.headScale * baseScale;
  const top24Y = floorY - 2.4 * headH;
  const seatY = floorY - 43 * baseScale;

  // Compute screen-space view anchors for pointer FK hit-testing
  const computedViews: RenderedViewSlot[] = visibleDirs.map((dir, idx) => {
    const cx =
      visibleDirs.length === 1
        ? cw * 0.5
        : Math.max(76, cw * 0.115) +
          ((cw - Math.max(76, cw * 0.115) * 2) * idx) / (visibleDirs.length - 1);
    const meta = DIRECTION_META[dir];
    const world = meta.orientation === 'FRONT_34' ? worldFront : worldBack;
    return {
      dir,
      cx,
      floorY,
      scale: baseScale,
      mirror: meta.mirror ? -1 : 1,
      world,
    };
  });
  renderedViewsRef.current = computedViews;

  const activeSlotConfig = characterSkinState.slots[selectedSlotId];

  return (
    <div className="h-screen w-full bg-[#142121] text-[#F7F1E5] flex flex-col overflow-hidden select-none">
      {/* ==================================================================== */}
      {/* TOP CONTROL BAR                                                      */}
      {/* ==================================================================== */}
      <header className="shrink-0 px-3 py-2 bg-[#0E1818] border-b border-[#4FB1A5]/25 flex flex-wrap items-center justify-between gap-2">
        {/* Brand Title */}
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-[#C4512D]/20 border border-[#C4512D]/60 flex items-center justify-center text-[#F29C7E]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <h1 className="text-xs sm:text-sm font-bold tracking-wider text-[#F7F1E5] font-mono">
              HEARTH &amp; ROAST • PURE-SVG CHARACTER MAKER (V3.0)
            </h1>
            <p className="text-[10px] font-mono text-[#4FB1A5]/80 tracking-wide">
              ZERO-RASTER INLINE SVG · 21 BONE SLOTS · VECTOR STICKER CUTOUT
            </p>
          </div>
        </div>

        {/* Active View Toggle */}
        <div className="flex items-center gap-1 bg-[#142121] p-1 rounded-md border border-[#4FB1A5]/25">
          {(['ALL', 'NE', 'NW', 'SE', 'SW'] as ActiveViewFilter[]).map((v) => (
            <button
              key={v}
              onClick={() => setActiveView(v)}
              className={`px-2 py-1 rounded text-[10px] font-mono font-semibold transition-colors ${
                activeView === v
                  ? 'bg-[#C4512D] text-[#F7F1E5] shadow-sm'
                  : 'text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-[#1E3131]'
              }`}
            >
              {v === 'ALL' ? 'ALL 4 VIEWS' : DIRECTION_META[v].code}
            </button>
          ))}
        </div>

        {/* Mode Switches */}
        <div className="flex items-center gap-1 bg-[#142121] p-1 rounded-md border border-[#4FB1A5]/25">
          {(
            [
              { id: 'RIG_EDIT', label: 'RIG EDIT' },
              { id: 'LAYER_COMPOSE', label: 'LAYER COMPOSE' },
              { id: 'ANIM_TEST', label: 'ANIM TEST' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setStudioMode(m.id);
                if (m.id === 'RIG_EDIT') setShowRig(true);
                if (m.id === 'ANIM_TEST') setIsPlaying(true);
              }}
              className={`px-2.5 py-1 rounded text-[10px] font-mono font-semibold transition-colors ${
                studioMode === m.id
                  ? 'bg-[#4FB1A5] text-[#0E1818]'
                  : 'text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-[#1E3131]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Global Toggles */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowRig((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold border transition-colors ${
              showRig
                ? 'bg-[#4FB1A5]/20 border-[#4FB1A5] text-[#8CE2D7]'
                : 'bg-[#142121] border-[#4FB1A5]/25 text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            SHOW RIG
          </button>
          <button
            onClick={() => setShowGhosts((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold border transition-colors ${
              showGhosts
                ? 'bg-[#E3B261]/20 border-[#E3B261] text-[#F5D293]'
                : 'bg-[#142121] border-[#4FB1A5]/25 text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
            }`}
          >
            <Ghost className="w-3 h-3" />
            SHOW GHOSTS
          </button>
          <button
            onClick={() => setDebugDepth((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold border transition-colors ${
              debugDepth
                ? 'bg-[#C4512D]/25 border-[#C4512D] text-[#F5A88D]'
                : 'bg-[#142121] border-[#4FB1A5]/25 text-[#F7F1E5]/60 hover:text-[#F7F1E5]'
            }`}
          >
            <Bug className="w-3 h-3" />
            DEBUG DEPTH
          </button>
        </div>
      </header>

      {/* Mobile Tab Selector (< lg) */}
      <div className="lg:hidden shrink-0 grid grid-cols-3 bg-[#0E1818] border-b border-[#4FB1A5]/25 text-[11px] font-mono">
        <button
          onClick={() => setMobilePanel('layers')}
          className={`flex items-center justify-center gap-1.5 py-2 border-b-2 ${
            mobilePanel === 'layers'
              ? 'border-[#C4512D] text-[#F7F1E5] bg-[#142121]'
              : 'border-transparent text-[#F7F1E5]/60'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          23-Layer Tree
        </button>
        <button
          onClick={() => setMobilePanel('canvas')}
          className={`flex items-center justify-center gap-1.5 py-2 border-b-2 ${
            mobilePanel === 'canvas'
              ? 'border-[#C4512D] text-[#F7F1E5] bg-[#142121]'
              : 'border-transparent text-[#F7F1E5]/60'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          Pure-SVG Stage
        </button>
        <button
          onClick={() => setMobilePanel('inspector')}
          className={`flex items-center justify-center gap-1.5 py-2 border-b-2 ${
            mobilePanel === 'inspector'
              ? 'border-[#C4512D] text-[#F7F1E5] bg-[#142121]'
              : 'border-transparent text-[#F7F1E5]/60'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          Character Maker
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 3-COLUMN STUDIO BODY                                                 */}
      {/* ==================================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANEL: 23-LAYER TREE & DYNAMIC DEPTH SOLVER */}
        <aside
          className={`${
            mobilePanel === 'layers' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[295px] xl:w-[315px] shrink-0 bg-[#0F1A1A] border-r border-[#4FB1A5]/20 min-h-0`}
        >
          <div className="px-3 py-2.5 border-b border-[#4FB1A5]/20 bg-[#0C1515] flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold font-mono tracking-wide text-[#F7F1E5]">
                <Layers className="w-3.5 h-3.5 text-[#4FB1A5]" />
                23-LAYER TREE
              </div>
              <div className="text-[10px] font-mono text-[#4FB1A5]/80">
                SOLVER VIEW: {DIRECTION_META[inspectDir].code}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {soloSlots.size > 0 && (
                <button
                  onClick={() => setSoloSlots(new Set())}
                  className="px-1.5 py-0.5 rounded bg-[#C4512D]/25 border border-[#C4512D]/60 text-[10px] font-mono text-[#F5A88D]"
                >
                  Clear Solo
                </button>
              )}
              <button
                onClick={() => {
                  setUserLayerOrder(LAYER_MANIFEST.map((m) => m.id));
                  setUseManualOrderOverride(false);
                  setHiddenSlots(new Set());
                  setSoloSlots(new Set());
                  setLayerOpacity(
                    Object.fromEntries(LAYER_MANIFEST.map((m) => [m.id, 1])) as Record<
                      RenderSlotId,
                      number
                    >
                  );
                  pushToast('Reset 23-layer tree to auto depth solver');
                }}
                className="p-1 rounded bg-[#182929] hover:bg-[#223939] text-[#F7F1E5]/80"
                title="Reset Layer Tree"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="px-3 py-1.5 bg-[#121F1F] border-b border-[#4FB1A5]/15 flex items-center justify-between text-[10px] font-mono">
            <span className="text-[#F7F1E5]/70">
              {useManualOrderOverride ? 'Strict Drag Order' : 'Auto Camera-Depth + Drag Bias'}
            </span>
            <button
              onClick={() => setUseManualOrderOverride((v) => !v)}
              className="text-[#4FB1A5] hover:underline"
            >
              {useManualOrderOverride ? 'Use Auto' : 'Strict Drag'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {LAYER_TIERS.map((tier) => {
              const isCollapsed = collapsedTiers.has(tier.id);
              const tierEntries = userLayerOrder
                .map((id) => LAYER_BY_ID[id])
                .filter((m) => m.tier === tier.id);
              const allHidden = tierEntries.every((m) => hiddenSlots.has(m.id));

              return (
                <div
                  key={tier.id}
                  className="rounded-lg bg-[#142222] border border-[#4FB1A5]/20 overflow-hidden"
                >
                  <div className="px-2.5 py-1.5 bg-[#101C1C] flex items-center justify-between gap-2">
                    <button
                      onClick={() => toggleTierCollapse(tier.id)}
                      className="flex items-center gap-1.5 text-left min-w-0 flex-1"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-[#4FB1A5]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#4FB1A5]" />
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border ${tier.badgeClass}`}
                      >
                        {tier.id}
                      </span>
                      <span className="text-[11px] font-semibold text-[#F7F1E5] truncate">
                        {tier.label}
                      </span>
                    </button>
                    <button
                      onClick={() => toggleTierVisibility(tier.id)}
                      className="p-1 rounded hover:bg-[#1E3131]"
                      title={`Toggle all ${tier.label}`}
                    >
                      {allHidden ? (
                        <EyeOff className="w-3.5 h-3.5 text-[#C4512D]" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 text-[#4FB1A5]" />
                      )}
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="divide-y divide-[#4FB1A5]/10">
                      {tierEntries.map((entry) => {
                        const isCulled = inspectedDepth.culled.has(entry.id);
                        const rank = inspectedDepth.rankMap[entry.id];
                        const isSolo = soloSlots.has(entry.id);
                        const isEffectivelyHidden =
                          (soloSlots.size > 0 && !isSolo) || hiddenSlots.has(entry.id);
                        const opacityVal = layerOpacity[entry.id] ?? 1;

                        return (
                          <div
                            key={entry.id}
                            draggable
                            onDragStart={() => setDraggedLayerId(entry.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (draggedLayerId) reorderLayer(draggedLayerId, entry.id);
                              setDraggedLayerId(null);
                            }}
                            onDragEnd={() => setDraggedLayerId(null)}
                            className={`px-2 py-1.5 space-y-1 transition-colors ${
                              draggedLayerId === entry.id
                                ? 'bg-[#C4512D]/20'
                                : isEffectivelyHidden
                                  ? 'bg-[#0E1818]/70 opacity-55'
                                  : 'hover:bg-[#192B2B]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 min-w-0">
                                <GripVertical className="w-3 h-3 text-[#4FB1A5]/45 cursor-grab shrink-0" />
                                <span className="font-mono text-[10px] text-[#4FB1A5]/80 shrink-0">
                                  {entry.num}
                                </span>
                                <span className="text-[11px] text-[#F7F1E5] truncate">
                                  {entry.label}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className={`px-1 py-0.5 rounded text-[9px] font-mono border ${
                                    isCulled
                                      ? 'bg-[#2B1B17] border-[#C4512D]/50 text-[#F29C7E]'
                                      : 'bg-[#0C1515] border-[#4FB1A5]/35 text-[#7AD6CA]'
                                  }`}
                                >
                                  {isCulled ? 'CULL' : `Z${String(rank).padStart(2, '0')}`}
                                </span>
                                <button
                                  onClick={() => nudgeLayerOrder(entry.id, -1)}
                                  className="p-0.5 rounded hover:bg-[#233A3A] text-[#F7F1E5]/60 hover:text-[#F7F1E5]"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => nudgeLayerOrder(entry.id, 1)}
                                  className="p-0.5 rounded hover:bg-[#233A3A] text-[#F7F1E5]/60 hover:text-[#F7F1E5]"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => toggleSlotSolo(entry.id)}
                                  className={`w-4 h-4 rounded text-[9px] font-mono font-bold border flex items-center justify-center ${
                                    isSolo
                                      ? 'bg-[#C4512D] border-[#F4A690] text-[#F7F1E5]'
                                      : 'bg-[#0E1818] border-[#4FB1A5]/30 text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                                  }`}
                                >
                                  S
                                </button>
                                <button
                                  onClick={() => toggleSlotHidden(entry.id)}
                                  className="p-0.5 rounded hover:bg-[#233A3A]"
                                >
                                  {hiddenSlots.has(entry.id) ? (
                                    <EyeOff className="w-3.5 h-3.5 text-[#C4512D]" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5 text-[#4FB1A5]" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pl-4">
                              <span className="text-[9px] font-mono text-[#F7F1E5]/45 w-7">OPAC</span>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={opacityVal}
                                onChange={(e) =>
                                  setLayerOpacity((prev) => ({
                                    ...prev,
                                    [entry.id]: parseFloat(e.target.value),
                                  }))
                                }
                                className="flex-1 h-1 accent-[#4FB1A5] cursor-pointer"
                              />
                              <span className="text-[9px] font-mono text-[#4FB1A5]/80 w-7 text-right">
                                {Math.round(opacityVal * 100)}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER VIEWPORT: PURE INLINE SVG STAGE (ZERO RASTER / ZERO BLUR) */}
        <main
          className={`${
            mobilePanel === 'canvas' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-w-0 relative`}
        >
          {/* Floating SVG Viewport HUD */}
          <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-2 bg-[#0E1818]/90 backdrop-blur-sm border border-[#4FB1A5]/30 rounded-md px-2.5 py-1 text-[10px] font-mono pointer-events-auto">
              <span className="px-1.5 py-0.5 rounded bg-[#4FB1A5]/20 border border-[#4FB1A5]/50 text-[#8CE2D7] font-bold">
                PURE INLINE &lt;SVG&gt;
              </span>
              <span className="text-[#F7F1E5]/85">
                {`CLEAN 2.4H BASELINE · SELECTED SLOT: ${selectedSlotId}`}
              </span>
              {activeDragInfo && (
                <span className="px-1.5 py-0.5 rounded bg-[#C4512D] text-[#F7F1E5]">
                  {activeDragInfo.label}: {activeDragInfo.angleDeg}°
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 bg-[#0E1818]/90 backdrop-blur-sm border border-[#4FB1A5]/30 rounded-md px-1.5 py-0.5 pointer-events-auto">
              <button
                onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
                className="p-1 rounded hover:bg-[#1E3131] text-[#F7F1E5]"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-[#F7F1E5] w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
                className="p-1 rounded hover:bg-[#1E3131] text-[#F7F1E5]"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Crisp GeometricPrecision Inline SVG Viewport */}
          <div ref={containerRef} className="flex-1 min-h-0 relative bg-[#142121]">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${cw} ${ch}`}
              shapeRendering="geometricPrecision"
              strokeLinecap="round"
              strokeLinejoin="round"
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              style={{ touchAction: 'none' }}
              className="block w-full h-full"
            >
              <StudioSvgDefs
                inkHex={characterSkinState.inkHex}
                inkWidth={characterSkinState.inkWidth}
              />

              {/* Pure-Vector Architectural Drafting Grid */}
              <defs>
                <pattern id="draft_grid_minor" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path
                    d="M 24 0 L 0 0 0 24"
                    fill="none"
                    stroke="#4FB1A5"
                    strokeOpacity="0.09"
                    strokeWidth="1"
                  />
                </pattern>
                <pattern id="draft_grid_major" width="120" height="120" patternUnits="userSpaceOnUse">
                  <rect width="120" height="120" fill="url(#draft_grid_minor)" />
                  <path
                    d="M 120 0 L 0 0 0 120"
                    fill="none"
                    stroke="#4FB1A5"
                    strokeOpacity="0.18"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width={cw} height={ch} fill="#142121" />
              <rect width={cw} height={ch} fill="url(#draft_grid_major)" />

              {/* 2.4H Crown Datum Line */}
              <line
                x1="18"
                y1={top24Y}
                x2={cw - 18}
                y2={top24Y}
                stroke="#4FB1A5"
                strokeOpacity="0.22"
                strokeDasharray="4 6"
                strokeWidth="1"
              />
              <text
                x="22"
                y={top24Y - 5}
                fill="#4FB1A5"
                fillOpacity="0.6"
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="600"
              >
                {`2.4H CROWN DATUM (${(2.4 * rigParams.headHeight).toFixed(2)}H)`}
              </text>

              {/* Chair Seat Datum Line when Sit preset is active */}
              {evalFront.isSitting && studioMode !== 'RIG_EDIT' && (
                <g>
                  <line
                    x1="18"
                    y1={seatY}
                    x2={cw - 18}
                    y2={seatY}
                    stroke="#E3B261"
                    strokeOpacity="0.58"
                    strokeDasharray="5 5"
                    strokeWidth="1.25"
                  />
                  <text
                    x="22"
                    y={seatY - 5}
                    fill="#F5D293"
                    fillOpacity="0.85"
                    fontSize="9"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fontWeight="600"
                  >
                    SEAT DATUM (CHAIR 90° PELVIS LOCK)
                  </text>
                </g>
              )}

              {/* Shared FLOOR DATUM (Y = 0.0H) */}
              <line
                x1="18"
                y1={floorY}
                x2={cw - 18}
                y2={floorY}
                stroke="#4FB1A5"
                strokeOpacity="0.45"
                strokeDasharray="7 5"
                strokeWidth="1.3"
              />
              <text
                x={cw * 0.5}
                y={floorY - 7}
                fill="#F7F1E5"
                fillOpacity="0.72"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="600"
                textAnchor="middle"
              >
                FLOOR DATUM (Y = 0.0H)
              </text>

              {/* 4-Way Isometric View Turnaround Slots (NE, NW, SE, SW) */}
              {computedViews.map(({ dir, cx, floorY: fy, scale }) => {
                const meta = DIRECTION_META[dir];
                const world = meta.orientation === 'FRONT_34' ? worldFront : worldBack;
                const solved = solveDynamicDepthOrder(dir, userLayerOrder, useManualOrderOverride);
                const gWorld = meta.orientation === 'FRONT_34' ? ghostFront! : ghostBack!;

                return (
                  <g key={dir} transform={`translate(${cx} ${fy}) scale(${scale})`}>
                    {/* Isometric Floor Ring & Facing Vector */}
                    <PureSvgPedestalRing direction={dir} isFocused={activeView === dir} />

                    {/* Optional Onion-Skin / Baseline Ghost */}
                    {showGhosts && (
                      <g opacity="0.26">
                        <PureSvgPuppetView
                          dir={dir}
                          world={gWorld}
                          skinState={characterSkinState}
                          rigParams={rigParams}
                          postureParams={postureParams}
                          layerOffsets={layerOffsets}
                          castPreset={castPreset}
                          hiddenSlots={new Set()}
                          soloSlots={new Set()}
                          layerOpacity={layerOpacity}
                        />
                      </g>
                    )}

                    {/* Master Pure-SVG Blank Baseline Group with Standardized Bone-Anchored Slots */}
                    <PureSvgPuppetView
                      dir={dir}
                      world={world}
                      skinState={characterSkinState}
                      rigParams={rigParams}
                      postureParams={postureParams}
                      layerOffsets={layerOffsets}
                      castPreset={castPreset}
                      hiddenSlots={hiddenSlots}
                      soloSlots={soloSlots}
                      layerOpacity={layerOpacity}
                    />

                    {/* Cyan & Orange Interactive FK Skeleton Overlay */}
                    {(showRig || studioMode === 'RIG_EDIT') && (
                      <PureSvgSkeletonOverlay
                        dir={dir}
                        world={world}
                        hoveredNodeKey={hoveredNodeKey}
                        activeDragKey={activeDragInfo?.key ?? null}
                        onNodePointerDown={handleNodePointerDown}
                        onNodeHover={setHoveredNodeKey}
                      />
                    )}

                    {/* Dynamic Depth Debug Badges */}
                    {debugDepth && (
                      <PureSvgDebugDepth
                        dir={dir}
                        world={world}
                        solved={solved}
                        hiddenSlots={hiddenSlots}
                      />
                    )}

                    {/* View Slot Caption */}
                    <text
                      x="0"
                      y={22 / scale}
                      fill="#F7F1E5"
                      fontSize={11 / scale}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {meta.code}
                    </text>
                    <text
                      x="0"
                      y={36 / scale}
                      fill={meta.mirror ? '#E87A3E' : '#4FB1A5'}
                      fillOpacity="0.85"
                      fontSize={9.5 / scale}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontWeight="500"
                      textAnchor="middle"
                    >
                      {meta.subtitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Bottom Status & Quick Playback Strip */}
          <div className="shrink-0 px-3 py-2 bg-[#0E1818] border-t border-[#4FB1A5]/20 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  if (studioMode === 'RIG_EDIT') setStudioMode('ANIM_TEST');
                  setIsPlaying((p) => !p);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#4FB1A5]/20 hover:bg-[#4FB1A5]/30 border border-[#4FB1A5]/60 text-[#8CE2D7] font-semibold"
              >
                {isPlaying && studioMode !== 'RIG_EDIT' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{isPlaying && studioMode !== 'RIG_EDIT' ? 'Pause' : 'Play'}</span>
              </button>
              <div className="flex items-center gap-1 bg-[#142121] border border-[#4FB1A5]/25 rounded px-1.5 py-0.5">
                {[0.5, 1, 1.5].map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setAnimSpeed(sp)}
                    className={`px-1.5 py-0.5 rounded text-[10px] ${
                      animSpeed === sp
                        ? 'bg-[#C4512D] text-[#F7F1E5]'
                        : 'text-[#F7F1E5]/65 hover:text-[#F7F1E5]'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
              <button
                onClick={handleCapturePoseKeyframe}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#C4512D]/25 hover:bg-[#C4512D]/35 border border-[#C4512D] text-[#F5A88D] font-semibold"
                title="Save current FK/IK joint angles & 2.5D posture as a pose keyframe"
              >
                <Sparkles className="w-3 h-3 text-[#E87A3E]" />
                <span>Capture Pose Keyframe</span>
                {capturedKeyframes.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-[#0E1818] text-[#8CE2D7] text-[9.5px]">
                    {capturedKeyframes.length}
                  </span>
                )}
              </button>
              {capturedKeyframes.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto max-w-[230px]">
                  {capturedKeyframes.slice(-3).map((kf, i) => (
                    <button
                      key={kf.id}
                      onClick={() => handleApplyPoseKeyframe(kf)}
                      className="px-2 py-0.5 rounded bg-[#142121] hover:bg-[#1E3131] border border-[#4FB1A5]/35 text-[9.5px] text-[#8CE2D7] shrink-0"
                      title={`Restore ${kf.name} (${kf.capturedAt})`}
                    >
                      KF#{capturedKeyframes.length - Math.min(3, capturedKeyframes.length) + i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {(['Idle', 'Walk', 'Sit', 'Wave', 'Sip'] as AnimPresetId[]).map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    setAnimPreset(preset);
                    setStudioMode('ANIM_TEST');
                    setIsPlaying(true);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                    animPreset === preset && studioMode === 'ANIM_TEST'
                      ? 'bg-[#C4512D] border-[#F4A690] text-[#F7F1E5]'
                      : 'bg-[#142121] border-[#4FB1A5]/25 text-[#F7F1E5]/70 hover:text-[#F7F1E5]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Toast Feedback Banner */}
          {toast && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-md bg-[#0E1818]/95 border border-[#4FB1A5] text-[11px] font-mono text-[#8CE2D7] shadow-lg">
              {toast}
            </div>
          )}
        </main>

        {/* RIGHT PANEL: CHARACTER MAKER & PARAMETRIC RIG INSPECTOR */}
        <aside
          className={`${
            mobilePanel === 'inspector' ? 'flex' : 'hidden'
          } lg:flex flex-col w-full lg:w-[325px] xl:w-[345px] shrink-0 bg-[#0F1A1A] border-l border-[#4FB1A5]/20 min-h-0`}
        >
          {/* Inspector Tab Switcher */}
          <div className="shrink-0 grid grid-cols-2 bg-[#0C1515] border-b border-[#4FB1A5]/20 p-1.5 gap-1.5 font-mono text-[11px]">
            <button
              onClick={() => setInspectorTab('CHAR_MAKER')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded font-semibold transition-colors ${
                inspectorTab === 'CHAR_MAKER'
                  ? 'bg-[#C4512D] text-[#F7F1E5]'
                  : 'bg-[#142121] text-[#F7F1E5]/70 hover:text-[#F7F1E5]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Character Maker
            </button>
            <button
              onClick={() => setInspectorTab('RIG_PARAM')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded font-semibold transition-colors ${
                inspectorTab === 'RIG_PARAM'
                  ? 'bg-[#4FB1A5] text-[#0E1818]'
                  : 'bg-[#142121] text-[#F7F1E5]/70 hover:text-[#F7F1E5]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Rig &amp; Export
            </button>
          </div>

          {inspectorTab === 'CHAR_MAKER' ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* Quick Café Cast Preset Bar (One-Click Head, Hair, Face & Hat Combos) */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#4FB1A5]/35 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8CE2D7]">
                    Quick Café Cast (Step 4 Presets)
                  </span>
                  <span className="text-[9px] font-mono text-[#F7F1E5]/55">1-Click Head/Hair/Hat</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {QUICK_CAFE_CAST_PRESETS.map((preset) => {
                    const isCurrent =
                      characterSkinState.slots.slot_hair_back.templateId ===
                        preset.slots.slot_hair_back?.templateId &&
                      characterSkinState.slots.slot_face_features.templateId ===
                        preset.slots.slot_face_features?.templateId &&
                      characterSkinState.slots.slot_hair_front.templateId ===
                        preset.slots.slot_hair_front?.templateId &&
                      characterSkinState.slots.slot_headwear.templateId ===
                        preset.slots.slot_headwear?.templateId;

                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setCharacterSkinState((prev) => ({
                            ...prev,
                            headScale: preset.headScale,
                            cheekPlushness: preset.cheekPlushness,
                            slots: {
                              ...prev.slots,
                              ...(preset.slots as Record<BoneSlotId, CharacterSkinSlotConfig>),
                            },
                          }));
                          pushToast(`Applied ${preset.label} head, hair & hat preset`);
                        }}
                        className={`px-2 py-1.5 rounded border text-left font-mono text-[10px] transition-colors ${
                          isCurrent
                            ? 'bg-[#C4512D]/25 border-[#C4512D] text-[#F7F1E5]'
                            : 'bg-[#0E1818] border-[#4FB1A5]/25 text-[#F7F1E5]/75 hover:text-[#F7F1E5] hover:bg-[#192B2B]'
                        }`}
                      >
                        <div className="font-bold truncate">{preset.label}</div>
                        <div className="text-[8.5px] text-[#4FB1A5] truncate">{preset.badge}</div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Cast Roster & 2.1H Standard Core Controls */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#C4512D]/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono font-bold text-[#F7F1E5] flex items-center gap-1.5">
                      <BoxSelect className="w-3.5 h-3.5 text-[#E87A3E]" />
                      Cast Roster · 2.1H Core
                    </div>
                    <div className="text-[9.5px] font-mono text-[#F7F1E5]/60">
                      Plush chibi bean torso &amp; zero-seam waist
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-mono font-bold bg-[#0E1818] border border-[#4FB1A5]/40 text-[#8CE2D7]">
                    2.1H BASE
                  </span>
                </div>

                {/* Cast Roster Selector: 2.1H Standard Ivory vs Greyscale Mannequin (2.1H Base) */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    onClick={() => {
                      setCastPreset('STANDARD_21H');
                      setCharacterSkinState((p) => ({
                        ...p,
                        slots: {
                          ...p.slots,
                          slot_head_base: { ...p.slots.slot_head_base, colorHex: '#F4E7D8' },
                          slot_torso_base: { ...p.slots.slot_torso_base, colorHex: '#F4E7D8' },
                        },
                      }));
                    }}
                    className={`px-2 py-1.5 rounded border text-left font-mono text-[10px] transition-colors ${
                      castPreset === 'STANDARD_21H'
                        ? 'bg-[#C4512D]/25 border-[#C4512D] text-[#F7F1E5]'
                        : 'bg-[#0E1818] border-[#4FB1A5]/25 text-[#F7F1E5]/70 hover:text-[#F7F1E5]'
                    }`}
                  >
                    <div className="font-bold truncate">2.1H Standard</div>
                    <div className="text-[8.5px] text-[#F7F1E5]/55 truncate">#F4E7D8 Ivory</div>
                  </button>
                  <button
                    onClick={() => {
                      setCastPreset('GREYSCALE_MANNEQUIN');
                      setCharacterSkinState((p) => ({
                        ...p,
                        slots: {
                          ...p.slots,
                          slot_head_base: { ...p.slots.slot_head_base, colorHex: '#D8DCE0' },
                          slot_torso_base: { ...p.slots.slot_torso_base, colorHex: '#D8DCE0' },
                        },
                      }));
                    }}
                    className={`px-2 py-1.5 rounded border text-left font-mono text-[10px] transition-colors ${
                      castPreset === 'GREYSCALE_MANNEQUIN'
                        ? 'bg-[#4FB1A5]/25 border-[#4FB1A5] text-[#F7F1E5]'
                        : 'bg-[#0E1818] border-[#4FB1A5]/25 text-[#F7F1E5]/70 hover:text-[#F7F1E5]'
                    }`}
                  >
                    <div className="font-bold truncate">Greyscale Mannequin</div>
                    <div className="text-[8.5px] text-[#F7F1E5]/55 truncate">2.1H Base Blank</div>
                  </button>
                </div>

                {/* Universal Puffy Biscuit Head Controls (Head Scale 0.85x - 1.15x + Cheek Plushness) */}
                <div className="pt-2 border-t border-[#4FB1A5]/15 space-y-2">
                  <div className="flex items-center justify-between text-[9.5px] font-mono">
                    <span className="text-[#4FB1A5] font-bold uppercase tracking-wider">
                      Universal Puffy Biscuit Head
                    </span>
                    <span className="text-[#F7F1E5]/55">head_pivot (0,0)</span>
                  </div>

                  <label className="block space-y-1 text-[10.5px]">
                    <div className="flex justify-between font-mono">
                      <span className="text-[#F7F1E5]/85">Head Scale</span>
                      <span className="text-[#7AD6CA]">
                        {characterSkinState.headScale.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.15}
                      step={0.01}
                      value={characterSkinState.headScale}
                      onChange={(e) =>
                        setCharacterSkinState((p) => ({
                          ...p,
                          headScale: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full h-1.5 accent-[#4FB1A5] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1 text-[10.5px]">
                    <div className="flex justify-between font-mono">
                      <span className="text-[#F7F1E5]/85">Cheek Plushness</span>
                      <span className="text-[#F4A690]">
                        {Math.round(characterSkinState.cheekPlushness * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={characterSkinState.cheekPlushness}
                      onChange={(e) =>
                        setCharacterSkinState((p) => ({
                          ...p,
                          cheekPlushness: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full h-1.5 accent-[#E87A3E] cursor-pointer"
                    />
                  </label>
                </div>

                {/* Live 2.1H Torso & Pelvis Sculpting Sliders */}
                <div className="pt-2 border-t border-[#4FB1A5]/15 space-y-2">
                  <div className="flex items-center justify-between text-[9.5px] font-mono">
                    <span className="text-[#E3B261] font-bold uppercase tracking-wider">
                      2.1H Torso &amp; Pelvis Sculptor
                    </span>
                    <span className="text-[#F7F1E5]/55">slot_torso_base</span>
                  </div>

                  {(
                    [
                      {
                        key: 'torsoTaper',
                        label: 'Torso Taper',
                        min: -0.25,
                        max: 0.35,
                        step: 0.01,
                        fmt: (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`,
                      },
                      {
                        key: 'heightRatio',
                        label: 'Height Ratio',
                        min: 0.85,
                        max: 1.18,
                        step: 0.01,
                        fmt: (v: number) => `${v.toFixed(2)}x`,
                      },
                      {
                        key: 'pelvisWidth',
                        label: 'Pelvis Width',
                        min: 0.82,
                        max: 1.26,
                        step: 0.01,
                        fmt: (v: number) => `${Math.round(v * 100)}%`,
                      },
                    ] as const
                  ).map(({ key, label, min, max, step, fmt }) => (
                    <label key={key} className="block space-y-1 text-[10.5px]">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#F7F1E5]/85">{label}</span>
                        <span className="text-[#F5D293]">{fmt(rigParams[key])}</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={rigParams[key]}
                        onChange={(e) =>
                          setRigParams((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                        }
                        className="w-full h-1.5 accent-[#E3B261] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#4FB1A5]/15 text-[10px] font-mono">
                  <label className="flex items-center justify-between bg-[#0E1818] px-2 py-1 rounded border border-[#4FB1A5]/20">
                    <span className="text-[#F7F1E5]/75">Ink Hex</span>
                    <input
                      type="color"
                      value={characterSkinState.inkHex}
                      onChange={(e) =>
                        setCharacterSkinState((p) => ({ ...p, inkHex: e.target.value }))
                      }
                      className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between bg-[#0E1818] px-2 py-1 rounded border border-[#4FB1A5]/20">
                    <span className="text-[#F7F1E5]/75">
                      Stroke {characterSkinState.inkWidth.toFixed(1)}
                    </span>
                    <input
                      type="range"
                      min={1.4}
                      max={3.4}
                      step={0.1}
                      value={characterSkinState.inkWidth}
                      onChange={(e) =>
                        setCharacterSkinState((p) => ({
                          ...p,
                          inkWidth: parseFloat(e.target.value),
                        }))
                      }
                      className="w-14 h-1 accent-[#4FB1A5]"
                    />
                  </label>
                </div>
              </section>

              {/* Selected Bone-Anchored Slot Inspector */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#4FB1A5]/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4FB1A5]">
                    Slot Token Editor
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#0C1515] border border-[#4FB1A5]/35 text-[9.5px] font-mono text-[#8CE2D7]">
                    {selectedSlotId}
                  </span>
                </div>

                {/* Interactive Template Selector (<select>) backed by SKIN_TEMPLATE_REGISTRY */}
                <label className="block space-y-1 text-[10.5px]">
                  <span className="text-[#F7F1E5]/75 font-mono">Template Registry (&lt;use&gt;)</span>
                  <select
                    value={activeSlotConfig.templateId}
                    disabled={selectedSlotId === 'slot_head_base' || selectedSlotId === 'slot_torso_base'}
                    onChange={(e) => {
                      const nextTplId = e.target.value;
                      const tpl = SKIN_TEMPLATE_REGISTRY[nextTplId];
                      updateSkinSlot(selectedSlotId, {
                        templateId: nextTplId,
                        ...(tpl?.defaultColorHex ? { colorHex: tpl.defaultColorHex } : {}),
                        ...(tpl?.defaultPatternId ? { patternId: tpl.defaultPatternId } : {}),
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded bg-[#0E1818] border border-[#4FB1A5]/35 text-[#F7F1E5] font-mono text-[10.5px] disabled:opacity-75"
                  >
                    {Object.values(SKIN_TEMPLATE_REGISTRY)
                      .filter(
                        (tpl) =>
                          tpl.id === activeSlotConfig.templateId ||
                          (selectedSlotId !== 'slot_head_base' &&
                            selectedSlotId !== 'slot_torso_base' &&
                            (tpl.compatibleSlots === 'ALL' ||
                              tpl.compatibleSlots.includes(selectedSlotId)))
                      )
                      .map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.label}
                        </option>
                      ))}
                  </select>
                </label>

                {/* Vector <pattern> Texture Selector */}
                <label className="block space-y-1 text-[10.5px]">
                  <span className="text-[#F7F1E5]/75 font-mono">SVG &lt;pattern&gt; Mask</span>
                  <select
                    value={activeSlotConfig.patternId}
                    onChange={(e) =>
                      updateSkinSlot(selectedSlotId, {
                        patternId: e.target.value as VectorPatternId,
                      })
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#0E1818] border border-[#4FB1A5]/35 text-[#F7F1E5] font-mono text-[10.5px]"
                  >
                    {VECTOR_PATTERNS.map((pat) => (
                      <option key={pat.id} value={pat.id}>
                        {pat.label} — {pat.desc}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Hex Fill Picker */}
                <div className="grid grid-cols-1 gap-2 text-[10px] font-mono">
                  <label className="flex items-center justify-between bg-[#0E1818] px-2 py-1.5 rounded border border-[#4FB1A5]/25">
                    <span className="text-[#F7F1E5]/80">Slot Fill Token {activeSlotConfig.colorHex}</span>
                    <input
                      type="color"
                      value={activeSlotConfig.colorHex}
                      onChange={(e) =>
                        updateSkinSlot(selectedSlotId, { colorHex: e.target.value })
                      }
                      className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Slot Scale Multiplier (Hidden for slot_head_base since Universal Head Scale controls all head layers in unison) */}
                {selectedSlotId !== 'slot_head_base' && (
                  <label className="block space-y-1 text-[10.5px]">
                    <div className="flex justify-between font-mono">
                      <span className="text-[#F7F1E5]/80">Slot Scale Multiplier</span>
                      <span className="text-[#7AD6CA]">{activeSlotConfig.scale.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.25}
                      step={0.01}
                      value={activeSlotConfig.scale}
                      onChange={(e) =>
                        updateSkinSlot(selectedSlotId, { scale: parseFloat(e.target.value) })
                      }
                      className="w-full h-1.5 accent-[#4FB1A5] cursor-pointer"
                    />
                  </label>
                )}
              </section>

              {/* Standardized Bone-Anchored Attachment Slots Tree (<g>) */}
              <section className="space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#E3B261]">
                  Bone-Anchored &lt;g&gt; Attachment Slots (21)
                </div>
                {BONE_ATTACHMENT_GROUPS.map((grp) => (
                  <div
                    key={grp.groupLabel}
                    className="rounded-lg bg-[#142222] border border-[#4FB1A5]/20 overflow-hidden"
                  >
                    <div className="px-2.5 py-1.5 bg-[#101C1C] flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold text-[#F7F1E5]">{grp.groupLabel}</span>
                      <span className="text-[#4FB1A5]/80">{grp.parentBone}</span>
                    </div>
                    <div className="divide-y divide-[#4FB1A5]/10">
                      {grp.slots.map((s) => {
                        const cfg = characterSkinState.slots[s.id];
                        const isSelected = selectedSlotId === s.id;
                        return (
                          <button
                            key={s.id}
                            onClick={() => setSelectedSlotId(s.id)}
                            className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left text-[10.5px] font-mono transition-colors ${
                              isSelected
                                ? 'bg-[#C4512D]/25 text-[#F7F1E5]'
                                : 'hover:bg-[#192B2B] text-[#F7F1E5]/80'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-sm border border-[#F7F1E5]/40 shrink-0"
                                style={{ backgroundColor: cfg.colorHex }}
                              />
                              <span className="truncate">{s.label}</span>
                            </div>
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded border shrink-0 ${
                                cfg.templateId !== 'none'
                                  ? 'bg-[#4FB1A5]/15 border-[#4FB1A5]/45 text-[#8CE2D7]'
                                  : 'bg-[#0C1515] border-[#4FB1A5]/20 text-[#F7F1E5]/45'
                              }`}
                            >
                              {cfg.templateId === 'none' ? 'empty <g>' : cfg.patternId}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>

              {/* Live characterSkinState JSON Store Preview */}
              <section className="p-2.5 rounded-lg bg-[#0C1515] border border-[#4FB1A5]/25 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[#4FB1A5] font-bold">characterSkinState (JSON)</span>
                  <button
                    onClick={handleCopyRigJson}
                    className="text-[#F29C7E] hover:underline flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    Copy JSON
                  </button>
                </div>
                <pre className="text-[9.5px] font-mono text-[#F7F1E5]/75 overflow-x-auto max-h-36 leading-relaxed">
                  {JSON.stringify(
                    {
                      headScale: characterSkinState.headScale,
                      cheekPlushness: characterSkinState.cheekPlushness,
                      inkHex: characterSkinState.inkHex,
                      inkWidth: characterSkinState.inkWidth,
                      selectedSlot: {
                        id: selectedSlotId,
                        ...activeSlotConfig,
                      },
                    },
                    null,
                    2
                  )}
                </pre>
              </section>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* Section 1: Bone Pivots */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#4FB1A5]/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4FB1A5]">
                    Bone Pivots &amp; Extremities (2.1H)
                  </div>
                  <button
                    onClick={() => {
                      setRigParams({
                        headHeight: 1.0,
                        shoulderWidth: 1.0,
                        armLength: 1.0,
                        legLength: 1.0,
                        torsoTaper: 0.0,
                        heightRatio: 1.0,
                        pelvisWidth: 1.0,
                        armRestSplay: 0,
                        elbowBendBias: 0,
                        footToeOut: 11.5,
                        floorContactY: 0,
                      });
                      setPostureParams({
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
                      });
                      setLayerOffsets({
                        hairBounce: 1.0,
                        apronOffset: 0,
                        propSocketX: 0,
                        propSocketY: 0,
                        propAutoLevel: true,
                      });
                      setManualBoneAngles({});
                      pushToast('Reset parametric rig & posture values');
                    }}
                    className="text-[9.5px] font-mono text-[#F7F1E5]/65 hover:text-[#F7F1E5]"
                  >
                    Reset All
                  </button>
                </div>

                {(
                  [
                    {
                      key: 'headHeight',
                      label: 'Head Height',
                      min: 0.85,
                      max: 1.2,
                      step: 0.01,
                      fmt: (v: number) => `${(2.1 * v).toFixed(2)}H`,
                    },
                    {
                      key: 'shoulderWidth',
                      label: 'Shoulder Width',
                      min: 0.8,
                      max: 1.25,
                      step: 0.01,
                      fmt: (v: number) => `${Math.round(v * 100)}%`,
                    },
                    {
                      key: 'torsoTaper',
                      label: 'Torso Taper',
                      min: -0.25,
                      max: 0.35,
                      step: 0.01,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`,
                    },
                    {
                      key: 'heightRatio',
                      label: 'Height Ratio',
                      min: 0.85,
                      max: 1.18,
                      step: 0.01,
                      fmt: (v: number) => `${v.toFixed(2)}x`,
                    },
                    {
                      key: 'pelvisWidth',
                      label: 'Pelvis Width',
                      min: 0.82,
                      max: 1.26,
                      step: 0.01,
                      fmt: (v: number) => `${Math.round(v * 100)}%`,
                    },
                    {
                      key: 'armLength',
                      label: 'Arm Length',
                      min: 0.75,
                      max: 1.3,
                      step: 0.01,
                      fmt: (v: number) => `${Math.round(v * 100)}%`,
                    },
                    {
                      key: 'armRestSplay',
                      label: 'Arm Rest Splay',
                      min: -14,
                      max: 26,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                    },
                    {
                      key: 'elbowBendBias',
                      label: 'Elbow Bend Bias',
                      min: -28,
                      max: 12,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                    },
                    {
                      key: 'legLength',
                      label: 'Leg Length (Floor Lock)',
                      min: 0.75,
                      max: 1.3,
                      step: 0.01,
                      fmt: (v: number) => `${Math.round(v * 100)}%`,
                    },
                    {
                      key: 'footToeOut',
                      label: 'Foot Toe-Out (30° Iso)',
                      min: 0,
                      max: 26,
                      step: 0.5,
                      fmt: (v: number) => `${v.toFixed(1)}°`,
                    },
                    {
                      key: 'floorContactY',
                      label: 'Floor Contact Y (0.00m)',
                      min: -12,
                      max: 12,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`,
                    },
                  ] as const
                ).map(({ key, label, min, max, step, fmt }) => (
                  <label key={key} className="block space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#F7F1E5]/85">{label}</span>
                      <span className="font-mono text-[#7AD6CA]">{fmt(rigParams[key])}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={rigParams[key]}
                      onChange={(e) =>
                        setRigParams((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                      }
                      className="w-full h-1.5 accent-[#4FB1A5] cursor-pointer"
                    />
                  </label>
                ))}
              </section>

              {/* Section 1B: 2.5D Directional Orientation (Pitch / Yaw / Roll) */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#C4512D]/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#F29C7E] flex items-center gap-1.5">
                    <Compass className="w-3 h-3 text-[#E87A3E]" />
                    2.5D Directional Orientation
                  </div>
                  <button
                    onClick={() =>
                      setPostureParams((p) => ({
                        ...p,
                        headYaw: 0,
                        headPitch: 0,
                        headRoll: 0,
                        bodyYaw: 0,
                        bodyPitch: 0,
                        bodyRoll: 0,
                        footYaw: 0,
                      }))
                    }
                    className="text-[9px] font-mono text-[#4FB1A5] hover:underline"
                  >
                    Zero 2.5D
                  </button>
                </div>

                {/* Head (Yaw / Pitch / Roll) */}
                <div className="pt-1 border-t border-[#4FB1A5]/15 space-y-1.5">
                  <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#4FB1A5]">
                    Head (head_pivot)
                  </div>
                  {(
                    [
                      { key: 'headYaw', label: 'Head Yaw', min: -45, max: 45, step: 0.5 },
                      { key: 'headPitch', label: 'Head Pitch', min: -30, max: 30, step: 0.5 },
                      { key: 'headRoll', label: 'Head Roll', min: -30, max: 30, step: 0.5 },
                    ] as const
                  ).map(({ key, label, min, max, step }) => (
                    <label key={key} className="block space-y-1 text-[10.5px]">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#F7F1E5]/85">{label}</span>
                        <span className="text-[#7AD6CA]">
                          {postureParams[key] > 0 ? '+' : ''}
                          {postureParams[key].toFixed(1)}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={postureParams[key]}
                        onChange={(e) =>
                          setPostureParams((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                        }
                        className="w-full h-1.5 accent-[#4FB1A5] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                {/* Body / Torso (Yaw / Pitch / Roll) */}
                <div className="pt-1.5 border-t border-[#4FB1A5]/15 space-y-1.5">
                  <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#E3B261]">
                    Body / Torso (Cylindrical Yaw &amp; Z-Swap)
                  </div>
                  {(
                    [
                      { key: 'bodyYaw', label: 'Body Yaw', min: -45, max: 45, step: 0.5 },
                      { key: 'bodyPitch', label: 'Body Pitch', min: -30, max: 30, step: 0.5 },
                      { key: 'bodyRoll', label: 'Body Roll', min: -30, max: 30, step: 0.5 },
                    ] as const
                  ).map(({ key, label, min, max, step }) => (
                    <label key={key} className="block space-y-1 text-[10.5px]">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#F7F1E5]/85">{label}</span>
                        <span className="text-[#F5D293]">
                          {postureParams[key] > 0 ? '+' : ''}
                          {postureParams[key].toFixed(1)}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={postureParams[key]}
                        onChange={(e) =>
                          setPostureParams((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                        }
                        className="w-full h-1.5 accent-[#E3B261] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                {/* Feet & Fine Posture */}
                <div className="pt-1.5 border-t border-[#4FB1A5]/15 space-y-1.5">
                  <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#F29C7E]">
                    Feet (30° Iso Floor Plane) &amp; Spine
                  </div>
                  {(
                    [
                      {
                        key: 'footYaw',
                        label: 'Foot Yaw (30° Iso Stance)',
                        min: -45,
                        max: 45,
                        step: 0.5,
                        fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                      },
                      {
                        key: 'wholeBodyTilt',
                        label: 'Whole Body Tilt',
                        min: -20,
                        max: 20,
                        step: 0.5,
                        fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                      },
                      {
                        key: 'chestLean',
                        label: 'Chest Lean (Mid-Spine)',
                        min: -25,
                        max: 25,
                        step: 0.5,
                        fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                      },
                      {
                        key: 'headTilt',
                        label: 'Head Tilt (Dual Pivot)',
                        min: -25,
                        max: 25,
                        step: 0.5,
                        fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
                      },
                      {
                        key: 'faceParallax',
                        label: '2.5D Face Parallax',
                        min: 0,
                        max: 2.0,
                        step: 0.05,
                        fmt: (v: number) => `${v.toFixed(2)}x`,
                      },
                    ] as const
                  ).map(({ key, label, min, max, step, fmt }) => (
                    <label key={key} className="block space-y-1 text-[10.5px]">
                      <div className="flex justify-between font-mono">
                        <span className="text-[#F7F1E5]/85">{label}</span>
                        <span className="font-mono text-[#F4A690]">{fmt(postureParams[key])}</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={postureParams[key]}
                        onChange={(e) =>
                          setPostureParams((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                        }
                        className="w-full h-1.5 accent-[#E87A3E] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* Section 2: Layer Offsets & Prop Socket */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#4FB1A5]/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#E3B261]">
                    Layer Offsets &amp; Prop Socket
                  </div>
                  <button
                    onClick={() =>
                      setLayerOffsets((p) => ({ ...p, propAutoLevel: !p.propAutoLevel }))
                    }
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                      layerOffsets.propAutoLevel
                        ? 'bg-[#4FB1A5]/20 border-[#4FB1A5]/60 text-[#8CE2D7]'
                        : 'bg-[#0E1818] border-[#4FB1A5]/25 text-[#F7F1E5]/60'
                    }`}
                  >
                    {layerOffsets.propAutoLevel ? 'AUTO-LEVEL ON' : 'FOLLOW WRIST'}
                  </button>
                </div>

                {(
                  [
                    {
                      key: 'hairBounce',
                      label: 'Hair Spring Bounce',
                      min: 0,
                      max: 2.5,
                      step: 0.05,
                      fmt: (v: number) => `${v.toFixed(2)}x`,
                    },
                    {
                      key: 'apronOffset',
                      label: 'Apron Anchor Offset Y',
                      min: -10,
                      max: 12,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`,
                    },
                    {
                      key: 'propSocketX',
                      label: 'Prop Socket Offset X',
                      min: -16,
                      max: 16,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`,
                    },
                    {
                      key: 'propSocketY',
                      label: 'Prop Socket Offset Y',
                      min: -16,
                      max: 16,
                      step: 0.5,
                      fmt: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}px`,
                    },
                  ] as const
                ).map(({ key, label, min, max, step, fmt }) => (
                  <label key={key} className="block space-y-1 text-[10.5px]">
                    <div className="flex justify-between font-mono">
                      <span className="text-[#F7F1E5]/85">{label}</span>
                      <span className="text-[#F5D293]">{fmt(layerOffsets[key])}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={layerOffsets[key]}
                      onChange={(e) =>
                        setLayerOffsets((p) => ({ ...p, [key]: parseFloat(e.target.value) }))
                      }
                      className="w-full h-1.5 accent-[#E3B261] cursor-pointer"
                    />
                  </label>
                ))}
              </section>

              {/* Section 3: Export Actions */}
              <section className="p-2.5 rounded-lg bg-[#142222] border border-[#4FB1A5]/25 space-y-2">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4FB1A5]">
                  Modular Export Pipeline
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <button
                    onClick={handleCopyRigJson}
                    className="flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#0E1818] hover:bg-[#192B2B] border border-[#4FB1A5]/35 text-[#F7F1E5]"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#4FB1A5]" />
                    Copy Rig JSON
                  </button>
                  <button
                    onClick={handleExportLayerMap}
                    className="flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#0E1818] hover:bg-[#192B2B] border border-[#4FB1A5]/35 text-[#F7F1E5]"
                  >
                    <FileJson className="w-3.5 h-3.5 text-[#E3B261]" />
                    Export Layer Map
                  </button>
                  <button
                    onClick={handleDownloadSvgSheet}
                    className="flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#C4512D]/25 hover:bg-[#C4512D]/35 border border-[#C4512D] text-[#F7F1E5]"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#F4A690]" />
                    Download SVG
                  </button>
                  <button
                    onClick={handleExportTsBundle}
                    className="flex items-center justify-center gap-1.5 px-2 py-2 rounded bg-[#4FB1A5]/20 hover:bg-[#4FB1A5]/30 border border-[#4FB1A5] text-[#8CE2D7]"
                  >
                    <Code2 className="w-3.5 h-3.5 text-[#8CE2D7]" />
                    Export TS Bundle
                  </button>
                </div>
              </section>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}