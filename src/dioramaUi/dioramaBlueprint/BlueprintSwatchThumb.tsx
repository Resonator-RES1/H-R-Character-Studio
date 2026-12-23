import React, { useEffect, useRef } from 'react';
import { dioramaMaterials, dioramaSwatches } from '../../diorama-core';
import type {
  MaterialSlotId,
  PropMaterialId,
  TexturePackConfig,
} from '../../diorama-core/dioramaMaterials';
import type {
  StylePackId,
  SwatchDefinition,
  SwatchOverridesRecord,
} from '../../diorama-core/swatches';
import type { BlueprintDomain } from './materialSlot';

const SPECIAL_ROOM_SWATCH_COLORS: Record<string, { fill: string; accent: string }> = {
  sconce_brass: { fill: '#C2924C', accent: '#E8C580' },
  window_glass: { fill: '#8DBBB8', accent: '#D4F0EE' },
};

const swatchBitmapCache = new Map<string, HTMLCanvasElement>();

function getOrPaintLegacySwatchCanvas(
  domain: BlueprintDomain,
  swatchId: string,
  textureConfig?: TexturePackConfig
): HTMLCanvasElement | null {
  const key = `${domain}|${swatchId}|m:${textureConfig?.shaderMode ?? 'ligne_claire'}|g:${Math.round((textureConfig?.grainIntensity ?? 1) * 20)}|s:${Math.round((textureConfig?.seamOpacityScale ?? 1) * 20)}`;
  const cached = swatchBitmapCache.get(key);
  if (cached) return cached;

  let painted: HTMLCanvasElement | null = null;
  if (domain === 'room') {
    if (swatchId in SPECIAL_ROOM_SWATCH_COLORS) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (ctx) {
        const spec = SPECIAL_ROOM_SWATCH_COLORS[swatchId];
        const grad = ctx.createLinearGradient(0, 0, 64, 64);
        grad.addColorStop(0, spec.accent);
        grad.addColorStop(0.55, spec.fill);
        grad.addColorStop(1, '#4C3B28');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
      }
      painted = c;
    } else {
      painted = dioramaMaterials.paintMaterialSlotCanvas(swatchId as MaterialSlotId, {
        ...textureConfig,
        tileSize: 96,
      });
    }
  } else {
    painted = dioramaMaterials.paintPropMaterialCanvas(swatchId as PropMaterialId, {
      ...textureConfig,
      tileSize: 96,
    });
    if (!painted) {
      const spec = dioramaMaterials.PROP_MATERIAL_SPECS[swatchId as PropMaterialId];
      if (spec) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        if (ctx) {
          const hex = `#${spec.color.toString(16).padStart(6, '0')}`;
          ctx.fillStyle = hex;
          ctx.fillRect(0, 0, 64, 64);
          const grad = ctx.createLinearGradient(0, 0, 64, 64);
          grad.addColorStop(0, 'rgba(255,255,255,0.18)');
          grad.addColorStop(1, 'rgba(0,0,0,0.2)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 64, 64);
        }
        painted = c;
      }
    }
  }

  if (painted) {
    if (swatchBitmapCache.size > 128) {
      const firstKey = swatchBitmapCache.keys().next().value;
      if (firstKey) swatchBitmapCache.delete(firstKey);
    }
    swatchBitmapCache.set(key, painted);
  }
  return painted;
}

export interface BlueprintSwatchThumbProps {
  domain?: BlueprintDomain;
  swatchId: string;
  /** Optional direct SwatchDefinition (renders live procedural texture from swatchRegistry) */
  swatchDefinition?: SwatchDefinition;
  activePackId?: StylePackId;
  swatchOverrides?: SwatchOverridesRecord;
  size?: number;
  textureConfig?: TexturePackConfig;
  className?: string;
}

/**
 * Live cached Canvas2D material swatch thumbnail shared by Blueprint callout pills,
 * Materials sidebar inspectors, and the dedicated Swatches Studio catalog.
 */
export const BlueprintSwatchThumb: React.FC<BlueprintSwatchThumbProps> = ({
  domain = 'room',
  swatchId,
  swatchDefinition,
  activePackId,
  swatchOverrides,
  size = 24,
  textureConfig,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  // Resolve registry swatch if passed directly OR if swatchId is a canonical registry ID
  const resolvedRegistrySwatch =
    swatchDefinition ??
    (swatchId.includes('.')
      ? dioramaSwatches.getSwatch(swatchId, activePackId, swatchOverrides)
      : undefined);

  const paramSig = resolvedRegistrySwatch
    ? [
        resolvedRegistrySwatch.id,
        resolvedRegistrySwatch.baseColor,
        resolvedRegistrySwatch.roughness.toFixed(2),
        resolvedRegistrySwatch.metalness.toFixed(2),
        resolvedRegistrySwatch.proceduralParams.brushGrain.toFixed(2),
        resolvedRegistrySwatch.proceduralParams.seamContrast.toFixed(2),
        resolvedRegistrySwatch.proceduralParams.stippleDensity.toFixed(2),
        resolvedRegistrySwatch.proceduralParams.inkWeight.toFixed(2),
        (resolvedRegistrySwatch.proceduralParams.patina ?? 0).toFixed(2),
        (resolvedRegistrySwatch.proceduralParams.flatness ?? 0).toFixed(2),
        (resolvedRegistrySwatch.proceduralParams.paperTexture ?? 0).toFixed(2),
        resolvedRegistrySwatch.proceduralParams.illustrationStyle ?? 'std',
      ].join('|')
    : '';

  const isLigneClaire = textureConfig?.shaderMode === 'ligne_claire';

  useEffect(() => {
    const dest = ref.current;
    if (!dest) return;
    const ctx = dest.getContext('2d');
    if (!ctx) return;

    const src = resolvedRegistrySwatch
      ? dioramaSwatches.paintSwatchDefinitionCanvas(
          resolvedRegistrySwatch,
          Math.max(96, Math.min(256, size * 2)),
          { ligneClaire: isLigneClaire }
        )
      : getOrPaintLegacySwatchCanvas(domain, swatchId, textureConfig);

    ctx.clearRect(0, 0, dest.width, dest.height);
    if (src) {
      ctx.drawImage(src, 0, 0, dest.width, dest.height);
    } else {
      ctx.fillStyle = resolvedRegistrySwatch?.baseColor ?? '#3B5452';
      ctx.fillRect(0, 0, dest.width, dest.height);
    }
  }, [
    domain,
    swatchId,
    paramSig,
    size,
    isLigneClaire,
    textureConfig?.grainIntensity,
    textureConfig?.seamOpacityScale,
  ]);

  return (
    <canvas
      ref={ref}
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      className={`rounded-[5px] border border-[#314E4C] shrink-0 block ${className}`}
    />
  );
};
