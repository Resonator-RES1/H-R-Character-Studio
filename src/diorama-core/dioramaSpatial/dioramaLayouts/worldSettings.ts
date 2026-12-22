export type WorldSettingId = 'township' | 'meadow' | 'estate' | 'city';

export interface WorldSettingPalette {
  grassBase: string;
  grassMid: string;
  grassShadow: string;
  pathFill: string;
  pathEdge: string;
  fenceWood: string;
  fenceDark: string;
  wallTrim: string;
  accent: string;
  clearingGround: string;
  clearingRim: string;
  signBoard: string;
  signAccent: string;
  foliageA: string;
  foliageB: string;
  foliageInk: string;
  outerTint: string;
}

export interface WorldSettingModifiers {
  /** Subtle café traffic multiplier layered on top of weekday rhythm */
  trafficMultiplier: number;
  /** Subtle cold-brew demand bias shift */
  coldBrewBiasShift: number;
  /** Subtle lounge_seat linger multiplier */
  sitDwellMultiplier: number;
  /** Subtle morning/midday coffee throughput speed multiplier */
  throughputMultiplier: number;
}

export interface WorldSettingDef {
  id: WorldSettingId;
  name: string;
  shortLabel: string;
  tagline: string;
  description: string;
  baseParcelCost: number;
  palette: WorldSettingPalette;
  modifiers: WorldSettingModifiers;
}

export const DEFAULT_WORLD_SETTING_ID: WorldSettingId = 'township';

export const WORLD_SETTING_IDS: readonly WorldSettingId[] = [
  'township',
  'meadow',
  'estate',
  'city',
];

export const WORLD_SETTINGS: Record<WorldSettingId, WorldSettingDef> = {
  township: {
    id: 'township',
    name: 'Township Green',
    shortLabel: 'Township',
    tagline: 'Pasture fences, leafy lanes & cottage neighbors',
    description: 'Balanced neighborhood foot traffic with affordable adjacent parcels.',
    baseParcelCost: 600,
    palette: {
      grassBase: '#CFD8B6',
      grassMid: '#C0CAA4',
      grassShadow: '#A7B38C',
      pathFill: '#D9CDBA',
      pathEdge: '#B9AA95',
      fenceWood: '#9B7554',
      fenceDark: '#694932',
      wallTrim: '#CFC5B2',
      accent: '#C4512D',
      clearingGround: '#D6C8A9',
      clearingRim: '#A58E6D',
      signBoard: '#FBF1DE',
      signAccent: '#B9472B',
      foliageA: '#94AE79',
      foliageB: '#7D9963',
      foliageInk: '#4A5B39',
      outerTint: 'rgba(182, 194, 152, 0.22)',
    },
    modifiers: {
      trafficMultiplier: 1.0,
      coldBrewBiasShift: 0.0,
      sitDwellMultiplier: 1.0,
      throughputMultiplier: 1.0,
    },
  },
  meadow: {
    id: 'meadow',
    name: 'Sunlit Meadow',
    shortLabel: 'Meadow',
    tagline: 'Wildflower fields, split-rail fencing & apple orchard',
    description: 'Relaxed afternoon crowds who linger longer in lounge seats.',
    baseParcelCost: 600,
    palette: {
      grassBase: '#D4DFB4',
      grassMid: '#C3D19B',
      grassShadow: '#A8B880',
      pathFill: '#DFD2B8',
      pathEdge: '#BFA98B',
      fenceWood: '#A27D57',
      fenceDark: '#6C4F35',
      wallTrim: '#D8CEB8',
      accent: '#D98B48',
      clearingGround: '#DCCAA4',
      clearingRim: '#AA8E62',
      signBoard: '#FCF4E2',
      signAccent: '#3C7A57',
      foliageA: '#8FAF68',
      foliageB: '#769854',
      foliageInk: '#425832',
      outerTint: 'rgba(196, 208, 148, 0.22)',
    },
    modifiers: {
      trafficMultiplier: 0.96,
      coldBrewBiasShift: 0.04,
      sitDwellMultiplier: 1.12,
      throughputMultiplier: 0.98,
    },
  },
  estate: {
    id: 'estate',
    name: 'Old Estate Ruins',
    shortLabel: 'Estate',
    tagline: 'Overgrown briars, stone footings & collapsed arch',
    description: 'Atmospheric heritage grounds ripe for stone-arch restoration.',
    baseParcelCost: 650,
    palette: {
      grassBase: '#C4CBB0',
      grassMid: '#B1BA99',
      grassShadow: '#939E7C',
      pathFill: '#CFC7B6',
      pathEdge: '#9F9785',
      fenceWood: '#8D8272',
      fenceDark: '#595044',
      wallTrim: '#BFB8A6',
      accent: '#7D6A54',
      clearingGround: '#CEC2AA',
      clearingRim: '#94866F',
      signBoard: '#F5EAD6',
      signAccent: '#7C4B32',
      foliageA: '#7F966D',
      foliageB: '#667E56',
      foliageInk: '#394630',
      outerTint: 'rgba(154, 165, 134, 0.26)',
    },
    modifiers: {
      trafficMultiplier: 0.98,
      coldBrewBiasShift: -0.02,
      sitDwellMultiplier: 1.06,
      throughputMultiplier: 1.0,
    },
  },
  city: {
    id: 'city',
    name: 'City Corner Lot',
    shortLabel: 'City',
    tagline: 'Brick facades, alleys, wooden hoarding & gravel pads',
    description: 'Brisker weekday coffee demand and higher urban land values.',
    baseParcelCost: 900,
    palette: {
      grassBase: '#CFC9BE',
      grassMid: '#BEB8AC',
      grassShadow: '#A29B8E',
      pathFill: '#D4CEC2',
      pathEdge: '#ABA395',
      fenceWood: '#B59369',
      fenceDark: '#7C5E3E',
      wallTrim: '#A98A7A',
      accent: '#B64935',
      clearingGround: '#CFC8BB',
      clearingRim: '#989083',
      signBoard: '#FBF4E6',
      signAccent: '#A63A2A',
      foliageA: '#8D9E7A',
      foliageB: '#758763',
      foliageInk: '#424D37',
      outerTint: 'rgba(164, 156, 146, 0.24)',
    },
    modifiers: {
      trafficMultiplier: 1.08,
      coldBrewBiasShift: 0.03,
      sitDwellMultiplier: 0.9,
      throughputMultiplier: 1.08,
    },
  },
};

export function isValidWorldSettingId(value: unknown): value is WorldSettingId {
  return (
    value === 'township' ||
    value === 'meadow' ||
    value === 'estate' ||
    value === 'city'
  );
}

export function getWorldSetting(id?: WorldSettingId | null): WorldSettingDef {
  if (id && isValidWorldSettingId(id)) {
    return WORLD_SETTINGS[id];
  }
  return WORLD_SETTINGS[DEFAULT_WORLD_SETTING_ID];
}
