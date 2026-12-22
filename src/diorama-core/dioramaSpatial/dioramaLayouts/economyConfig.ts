import { ConnectorStyle, LotArchetypeId, PlacedLot } from '../types';
import { clampConnectorSpan, LOT_CATALOG } from './lotCatalog';

export const MOVE_COST_RATIO = 0.3;
export const DELETE_REFUND_RATIO = 0.45;
export const DELETE_FIXED_DEDUCTION = 500;
export const RENOVATION_LEAD_DAYS = 2;
export const DAILY_INCOME_BASE = 185;

/** Linear connector pricing: 2x3 = 120c, +32c per additional tile, +60c for glazed conservatory finish */
export const CONNECTOR_BASE_COST = 120;
export const CONNECTOR_COST_PER_EXTRA_TILE = 32;
export const CONNECTOR_GLASS_SURCHARGE = 60;

export const STARTER_COINS = 1800;
export const STARTING_COINS = STARTER_COINS;
/** Starting budget when building Day 1 café from scratch in Renovation + Props Mode */
export const STARTER_SETUP_COINS = 4200;

export function getRelocationCost(
  archetypeId: LotArchetypeId,
  spanLength?: number,
  connectorStyle?: ConnectorStyle
): number {
  return Math.round(getLotTotalCost(archetypeId, spanLength, connectorStyle) * MOVE_COST_RATIO);
}

export interface DemolitionImpact {
  /** Original full lot value used to calculate settlement */
  lotTotalCost: number;
  /** Signed coin return: > 0 is a refund, < 0 is a demolition fee owed by the player */
  netReturn: number;
  /** Unsigned magnitude in coins */
  amount: number;
  kind: 'refund' | 'fee' | 'break_even';
  /** Clear user-facing label, never displays a confusing "negative refund" */
  label: string;
  /** Compact inline badge label */
  shortLabel: string;
}

export function getConnectorTotalCost(
  spanLength?: number,
  connectorStyle: ConnectorStyle = 'timber'
): number {
  const span = clampConnectorSpan(spanLength);
  const base = CONNECTOR_BASE_COST + (span - 3) * CONNECTOR_COST_PER_EXTRA_TILE;
  const glassBonus = connectorStyle === 'glass' ? CONNECTOR_GLASS_SURCHARGE : 0;
  return base + glassBonus;
}

export function getLotTotalCost(
  archetypeId: LotArchetypeId,
  spanLength?: number,
  connectorStyle?: ConnectorStyle
): number {
  if (archetypeId === 'connector') {
    return getConnectorTotalCost(spanLength, connectorStyle ?? 'timber');
  }
  return LOT_CATALOG[archetypeId].buildCost;
}

export function getPlacedLotTotalCost(lot: Pick<PlacedLot, 'archetypeId' | 'spanLength' | 'connectorStyle'>): number {
  return getLotTotalCost(lot.archetypeId, lot.spanLength, lot.connectorStyle);
}

/**
 * Moving an already-built lot costs 30% of its total build value.
 * Uncommitted draft lots moved during the same planning pass cost 0c.
 */
export function getMoveCost(
  lot: Pick<PlacedLot, 'archetypeId' | 'spanLength' | 'connectorStyle'>,
  isUncommittedDraft = false
): number {
  if (isUncommittedDraft) return 0;
  return Math.round(getPlacedLotTotalCost(lot) * MOVE_COST_RATIO);
}

/**
 * Harsher of 45% refund or fixed 500-coin demolition deduction:
 *   netReturn = Math.min(Math.round(cost * 0.45), cost - 500)
 *
 * - For lots costing < 500c (e.g. short connectors or Pantry 480c), cost - 500 < 0,
 *   producing a net Demolition Fee (-Xc).
 * - For lots costing 501c..909c, cost - 500 yields a positive Refund (+Xc) lower than 45%.
 * - For lots costing >= 910c, the 45% refund cap is harsher and applies.
 */
export function computeDemolitionImpact(
  lot: Pick<PlacedLot, 'archetypeId' | 'spanLength' | 'connectorStyle'>
): DemolitionImpact {
  const lotTotalCost = getPlacedLotTotalCost(lot);
  const ratioRefund = Math.round(lotTotalCost * DELETE_REFUND_RATIO);
  const fixedDeductionNet = lotTotalCost - DELETE_FIXED_DEDUCTION;
  const netReturn = Math.min(ratioRefund, fixedDeductionNet);
  const amount = Math.abs(netReturn);

  if (netReturn < 0) {
    return {
      lotTotalCost,
      netReturn,
      amount,
      kind: 'fee',
      label: `Demolition Fee (-${amount}c)`,
      shortLabel: `Fee -${amount}c`,
    };
  }

  if (netReturn > 0) {
    return {
      lotTotalCost,
      netReturn,
      amount,
      kind: 'refund',
      label: `Refund (+${amount}c)`,
      shortLabel: `Refund +${amount}c`,
    };
  }

  return {
    lotTotalCost,
    netReturn: 0,
    amount: 0,
    kind: 'break_even',
    label: 'Net 0c',
    shortLabel: '0c',
  };
}
