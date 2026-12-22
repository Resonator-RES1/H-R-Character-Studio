/**
 * Hearth & Roast — Swatch Category Metadata
 *
 * Display ordering, readable labels, icon keys, and color badges for the 6
 * unified architectural & prop material categories.
 */

import type { SwatchCategory } from './types';

export type SwatchCategoryIconId =
  | 'plaster'
  | 'timber'
  | 'masonry'
  | 'metals'
  | 'ceramic_glass'
  | 'textiles_foliage';

export interface SwatchCategoryMeta {
  id: SwatchCategory;
  label: string;
  shortLabel: string;
  icon: SwatchCategoryIconId;
  badgeColor: string;
  badgeText: string;
  description: string;
}

export const SWATCH_CATEGORIES: readonly SwatchCategoryMeta[] = [
  {
    id: 'plaster',
    label: 'Plaster',
    shortLabel: 'Plaster',
    icon: 'plaster',
    badgeColor: '#F2E7D3',
    badgeText: '#2A2117',
    description: 'Velvety matte plasters, stucco washes, limewash, and wall caps.',
  },
  {
    id: 'timber',
    label: 'Timber',
    shortLabel: 'Timber',
    icon: 'timber',
    badgeColor: '#B57B45',
    badgeText: '#FFF6EB',
    description: 'Planked floorboards, structural beams, driftwood, and cabinet woods.',
  },
  {
    id: 'masonry',
    label: 'Masonry',
    shortLabel: 'Masonry',
    icon: 'masonry',
    badgeColor: '#C45938',
    badgeText: '#FFF4ED',
    description: 'Stamped terracotta brick, splitstone, flagstones, slate, and mortar.',
  },
  {
    id: 'metals',
    label: 'Metals',
    shortLabel: 'Metals',
    icon: 'metals',
    badgeColor: '#C89B4E',
    badgeText: '#1F160C',
    description: 'Burnished brass, aged & verdigris copper, wrought iron, and bronze.',
  },
  {
    id: 'ceramic_glass',
    label: 'Ceramic & Glass',
    shortLabel: 'Ceramic',
    icon: 'ceramic_glass',
    badgeColor: '#7EAAB0',
    badgeText: '#0E1C1E',
    description: 'Glazed & crackle ceramics, leaded conservatory glass, and vessels.',
  },
  {
    id: 'textiles_foliage',
    label: 'Textiles & Foliage',
    shortLabel: 'Textiles',
    icon: 'textiles_foliage',
    badgeColor: '#5B7C5E',
    badgeText: '#F2FAF2',
    description: 'Woven tapestries, burlap sacks, felts, chalkboards, and botanical cards.',
  },
] as const;

export const SWATCH_CATEGORY_MAP: Record<SwatchCategory, SwatchCategoryMeta> =
  SWATCH_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<SwatchCategory, SwatchCategoryMeta>
  );
