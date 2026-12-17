import React, { useEffect, useRef, useState } from 'react';
import {
  BONE_BY_ID,
  BONE_HIERARCHY,
  DEFAULT_PALETTE,
  DIRECTION_META,
  DIRECTIONS,
  INTERACTIVE_NODES,
  LAYER_BY_ID,
  SKIN_TEMPLATE_REGISTRY,
} from './constants';
import {
  applySpringImpulse,
  blendPoses,
  boneMatrix,
  buildLocalizedHeadPaths,
  clamp,
  computeHeadwearIsoTransform,
  createSpringStates,
  doesHairCoverRearEar,
  evaluateAnimationPreset,
  getEffectiveEulerGroups,
  getHairFrontSideLocksHref,
  getInteractiveNodeWorldPos,
  getRearPropClearance,
  getZOrder,
  normalizeAngleRad,
  projectIso25D,
  solveDynamicDepthOrder,
  solveSkeletonFK,
  solveTwoBoneIkChain,
} from './kinematics';
import {
  blendEulerGroups,
  blendManualAndProceduralEuler,
  ZERO_EULER_GROUPS,
} from './evaluatePose';
import { StudioSvgDefs } from './SvgDefs';
import type {
  ActiveViewFilter,
  AnimPresetId,
  BoneId,
  BoneSlotId,
  CastPresetId,
  CharacterSkinSlotConfig,
  CharacterSkinState,
  Direction4,
  DragFeedbackInfo,
  DraggableNodeSpec,
  RigEulerGroups,
  LayerOffsetsConfig,
  LocalBonePose,
  ParametricRigConfig,
  PostureRigConfig,
  RenderSlotId,
  SolvedDepthResult,
  StudioMode,
  WorldBoneTransform,
} from './types';

interface RenderedViewSlot {
  dir: Direction4;
  cx: number;
  floorY: number;
  scale: number;
  mirror: 1 | -1;
  world: Record<BoneId, WorldBoneTransform>;
}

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
      {slotConfig.patternId !== 'flat_matte' && (
        <use href={href} fill={`url(#pat_${slotConfig.patternId})`} />
      )}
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

function PureSvgBaselineArm({
  dir,
  side,
  isFront,
  isForeground,
  world,
  skinSlots,
  layerOpacity,
  isLayerShown,
  ink,
  sw,
  jointFill,
  limbLightFill,
  limbShadeFill,
  limbThickness,
  propAutoLevel,
  suppressProps = false,
  onSelectSlot,
}: {
  dir: Direction4;
  side: 'FAR' | 'NEAR';
  isFront: boolean;
  isForeground: boolean;
  world: Record<BoneId, WorldBoneTransform>;
  skinSlots: Record<BoneSlotId, CharacterSkinSlotConfig>;
  layerOpacity: Record<RenderSlotId, number>;
  isLayerShown: (id: RenderSlotId) => boolean;
  ink: string;
  sw: number;
  jointFill: string;
  limbLightFill: string;
  limbShadeFill: string;
  limbThickness: number;
  propAutoLevel: boolean;
  suppressProps?: boolean;
  onSelectSlot?: (slotId: BoneSlotId) => void;
}) {
  const isNear = side === 'NEAR';
  const baseLayerId: RenderSlotId = isNear ? 'base_nearArm' : 'base_farArm';
  const sleeveLayerId: RenderSlotId = isNear ? 'wardrobe_nearSleeve' : 'wardrobe_farSleeve';
  const cuffLayerId: RenderSlotId = isNear ? 'outer_nearSleeve' : 'outer_farSleeve';
  // Prop Socket Lock (23 Main Held Prop): bound directly to WRIST_NEAR (prop_socket) so Sip tilts mug naturally toward mouth
  const propLayerId: RenderSlotId = isNear ? 'acc_prop' : 'acc_gloves';

  const baseVisible = isLayerShown(baseLayerId);
  const baseOp = layerOpacity[baseLayerId] ?? 1;
  const sleeveVisible = isLayerShown(sleeveLayerId);
  const sleeveOp = layerOpacity[sleeveLayerId] ?? 1;
  const cuffVisible = isLayerShown(cuffLayerId);
  const cuffOp = layerOpacity[cuffLayerId] ?? 1;
  const propVisible = isLayerShown(propLayerId);
  const propOp = layerOpacity[propLayerId] ?? 1;

  const shoulderId: BoneId = isNear ? 'nearShoulder' : 'farShoulder';
  const elbowId: BoneId = isNear ? 'nearElbow' : 'farElbow';
  const handId: BoneId = isNear ? 'nearHand' : 'farHand';
  const upperSleeveSlotId: BoneSlotId = isNear ? 'slot_near_sleeve_upper' : 'slot_far_sleeve_upper';
  const lowerSleeveSlotId: BoneSlotId = isNear ? 'slot_near_sleeve_lower' : 'slot_far_sleeve_lower';
  const handPropSlotId: BoneSlotId = isNear ? 'slot_far_hand_prop' : 'slot_near_hand_prop';
  const fill = isForeground ? limbLightFill : limbShadeFill;
  const handTemplateHref = isFront ? '#tpl_hand_mitten_front' : '#tpl_hand_mitten_back';
  const handLevelDeg = -(world[handId].rotation * 180) / Math.PI;

  const limbScaleX = clamp(limbThickness ?? 1.0, 0.85, 1.2);
  const limbScaleStr = limbScaleX.toFixed(4);
  const limbStrokeSw = sw / Math.sqrt(limbScaleX);

  // Orient mitten thumbs naturally inward toward the hips at rest, and inward toward the head during raised Wave poses
  const isRaisedWave = isNear && world[handId].rotation > 1.05;
  const handFlipX = isNear ? (isRaisedWave ? -1 : 1) : -1;

  const upperSleeveCfg = skinSlots[upperSleeveSlotId];
  const lowerSleeveCfg = skinSlots[lowerSleeveSlotId];
  const hasUpperSleeve = upperSleeveCfg.templateId !== 'none';
  const hasLowerSleeve = lowerSleeveCfg.templateId !== 'none';
  const upperSleeveTpl = hasUpperSleeve ? SKIN_TEMPLATE_REGISTRY[upperSleeveCfg.templateId] : null;
  const lowerSleeveTpl = hasLowerSleeve ? SKIN_TEMPLATE_REGISTRY[lowerSleeveCfg.templateId] : null;
  const upperSleeveHref = upperSleeveTpl ? (isFront ? upperSleeveTpl.frontHref : upperSleeveTpl.backHref) : '';
  const lowerSleeveShapeHref =
    lowerSleeveCfg.templateId === 'tpl_chibi_sleeve_lower_cuff'
      ? '#tpl_slot_sleeve_lower_shape'
      : lowerSleeveTpl
        ? isFront
          ? lowerSleeveTpl.frontHref
          : lowerSleeveTpl.backHref
        : '';
  const hasLowerSleeveDetail = lowerSleeveCfg.templateId === 'tpl_chibi_sleeve_lower_cuff';
  const rearPropOffsetX = !isFront && isNear ? getRearPropClearance(skinSlots[handPropSlotId].templateId).propOffsetX : 0;
  // Two-pass fill-over-stroke outer width so the outer half matches single-pass stroke thickness cleanly
  const twoPassSw = limbStrokeSw * 1.95;

  return (
    <g>
      {baseVisible && (
        <g opacity={baseOp}>
          {/* Rule 1: Seamless Two-Pass Fill-Over-Stroke Upper Arm + Forearm (zero internal elbow cutline) */}
          <g data-silhouette="two-pass-arm-skin">
            {/* Pass 1: Continuous outer ink silhouette strokes for both arm segments */}
            <g transform={boneMatrix(world[shoulderId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use
                  href="#tpl_upper_arm"
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
            <g transform={boneMatrix(world[elbowId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use
                  href="#tpl_forearm"
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Pass 2: Solid interior fills + 3D shading on top, completely erasing the internal elbow seam */}
            <g transform={boneMatrix(world[shoulderId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use href="#tpl_upper_arm" fill={fill} stroke="none" />
                <use href="#tpl_upper_arm" fill="url(#shade_iso_34)" stroke="none" />
              </g>
              {!hasUpperSleeve && (
                <circle cx="0" cy="0" r="6.0" fill={jointFill} fillOpacity="0.34" stroke="none" />
              )}
            </g>
            <g transform={boneMatrix(world[elbowId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use href="#tpl_forearm" fill={fill} stroke="none" />
                <use href="#tpl_forearm" fill="url(#shade_iso_34)" stroke="none" />
              </g>
            </g>
          </g>

          {/* 3. Rounded Cozy Mitten Hand (explicit single-pass wrist/mitten boundary) */}
          <g transform={boneMatrix(world[handId])}>
            {!hasLowerSleeve && (
              <circle cx="0" cy="0.2" r="5.9" fill={fill} />
            )}
            <g transform={`scale(${handFlipX} 1)`}>
              <use href={handTemplateHref} fill={fill} />
              <use href={handTemplateHref} fill="url(#shade_vertical_soft)" />
              <use
                href={handTemplateHref}
                fill="none"
                stroke={ink}
                strokeWidth={sw * 0.96}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Soft mitten thumb crease */}
              <path
                d="M 5.6 9.0 Q 3.2 8.2 2.4 6.2"
                fill="none"
                stroke={ink}
                strokeOpacity="0.48"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </g>
            {!hasLowerSleeve && (
              <ellipse cx="0" cy="-0.4" rx="5.2" ry="3.2" fill={fill} />
            )}
            <g
              id={`${dir}_${isNear ? 'near' : 'far'}_palm_prop_socket`}
              data-slot="prop_socket"
              transform={`translate(${isFront ? 2.6 : isNear ? 2.8 : -2.8} 6.2) rotate(${propAutoLevel ? handLevelDeg.toFixed(2) : '0'})`}
            />
          </g>
        </g>
      )}

      {/* Rule 1: Seamless Two-Pass Fill-Over-Stroke Fitted Sleeves (Upper + Forearm, zero elbow cutline) */}
      {sleeveVisible && (hasUpperSleeve || hasLowerSleeve) && (
        <g opacity={sleeveOp} data-silhouette="two-pass-arm-sleeve">
          {/* Pass 1: Continuous outer ink silhouette strokes for equipped sleeve chain */}
          {hasUpperSleeve && upperSleeveHref && (
            <g transform={boneMatrix(world[shoulderId])}>
              <g transform={`scale(${(limbScaleX * upperSleeveCfg.scale).toFixed(4)} ${upperSleeveCfg.scale.toFixed(4)})`}>
                <use
                  href={upperSleeveHref}
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          )}
          {hasLowerSleeve && lowerSleeveShapeHref && (
            <g transform={boneMatrix(world[elbowId])}>
              <g transform={`scale(${(limbScaleX * lowerSleeveCfg.scale).toFixed(4)} ${lowerSleeveCfg.scale.toFixed(4)})`}>
                <use
                  href={lowerSleeveShapeHref}
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          )}

          {/* Pass 2: Solid interior garment fills, fabric textures, and 3D shading */}
          {hasUpperSleeve && upperSleeveHref && (
            <g
              id={`${dir}_${upperSleeveSlotId}`}
              data-slot={upperSleeveSlotId}
              transform={boneMatrix(world[shoulderId])}
              onClick={(e) => {
                if (!onSelectSlot) return;
                e.stopPropagation();
                onSelectSlot(upperSleeveSlotId);
              }}
            >
              <g transform={`scale(${(limbScaleX * upperSleeveCfg.scale).toFixed(4)} ${upperSleeveCfg.scale.toFixed(4)})`}>
                <use href={upperSleeveHref} fill={upperSleeveCfg.colorHex} stroke="none" />
                {upperSleeveCfg.patternId !== 'flat_matte' && (
                  <use href={upperSleeveHref} fill={`url(#pat_${upperSleeveCfg.patternId})`} stroke="none" />
                )}
                <use href={upperSleeveHref} fill="url(#shade_iso_34)" stroke="none" />
              </g>
            </g>
          )}
          {hasLowerSleeve && lowerSleeveShapeHref && (
            <g
              id={`${dir}_${lowerSleeveSlotId}`}
              data-slot={lowerSleeveSlotId}
              transform={boneMatrix(world[elbowId])}
              onClick={(e) => {
                if (!onSelectSlot) return;
                e.stopPropagation();
                onSelectSlot(lowerSleeveSlotId);
              }}
            >
              <g transform={`scale(${(limbScaleX * lowerSleeveCfg.scale).toFixed(4)} ${lowerSleeveCfg.scale.toFixed(4)})`}>
                <use href={lowerSleeveShapeHref} fill={lowerSleeveCfg.colorHex} stroke="none" />
                {lowerSleeveCfg.patternId !== 'flat_matte' && (
                  <use href={lowerSleeveShapeHref} fill={`url(#pat_${lowerSleeveCfg.patternId})`} stroke="none" />
                )}
                <use href={lowerSleeveShapeHref} fill="url(#shade_iso_34)" stroke="none" />
                {hasLowerSleeveDetail && (
                  <use
                    href="#tpl_slot_sleeve_lower_detail"
                    fill="none"
                    stroke={ink}
                    strokeWidth={limbStrokeSw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            </g>
          )}
        </g>
      )}

      {/* Layers 15 & 18: Rounded Outer Cuff Overlap Cap (explicit single-pass cuff boundary) */}
      {cuffVisible && hasLowerSleeve && (
        <g
          id={`${dir}_${cuffLayerId}`}
          data-slot={lowerSleeveSlotId}
          opacity={cuffOp}
          transform={boneMatrix(world[handId])}
          onClick={(e) => {
            if (!onSelectSlot) return;
            e.stopPropagation();
            onSelectSlot(lowerSleeveSlotId);
          }}
        >
          <g transform={`scale(${(limbScaleX * lowerSleeveCfg.scale).toFixed(4)} ${lowerSleeveCfg.scale.toFixed(4)})`}>
            <use href="#tpl_wrist_cuff_cap" fill={lowerSleeveCfg.colorHex} />
            {lowerSleeveCfg.patternId !== 'flat_matte' && (
              <use href="#tpl_wrist_cuff_cap" fill={`url(#pat_${lowerSleeveCfg.patternId})`} />
            )}
            <use href="#tpl_wrist_cuff_cap" fill="url(#shade_iso_34)" />
            <use
              href="#tpl_wrist_cuff_cap"
              fill="none"
              stroke={ink}
              strokeWidth={limbStrokeSw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}

      {!suppressProps && propVisible && (
        <g
          id={`${dir}_${handPropSlotId}`}
          data-slot={handPropSlotId}
          opacity={propOp}
          transform={boneMatrix(isNear ? world.prop_socket : world.farHand)}
          onClick={(e) => {
            if (!onSelectSlot) return;
            e.stopPropagation();
            onSelectSlot(handPropSlotId);
          }}
        >
          <g transform={rearPropOffsetX !== 0 ? `translate(${rearPropOffsetX.toFixed(2)} 0)` : undefined}>
            <PureSvgMaskedPart slotConfig={skinSlots[handPropSlotId]} isFront={isFront} ink={ink} sw={sw} />
          </g>
        </g>
      )}
    </g>
  );
}

function PureSvgBaselineLeg({
  dir,
  side,
  isFront,
  isForeground,
  world,
  skinSlots,
  layerOpacity,
  isLayerShown,
  ink,
  sw,
  jointFill,
  limbLightFill,
  limbShadeFill,
  limbThickness,
  footToeOut,
  footYaw,
  onSelectSlot,
}: {
  dir: Direction4;
  side: 'FAR' | 'NEAR';
  isFront: boolean;
  isForeground: boolean;
  world: Record<BoneId, WorldBoneTransform>;
  skinSlots: Record<BoneSlotId, CharacterSkinSlotConfig>;
  layerOpacity: Record<RenderSlotId, number>;
  isLayerShown: (id: RenderSlotId) => boolean;
  ink: string;
  sw: number;
  jointFill: string;
  limbLightFill: string;
  limbShadeFill: string;
  limbThickness: number;
  footToeOut: number;
  footYaw: number;
  onSelectSlot?: (slotId: BoneSlotId) => void;
}) {
  const isNear = side === 'NEAR';
  const baseLayerId: RenderSlotId = isNear ? 'base_nearLeg' : 'base_farLeg';
  const wardrobeLayerId: RenderSlotId = isNear ? 'wardrobe_nearLeg' : 'wardrobe_farLeg';
  const baseVisible = isLayerShown(baseLayerId);
  const baseOp = layerOpacity[baseLayerId] ?? 1;
  const wardrobeVisible = isLayerShown(wardrobeLayerId);
  const wardrobeOp = layerOpacity[wardrobeLayerId] ?? 1;

  const hipId: BoneId = isNear ? 'nearHip' : 'farHip';
  const kneeId: BoneId = isNear ? 'nearKnee' : 'farKnee';
  const footId: BoneId = isNear ? 'nearFoot' : 'farFoot';
  const toeId: BoneId = isNear ? 'nearToe' : 'farToe';
  const upperLegSlotId: BoneSlotId = isNear ? 'slot_near_leg_upper' : 'slot_far_leg_upper';
  const lowerLegSlotId: BoneSlotId = isNear ? 'slot_near_leg_lower' : 'slot_far_leg_lower';
  const shoeSlotId: BoneSlotId = isNear ? 'slot_near_shoe' : 'slot_far_shoe';
  const toeRollDeg = ((world[toeId].rotation - world[footId].rotation) * 180) / Math.PI;
  const fill = isForeground ? limbLightFill : limbShadeFill;

  const limbScaleX = clamp(limbThickness ?? 1.0, 0.85, 1.2);
  const limbScaleStr = limbScaleX.toFixed(4);
  const limbStrokeSw = sw / Math.sqrt(limbScaleX);

  // Feet follow the 30-degree isometric ground plane directly from projected hip/ankle joints
  const baseIsoRot = isFront
    ? isNear
      ? 6.5 + footToeOut * 0.3
      : 4.5 + footToeOut * 0.25
    : isNear
      ? -(4.5 + footToeOut * 0.25)
      : -(6.5 + footToeOut * 0.3);
  const totalFootYawDeg = baseIsoRot + footYaw * 0.55;
  const footYawRad = (footYaw * Math.PI) / 180;
  const shoeScaleX = (1 - Math.abs(Math.sin(footYawRad)) * 0.14).toFixed(4);
  const shoeScaleY = (1 + Math.sin(footYawRad) * (isFront ? 0.04 : -0.04)).toFixed(4);
  const isoStaggerX = Math.sin(footYawRad) * 2.0;
  const shoeIsoTransform = `translate(${isoStaggerX.toFixed(2)} 0) rotate(${totalFootYawDeg.toFixed(2)}) scale(${shoeScaleX} ${shoeScaleY}) rotate(${(-toeRollDeg).toFixed(2)} 8.5 8.5)`;

  const upperLegCfg = skinSlots[upperLegSlotId];
  const lowerLegCfg = skinSlots[lowerLegSlotId];
  const hasUpperLeg = upperLegCfg.templateId !== 'none';
  const hasLowerLeg = lowerLegCfg.templateId !== 'none';
  const upperLegTpl = hasUpperLeg ? SKIN_TEMPLATE_REGISTRY[upperLegCfg.templateId] : null;
  const lowerLegTpl = hasLowerLeg ? SKIN_TEMPLATE_REGISTRY[lowerLegCfg.templateId] : null;
  const upperLegHref = upperLegTpl ? (isFront ? upperLegTpl.frontHref : upperLegTpl.backHref) : '';
  const lowerLegShapeHref =
    lowerLegCfg.templateId === 'tpl_chibi_leg_lower_cuff'
      ? '#tpl_slot_leg_lower_shape'
      : lowerLegTpl
        ? isFront
          ? lowerLegTpl.frontHref
          : lowerLegTpl.backHref
        : '';
  const hasLowerLegDetail = lowerLegCfg.templateId === 'tpl_chibi_leg_lower_cuff';
  const twoPassSw = limbStrokeSw * 1.95;

  return (
    <g>
      {baseVisible && (
        <g opacity={baseOp}>
          {/* Rule 1: Seamless Two-Pass Fill-Over-Stroke Thigh + Shin (zero internal knee cutline) */}
          <g data-silhouette="two-pass-leg-skin">
            {/* Pass 1: Continuous outer ink silhouette strokes for both leg segments */}
            <g transform={boneMatrix(world[hipId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use
                  href="#tpl_thigh"
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
            <g transform={boneMatrix(world[kneeId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use
                  href="#tpl_calf"
                  fill="none"
                  stroke={ink}
                  strokeWidth={twoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Pass 2: Solid interior fills + 3D shading on top, erasing the internal knee seam */}
            <g transform={boneMatrix(world[hipId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use href="#tpl_thigh" fill={fill} stroke="none" />
                <use href="#tpl_thigh" fill="url(#shade_iso_34)" stroke="none" />
              </g>
              {!hasUpperLeg && (
                <ellipse cx="0" cy="0" rx="7.6" ry="5.4" fill={jointFill} fillOpacity="0.28" stroke="none" />
              )}
            </g>
            <g transform={boneMatrix(world[kneeId])}>
              <g transform={`scale(${limbScaleStr} 1)`}>
                <use href="#tpl_calf" fill={fill} stroke="none" />
                <use href="#tpl_calf" fill="url(#shade_iso_34)" stroke="none" />
              </g>
            </g>
          </g>

          {/* 3. Rounded Laceless Slip-On Clog/Bootie Foot (explicit single-pass ankle/foot boundary) */}
          <g transform={boneMatrix(world[footId])}>
            <g transform={shoeIsoTransform}>
              <use href="#tpl_foot" fill={fill} />
              <use href="#tpl_foot" fill="url(#shade_vertical_soft)" />
              <use
                href="#tpl_foot"
                fill="none"
                stroke={ink}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Soft clog collar seam */}
              <path
                d="M -6.4 -0.4 Q 0.4 1.6 6.6 -0.2"
                fill="none"
                stroke={ink}
                strokeOpacity="0.34"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>
      )}

      {/* Rule 1: Seamless Two-Pass Fill-Over-Stroke Fitted Trousers (Thigh + Shin, zero knee cutline) */}
      {wardrobeVisible && (
        <g opacity={wardrobeOp}>
          {(hasUpperLeg || hasLowerLeg) && (
            <g data-silhouette="two-pass-leg-trouser">
              {/* Pass 1: Continuous outer ink silhouette strokes for equipped trouser chain */}
              {hasUpperLeg && upperLegHref && (
                <g transform={boneMatrix(world[hipId])}>
                  <g transform={`scale(${(limbScaleX * upperLegCfg.scale).toFixed(4)} ${upperLegCfg.scale.toFixed(4)})`}>
                    <use
                      href={upperLegHref}
                      fill="none"
                      stroke={ink}
                      strokeWidth={twoPassSw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              )}
              {hasLowerLeg && lowerLegShapeHref && (
                <g transform={boneMatrix(world[kneeId])}>
                  <g transform={`scale(${(limbScaleX * lowerLegCfg.scale).toFixed(4)} ${lowerLegCfg.scale.toFixed(4)})`}>
                    <use
                      href={lowerLegShapeHref}
                      fill="none"
                      stroke={ink}
                      strokeWidth={twoPassSw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              )}

              {/* Pass 2: Solid interior fills, fabric textures, and 3D shading */}
              {hasUpperLeg && upperLegHref && (
                <g
                  id={`${dir}_${upperLegSlotId}`}
                  data-slot={upperLegSlotId}
                  transform={boneMatrix(world[hipId])}
                  onClick={(e) => {
                    if (!onSelectSlot) return;
                    e.stopPropagation();
                    onSelectSlot(upperLegSlotId);
                  }}
                >
                  <g transform={`scale(${(limbScaleX * upperLegCfg.scale).toFixed(4)} ${upperLegCfg.scale.toFixed(4)})`}>
                    <use href={upperLegHref} fill={upperLegCfg.colorHex} stroke="none" />
                    {upperLegCfg.patternId !== 'flat_matte' && (
                      <use href={upperLegHref} fill={`url(#pat_${upperLegCfg.patternId})`} stroke="none" />
                    )}
                    <use href={upperLegHref} fill="url(#shade_iso_34)" stroke="none" />
                  </g>
                </g>
              )}
              {hasLowerLeg && lowerLegShapeHref && (
                <g
                  id={`${dir}_${lowerLegSlotId}`}
                  data-slot={lowerLegSlotId}
                  transform={boneMatrix(world[kneeId])}
                  onClick={(e) => {
                    if (!onSelectSlot) return;
                    e.stopPropagation();
                    onSelectSlot(lowerLegSlotId);
                  }}
                >
                  <g transform={`scale(${(limbScaleX * lowerLegCfg.scale).toFixed(4)} ${lowerLegCfg.scale.toFixed(4)})`}>
                    <use href={lowerLegShapeHref} fill={lowerLegCfg.colorHex} stroke="none" />
                    {lowerLegCfg.patternId !== 'flat_matte' && (
                      <use href={lowerLegShapeHref} fill={`url(#pat_${lowerLegCfg.patternId})`} stroke="none" />
                    )}
                    <use href={lowerLegShapeHref} fill="url(#shade_iso_34)" stroke="none" />
                    {hasLowerLegDetail && (
                      <use
                        href="#tpl_slot_leg_lower_detail"
                        fill="none"
                        stroke={ink}
                        strokeWidth={limbStrokeSw}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </g>
                </g>
              )}
            </g>
          )}

          {/* Footwear (explicit single-pass boot/sneaker boundary) */}
          <g
            id={`${dir}_${shoeSlotId}`}
            data-slot={shoeSlotId}
            transform={boneMatrix(world[footId])}
            onClick={(e) => {
              if (!onSelectSlot) return;
              e.stopPropagation();
              onSelectSlot(shoeSlotId);
            }}
          >
            <g transform={shoeIsoTransform}>
              <PureSvgMaskedPart slotConfig={skinSlots[shoeSlotId]} isFront={isFront} ink={ink} sw={sw} />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}

function PureSvgPuppetView({
  dir,
  world,
  skinState,
  rigParams,
  postureParams,
  proceduralEuler,
  layerOffsets,
  castPreset,
  hiddenSlots,
  soloSlots,
  layerOpacity,
  useStickerFilter,
  onSelectSlot,
}: {
  dir: Direction4;
  world: Record<BoneId, WorldBoneTransform>;
  skinState: CharacterSkinState;
  rigParams: ParametricRigConfig;
  postureParams: PostureRigConfig;
  proceduralEuler?: RigEulerGroups | null;
  layerOffsets: LayerOffsetsConfig;
  castPreset: CastPresetId;
  hiddenSlots: Set<RenderSlotId>;
  soloSlots: Set<RenderSlotId>;
  layerOpacity: Record<RenderSlotId, number>;
  useStickerFilter: boolean;
  onSelectSlot?: (slotId: BoneSlotId) => void;
}) {
  const meta = DIRECTION_META[dir];
  const isFront = meta.orientation === 'FRONT_34';
  const baseDir: 'SE' | 'NE' = isFront ? 'SE' : 'NE';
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
  const effectiveHeadScale = clamp(skinState.headScale, 0.85, 1.15);
  const plush = clamp(skinState.cheekPlushness, 0, 1);
  const hairSpringLocalDeg =
    ((world.hairBackSpring.rotation - world.head_pivot.rotation) * 180) / Math.PI;

  // Unified 4-group Euler angles: manualEulerOffset + proceduralEuler projected through projectIso25D
  const euler = blendManualAndProceduralEuler(
    getEffectiveEulerGroups(postureParams),
    proceduralEuler
  );
  const headEuler = euler.headNeck;
  const torsoEuler = euler.torsoPelvis;
  const legsEuler = euler.legs;
  const effectiveFootYaw = postureParams.footYaw + legsEuler.yaw * 0.75;

  const headPivot3D = { x: 0, y: -50, z: 0 };
  const headFaceProj = projectIso25D(
    { x: 12, y: -50, z: isFront ? -12 : 12 },
    headPivot3D,
    { pitch: headEuler.pitch, yaw: headEuler.yaw, roll: 0 },
    baseDir
  );
  const headFaceRest = projectIso25D(
    { x: 12, y: -50, z: isFront ? -12 : 12 },
    headPivot3D,
    { pitch: 0, yaw: 0, roll: 0 },
    baseDir
  );

  const headYawNorm = headEuler.yaw / 45;
  const headPitchNorm = headEuler.pitch / 30;
  const parallaxMult = postureParams.faceParallax;
  const headCheekShiftX = headYawNorm * 9.5 * parallaxMult;
  const faceParallaxX = ((headFaceProj.x - headFaceRest.x) * 0.78 + headYawNorm * 9.0) * parallaxMult;
  const faceParallaxY = ((headFaceProj.y - headFaceRest.y) * 0.78 + headPitchNorm * 7.5) * parallaxMult;
  const frontEarShiftX = headYawNorm * 5.2;
  const frontEarShiftY = -headPitchNorm * 6.0;
  const rearEarShiftX = headYawNorm * 5.5;
  const rearEarShiftY = -headPitchNorm * 6.0;

  // Dynamic depth verification via projectIso25D + authoritative getZOrder(dir)
  const shoulderScale = rigParams.shoulderWidth * (1 + rigParams.torsoTaper * 0.25);
  const nearShoulderProj = projectIso25D(
    isFront
      ? { x: -9.125 * shoulderScale, y: -17, z: 15.125 * shoulderScale }
      : { x: -15.125 * shoulderScale, y: -17, z: 9.125 * shoulderScale },
    { x: 0, y: 0, z: 0 },
    { pitch: torsoEuler.pitch, yaw: torsoEuler.yaw, roll: 0 },
    baseDir
  );
  const farShoulderProj = projectIso25D(
    isFront
      ? { x: 9.125 * shoulderScale, y: -17, z: -15.125 * shoulderScale }
      : { x: 15.125 * shoulderScale, y: -17, z: -9.125 * shoulderScale },
    { x: 0, y: 0, z: 0 },
    { pitch: torsoEuler.pitch, yaw: torsoEuler.yaw, roll: 0 },
    baseDir
  );
  const yawFlipsDepth = isFront
    ? nearShoulderProj.depth < farShoulderProj.depth
    : farShoulderProj.depth < nearShoulderProj.depth;

  const baseZOrder = getZOrder(dir);
  const resolvedZOrder = yawFlipsDepth
    ? baseZOrder.map((part) => {
        if (part === 'leftArm') return 'rightArm';
        if (part === 'rightArm') return 'leftArm';
        if (part === 'leftLeg') return 'rightLeg';
        if (part === 'rightLeg') return 'leftLeg';
        return part;
      })
    : baseZOrder;
  const torsoOrderIndex = resolvedZOrder.indexOf('torso');

  // +14% vertical torso/pelvis centerline offset toward facing direction (+X for SE/NE, mirrored -X for SW/NW)
  const torsoCenterProj = projectIso25D(
    { x: 7.0, y: 0, z: -7.0 },
    { x: 0, y: 0, z: 0 },
    { pitch: 0, yaw: torsoEuler.yaw, roll: 0 },
    baseDir
  );
  const torsoCenterRest = projectIso25D(
    { x: 7.0, y: 0, z: -7.0 },
    { x: 0, y: 0, z: 0 },
    { pitch: 0, yaw: 0, roll: 0 },
    baseDir
  );
  const obliqueWidthScale = isFront ? 1.0 : 0.97;
  const hr = rigParams.heightRatio;
  const pw = rigParams.pelvisWidth * obliqueWidthScale;
  const taper = rigParams.torsoTaper;
  // 0.6H = 60u tall unified bean/pear torso: 44u wide at shoulders -> 58.4u wide across hips
  const shoulderHalfW = 22.0 * rigParams.shoulderWidth * obliqueWidthScale * (1 + taper * 0.22);
  const hipHalfW = 29.2 * pw;
  const torsoTopY = -25.0 * hr;
  const torsoBottomY = 41.5 * hr;
  const pelvisTopY = -12.0 * hr;
  const pelvisBottomY = 18.5 * hr;

  // +14% of full torso width (~4.6px–5.4px shift toward facing side +X) + live yaw parallax
  const centerlineShiftX = clamp(
    (shoulderHalfW + hipHalfW) * 0.14 * 0.72 + (torsoCenterProj.x - torsoCenterRest.x) * 0.45,
    -7.5,
    8.5
  );
  const pelvisCenterShiftX = centerlineShiftX * 0.96;
  const bodyYawShiftX = (torsoCenterProj.x - torsoCenterRest.x) * 0.35;

  // Torso Belly Depth (0..1, default 0.35): bulges forward-facing (+X) 3/4 tummy Bezier curve outward
  const bellyNorm = clamp(rigParams.torsoBellyDepth ?? 0.35, 0, 1) - 0.35;
  const bellyBulgePx = bellyNorm * 10.5;
  const garmentBellyScaleX = 1 + bellyNorm * 0.14;
  const garmentBellyShiftX = bellyNorm * 3.8;

  // Soft plush vinyl neck collar stub bridging head_pivot (-110) and upper bean torso
  const neckCollarPath =
    'M -10.5 5.4 C -11.0 0.8, -10.0 -3.2, -8.8 -5.4 Q 0 -6.4 8.8 -5.4 C 10.0 -3.2, 11.0 0.8, 10.5 5.4 Q 0 8.2 -10.5 5.4 Z';

  // Soft rounded pelvis underlay (anchored at pelvis_root Y = -62) for zero-gap waist overlap during sit/bend
  const pelvisUnderlayPath = `M ${(-hipHalfW * 0.88).toFixed(2)} ${pelvisTopY.toFixed(2)}
    Q ${pelvisCenterShiftX.toFixed(2)} ${(pelvisTopY - 6.0).toFixed(2)} ${(hipHalfW * 0.88 + bellyBulgePx * 0.42).toFixed(2)} ${pelvisTopY.toFixed(2)}
    C ${(hipHalfW + 0.6 + bellyBulgePx * 0.78).toFixed(2)} ${(1.5 * hr).toFixed(2)}, ${(hipHalfW * 0.94 + bellyBulgePx * 0.58).toFixed(2)} ${(12.5 * hr).toFixed(2)}, ${(hipHalfW * 0.62 + bellyBulgePx * 0.25).toFixed(2)} ${(16.2 * hr).toFixed(2)}
    Q ${(pelvisCenterShiftX + bellyBulgePx * 0.22).toFixed(2)} ${(pelvisBottomY + 2.8).toFixed(2)} ${(-hipHalfW * 0.62).toFixed(2)} ${(16.2 * hr).toFixed(2)}
    C ${(-hipHalfW * 0.94).toFixed(2)} ${(12.5 * hr).toFixed(2)}, ${(-hipHalfW - 0.6).toFixed(2)} ${(1.5 * hr).toFixed(2)}, ${(-hipHalfW * 0.88).toFixed(2)} ${pelvisTopY.toFixed(2)} Z`;

  // Unified 0.6H (60u tall) chunky rounded bean/pear torso (44u shoulders -> 56u hips, zero waist pinch)
  const unifiedBeanTorsoPath = `M ${(-shoulderHalfW * 0.48 + centerlineShiftX * 0.35).toFixed(2)} ${torsoTopY.toFixed(2)}
    Q ${centerlineShiftX.toFixed(2)} ${(torsoTopY - 2.6).toFixed(2)} ${(shoulderHalfW * 0.48 + centerlineShiftX * 0.35).toFixed(2)} ${torsoTopY.toFixed(2)}
    C ${(shoulderHalfW + 1.4 + bellyBulgePx * 0.28).toFixed(2)} ${(torsoTopY + 3.5).toFixed(2)}, ${(shoulderHalfW + 3.4 + bellyBulgePx * 1.12).toFixed(2)} ${(2.0 * hr).toFixed(2)}, ${(hipHalfW + 0.4 + bellyBulgePx * 0.96).toFixed(2)} ${(20.5 * hr).toFixed(2)}
    C ${(hipHalfW + 0.6 + bellyBulgePx * 0.64).toFixed(2)} ${(31.5 * hr).toFixed(2)}, ${(hipHalfW * 0.72 + bellyBulgePx * 0.28).toFixed(2)} ${(39.2 * hr).toFixed(2)}, ${(pelvisCenterShiftX * 0.85 + bellyBulgePx * 0.18).toFixed(2)} ${torsoBottomY.toFixed(2)}
    C ${(-hipHalfW * 0.72).toFixed(2)} ${(39.2 * hr).toFixed(2)}, ${(-hipHalfW - 0.6).toFixed(2)} ${(31.5 * hr).toFixed(2)}, ${(-hipHalfW - 0.4).toFixed(2)} ${(20.5 * hr).toFixed(2)}
    C ${(-shoulderHalfW - 3.4).toFixed(2)} ${(2.0 * hr).toFixed(2)}, ${(-shoulderHalfW - 1.4).toFixed(2)} ${(torsoTopY + 3.5).toFixed(2)}, ${(-shoulderHalfW * 0.48 + centerlineShiftX * 0.35).toFixed(2)} ${torsoTopY.toFixed(2)} Z`;

  const isLayerShown = (id: RenderSlotId) =>
    soloSlots.size > 0 ? soloSlots.has(id) : !hiddenSlots.has(id);

  // Localized 1.0H Cheeky Chibi Head: upper 0%-50% dome and ear-side jaw stay strictly anchored;
  // Cheek Plushness sculpts ONLY the lower face-facing cheek (+X, Y=55%-90%), at 25% intensity in rear views.
  const { frontHeadPath, backHeadPath } = buildLocalizedHeadPaths(plush, headCheekShiftX);

  const earInnerShade = isGrey ? '#C2C7CC' : '#E7D1B9';
  const hairBackTemplateId = skinState.slots.slot_hair_back.templateId;
  const hasRearHair = hairBackTemplateId !== 'none';
  const rearEarHiddenByHair = doesHairCoverRearEar(hairBackTemplateId);
  const frontSideLocksHref = getHairFrontSideLocksHref(hairBackTemplateId);
  const headwearIso = computeHeadwearIsoTransform(headEuler, isFront, faceParallaxX, faceParallaxY);

  // Active trouser config for sealing the waistband/pelvis seam beneath torso garments (03, 11, 12, 13)
  const activeTrouserCfg =
    skinState.slots.slot_near_leg_upper.templateId !== 'none'
      ? skinState.slots.slot_near_leg_upper
      : skinState.slots.slot_far_leg_upper;
  const showTrouserWaistbandSeal =
    activeTrouserCfg.templateId !== 'none' &&
    (isLayerShown('wardrobe_nearLeg') || isLayerShown('wardrobe_farLeg'));
  const trouserWaistbandOpacity = Math.max(
    isLayerShown('wardrobe_nearLeg') ? (layerOpacity.wardrobe_nearLeg ?? 1) : 0,
    isLayerShown('wardrobe_farLeg') ? (layerOpacity.wardrobe_farLeg ?? 1) : 0
  );
  // Extends trouser waistband 4px upward under torso garment (12) so bare pelvis never peeks through lower back in NE/NW or SE/SW
  const waistTopY = pelvisTopY - 4.0;
  const trouserWaistbandPath = `M ${(-hipHalfW * 0.90).toFixed(2)} ${waistTopY.toFixed(2)}
    Q ${pelvisCenterShiftX.toFixed(2)} ${(waistTopY - 4.0).toFixed(2)} ${(hipHalfW * 0.90 + bellyBulgePx * 0.42).toFixed(2)} ${waistTopY.toFixed(2)}
    C ${(hipHalfW + 1.0 + bellyBulgePx * 0.78).toFixed(2)} ${(1.5 * hr).toFixed(2)}, ${(hipHalfW * 0.96 + bellyBulgePx * 0.58).toFixed(2)} ${(13.5 * hr).toFixed(2)}, ${(hipHalfW * 0.64 + bellyBulgePx * 0.25).toFixed(2)} ${(17.4 * hr).toFixed(2)}
    Q ${(pelvisCenterShiftX + bellyBulgePx * 0.22).toFixed(2)} ${(pelvisBottomY + 3.6).toFixed(2)} ${(-hipHalfW * 0.64).toFixed(2)} ${(17.4 * hr).toFixed(2)}
    C ${(-hipHalfW * 0.96).toFixed(2)} ${(13.5 * hr).toFixed(2)}, ${(-hipHalfW - 1.0).toFixed(2)} ${(1.5 * hr).toFixed(2)}, ${(-hipHalfW * 0.90).toFixed(2)} ${waistTopY.toFixed(2)} Z`;

  // Map anatomical zOrder keys ('leftArm'/'rightArm'/'leftLeg'/'rightLeg') to local unmirrored bone sides
  // In unmirrored SE/NE: local NEAR (-X) = anatomical right, local FAR (+X) = anatomical left.
  // In mirrored SW/NW (scaleX = -1): local NEAR flips to screen-right (anatomical left), local FAR flips to screen-left (anatomical right).
  const anatomicalToLocalSide = (anatomical: 'left' | 'right'): 'NEAR' | 'FAR' => {
    if (meta.mirror) {
      return anatomical === 'left' ? 'NEAR' : 'FAR';
    }
    return anatomical === 'right' ? 'NEAR' : 'FAR';
  };

  const renderPartByZKey = (partKey: string, orderIdx: number) => {
    const isForeground = orderIdx > torsoOrderIndex;

    if (partKey === 'leftArm' || partKey === 'rightArm') {
      const localSide = anatomicalToLocalSide(partKey === 'leftArm' ? 'left' : 'right');
      return (
        <PureSvgBaselineArm
          key={partKey}
          dir={dir}
          side={localSide}
          isFront={isFront}
          isForeground={isForeground}
          world={world}
          skinSlots={skinState.slots}
          layerOpacity={layerOpacity}
          isLayerShown={isLayerShown}
          ink={ink}
          sw={sw}
          jointFill={jointFill}
          limbLightFill={limbLightFill}
          limbShadeFill={limbShadeFill}
          limbThickness={rigParams.limbThickness}
          propAutoLevel={layerOffsets.propAutoLevel}
          suppressProps={true}
          onSelectSlot={onSelectSlot}
        />
      );
    }

    if (partKey === 'leftLeg' || partKey === 'rightLeg') {
      const localSide = anatomicalToLocalSide(partKey === 'leftLeg' ? 'left' : 'right');
      return (
        <PureSvgBaselineLeg
          key={partKey}
          dir={dir}
          side={localSide}
          isFront={isFront}
          isForeground={isForeground}
          world={world}
          skinSlots={skinState.slots}
          layerOpacity={layerOpacity}
          isLayerShown={isLayerShown}
          ink={ink}
          sw={sw}
          jointFill={jointFill}
          limbLightFill={limbLightFill}
          limbShadeFill={limbShadeFill}
          limbThickness={rigParams.limbThickness}
          footToeOut={rigParams.footToeOut}
          footYaw={effectiveFootYaw}
          onSelectSlot={onSelectSlot}
        />
      );
    }

    if (partKey === 'pelvis') {
      // Rule 1: Pelvis & Torso are immediately adjacent in getZOrder across all 4 directions,
      // so they render together as a single seamless two-pass fill-over-stroke sub-group inside 'torso'.
      return null;
    }

    if (partKey === 'torso') {
      const torsoTwoPassSw = sw * 1.95;
      return (
        <g key="torso">
          <g
            id={`${dir}_slot_torso_base`}
            data-slot="slot_torso_base"
            data-silhouette="two-pass-torso-pelvis"
            opacity={isLayerShown('base_torso') ? (layerOpacity.base_torso ?? 1) : 0}
            onClick={(e) => {
              if (!onSelectSlot) return;
              e.stopPropagation();
              onSelectSlot('slot_top_garment');
            }}
          >
            {/* Pass 1: Outer ink silhouette strokes for both Pelvis + Unified Bean Torso (zero waist cutline) */}
            <g transform={boneMatrix(world.pelvis_root)}>
              <g transform={`translate(${(bodyYawShiftX * 0.45).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
                <path
                  d={pelvisUnderlayPath}
                  fill="none"
                  stroke={ink}
                  strokeWidth={torsoTwoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
            <g transform={boneMatrix(world.chest_pivot)}>
              <g transform={`translate(${(bodyYawShiftX * 0.55).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
                <path
                  d={unifiedBeanTorsoPath}
                  fill="none"
                  stroke={ink}
                  strokeWidth={torsoTwoPassSw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Pass 2: Solid interior fills + shading on top, erasing any Pelvis-to-Torso internal seam */}
            <g transform={boneMatrix(world.pelvis_root)}>
              <g transform={`translate(${(bodyYawShiftX * 0.45).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
                <path d={pelvisUnderlayPath} fill={activeTorsoFill} stroke="none" />
                {torsoSlotCfg.patternId !== 'flat_matte' && (
                  <path d={pelvisUnderlayPath} fill={`url(#pat_${torsoSlotCfg.patternId})`} stroke="none" />
                )}
                <path d={pelvisUnderlayPath} fill="url(#shade_iso_34)" stroke="none" />
              </g>
            </g>
            <g transform={boneMatrix(world.chest_pivot)}>
              <g transform={`translate(${(bodyYawShiftX * 0.55).toFixed(2)} 0) scale(${torsoSlotCfg.scale})`}>
                <path d={unifiedBeanTorsoPath} fill={activeTorsoFill} stroke="none" />
                {torsoSlotCfg.patternId !== 'flat_matte' && (
                  <path d={unifiedBeanTorsoPath} fill={`url(#pat_${torsoSlotCfg.patternId})`} stroke="none" />
                )}
                <path d={unifiedBeanTorsoPath} fill="url(#shade_iso_34)" stroke="none" />
                {/* Soft collar seam */}
                <path
                  d={`M ${(-shoulderHalfW * 0.44 + centerlineShiftX * 0.35).toFixed(2)} ${(torsoTopY + 1.5).toFixed(2)} Q ${centerlineShiftX.toFixed(2)} ${(torsoTopY + 5.2).toFixed(2)} ${(shoulderHalfW * 0.44 + centerlineShiftX * 0.35).toFixed(2)} ${(torsoTopY + 1.5).toFixed(2)}`}
                  fill="none"
                  stroke={ink}
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                {/* +14% 3/4 vertical spine/torso centerline contour */}
                <path
                  d={`M ${centerlineShiftX.toFixed(2)} ${(torsoTopY + 4.8).toFixed(2)} Q ${(centerlineShiftX + 1.6).toFixed(2)} ${(10.0 * hr).toFixed(2)} ${(pelvisCenterShiftX * 0.92).toFixed(2)} ${(torsoBottomY - 3.5).toFixed(2)}`}
                  fill="none"
                  stroke={ink}
                  strokeOpacity="0.16"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
                {/* Cozy front hip-fold / rear back-and-seat contour matching 2.1H reference */}
                {isFront ? (
                  <>
                    <path
                      d={`M ${(-hipHalfW * 0.86).toFixed(2)} ${(23.5 * hr).toFixed(2)} Q ${(-hipHalfW * 0.36 + pelvisCenterShiftX * 0.35).toFixed(2)} ${(31.5 * hr).toFixed(2)} ${(pelvisCenterShiftX * 0.72).toFixed(2)} ${(39.8 * hr).toFixed(2)}`}
                      fill="none"
                      stroke={ink}
                      strokeOpacity="0.24"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${(hipHalfW * 0.86).toFixed(2)} ${(21.5 * hr).toFixed(2)} Q ${(hipHalfW * 0.42 + pelvisCenterShiftX * 0.35).toFixed(2)} ${(31.0 * hr).toFixed(2)} ${(pelvisCenterShiftX * 0.72).toFixed(2)} ${(39.8 * hr).toFixed(2)}`}
                      fill="none"
                      stroke={ink}
                      strokeOpacity="0.24"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <>
                    {/* Rear shoulder-blade dimples & cozy lower seat curve for NE/NW rear clarity */}
                    <path
                      d={`M ${(-shoulderHalfW * 0.45).toFixed(2)} ${(-11.0 * hr).toFixed(2)} Q ${(-shoulderHalfW * 0.35).toFixed(2)} ${(-4.5 * hr).toFixed(2)} ${(-shoulderHalfW * 0.52).toFixed(2)} ${(0.5 * hr).toFixed(2)}`}
                      fill="none"
                      stroke={ink}
                      strokeOpacity="0.18"
                      strokeWidth="1.1"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${(shoulderHalfW * 0.52).toFixed(2)} ${(-11.0 * hr).toFixed(2)} Q ${(shoulderHalfW * 0.42).toFixed(2)} ${(-4.5 * hr).toFixed(2)} ${(shoulderHalfW * 0.58).toFixed(2)} ${(0.5 * hr).toFixed(2)}`}
                      fill="none"
                      stroke={ink}
                      strokeOpacity="0.18"
                      strokeWidth="1.1"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${(-hipHalfW * 0.76).toFixed(2)} ${(29.0 * hr).toFixed(2)} Q ${(-hipHalfW * 0.25 + pelvisCenterShiftX * 0.4).toFixed(2)} ${(39.5 * hr).toFixed(2)} ${(pelvisCenterShiftX * 0.85).toFixed(2)} ${(36.2 * hr).toFixed(2)} Q ${(hipHalfW * 0.36 + pelvisCenterShiftX * 0.4).toFixed(2)} ${(39.5 * hr).toFixed(2)} ${(hipHalfW * 0.78).toFixed(2)} ${(28.5 * hr).toFixed(2)}`}
                      fill="none"
                      stroke={ink}
                      strokeOpacity="0.28"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            </g>
          </g>

          {/* SEALED TROUSER WAISTBAND BRIDGE (Layers 11/13 extended 4px upward beneath Layer 12 Torso Garment) */}
          {showTrouserWaistbandSeal && (
            <g
              id={`${dir}_trouser_waistband_seal`}
              opacity={trouserWaistbandOpacity}
              transform={boneMatrix(world.pelvis_root)}
              onClick={(e) => {
                if (!onSelectSlot) return;
                e.stopPropagation();
                onSelectSlot('slot_near_leg_upper');
              }}
            >
              <g transform={`translate(${(bodyYawShiftX * 0.45).toFixed(2)} 0) scale(${activeTrouserCfg.scale.toFixed(4)})`}>
                <path d={trouserWaistbandPath} fill={activeTrouserCfg.colorHex} />
                {activeTrouserCfg.patternId !== 'flat_matte' && (
                  <path d={trouserWaistbandPath} fill={`url(#pat_${activeTrouserCfg.patternId})`} />
                )}
                <path d={trouserWaistbandPath} fill="url(#shade_iso_34)" />
                <path
                  d={trouserWaistbandPath}
                  fill="none"
                  stroke={ink}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          )}

          {/* TORSO WARDROBE SLOT (Wired to 23-Layer Visibility & Opacity) */}
          {isLayerShown('wardrobe_top') && (
            <g
              id={`${dir}_slot_top_garment`}
              data-slot="slot_top_garment"
              opacity={layerOpacity.wardrobe_top ?? 1}
              transform={boneMatrix(world.chest_pivot)}
              onClick={(e) => {
                if (!onSelectSlot) return;
                e.stopPropagation();
                onSelectSlot('slot_top_garment');
              }}
            >
              <g transform={`translate(${(bodyYawShiftX * 0.55 + garmentBellyShiftX).toFixed(2)} 0) scale(${(rigParams.shoulderWidth * obliqueWidthScale * garmentBellyScaleX).toFixed(4)} ${hr.toFixed(4)})`}>
                <PureSvgMaskedPart slotConfig={skinState.slots.slot_top_garment} isFront={isFront} ink={ink} sw={sw} />
              </g>
            </g>
          )}
        </g>
      );
    }

    if (partKey === 'head') {
      return (
        <g key="head">
          {/* Soft Plush Neck Collar Stub (anchored at neck_pivot Y = -110) */}
          <g
            transform={boneMatrix(world.neck_pivot)}
            opacity={isLayerShown('base_torso') ? (layerOpacity.base_torso ?? 1) : 0}
          >
            <path d={neckCollarPath} fill={activeTorsoFill} />
            <path d={neckCollarPath} fill="url(#shade_vertical_soft)" />
            {isFront ? (
              <path
                d={neckCollarPath}
                fill="none"
                stroke={ink}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              /* Seamless rear nape sides without horizontal top stroke cutting across back of skull */
              <path
                d="M -9.0 -4.8 C -10.2 -2.6, -11.0 1.0, -10.5 5.4 M 9.0 -4.8 C 10.2 -2.6, 11.0 1.0, 10.5 5.4"
                fill="none"
                stroke={ink}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>

          {/* UNIFIED HEAD ATTACHMENT HIERARCHY (head_pivot 0,0 at Y = -110) */}
          {/* Note: In FRONT_34 (03 SE / 04 SW), 07 Hair Back renders at Z01 behind the torso at puppet_root */}
          <g
            id={`${dir}_head_pivot_group`}
            transform={`${boneMatrix(world.head_pivot)} scale(${effectiveHeadScale.toFixed(4)})`}
          >
            <g
              id={`${dir}_slot_head_base`}
              data-slot="slot_head_base"
              opacity={isLayerShown('base_head') ? (layerOpacity.base_head ?? 1) : 0}
              onClick={(e) => {
                if (!onSelectSlot) return;
                e.stopPropagation();
                onSelectSlot('slot_face_features');
              }}
            >
              <g>
                {isFront ? (
                  <>
                    {/* SE/SW: Plump chibi ear anchored on outer back-third (-X), never drifts with Cheek Plushness */}
                    <g transform={`translate(${(-50.2 + frontEarShiftX * 0.45).toFixed(2)} ${(-31.5 + frontEarShiftY * 0.45).toFixed(2)}) rotate(-6)`}>
                      <path
                        d="M 4.6 -9.6 C -4.8 -12.4, -12.0 -4.4, -10.0 5.4 C -8.4 12.8, 0.2 15.2, 6.4 10.2 Z"
                        fill={activeHeadFill}
                        stroke={ink}
                        strokeWidth={sw}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 1.8 -5.0 C -3.8 -5.8, -6.6 -0.8, -5.0 4.6 C -3.8 8.0, 0.4 8.6, 2.4 6.2"
                        fill={earInnerShade}
                        fillOpacity="0.58"
                        stroke={ink}
                        strokeOpacity="0.72"
                        strokeWidth={sw * 0.7}
                        strokeLinecap="round"
                      />
                      <path
                        d="M -2.6 0.8 Q 0.4 0.6 1.4 3.2"
                        fill="none"
                        stroke={ink}
                        strokeOpacity="0.56"
                        strokeWidth={sw * 0.6}
                        strokeLinecap="round"
                      />
                    </g>

                    {/* 1.0H Soft Squircle Cheeky Chibi Head (upper dome anchored; lower inner cheek localized) */}
                    <path d={frontHeadPath} fill={activeHeadFill} />
                    {headSlotCfg.patternId !== 'flat_matte' && (
                      <path d={frontHeadPath} fill={`url(#pat_${headSlotCfg.patternId})`} />
                    )}
                    <path d={frontHeadPath} fill="url(#shade_iso_34)" />
                    {/* Soft lower chin & cheek crescent cel shadow */}
                    <path
                      d="M -42 -24 C -34 -3, -6 2.5, 24 -2.5 C 4 4, -30 0, -45 -20 Z"
                      fill={ink}
                      fillOpacity="0.08"
                    />
                    {/* Subtle curved 3/4 vertical face centerline guide (shown only on bare mannequin head) */}
                    {skinState.slots.slot_face_features.templateId === 'none' && (
                      <path
                        d={`M ${(1.5 + headCheekShiftX * 0.3).toFixed(2)} -99 C ${(16.5 + faceParallaxX * 0.45).toFixed(2)} -74, ${(20.5 + faceParallaxX * 0.55).toFixed(2)} -38, ${(11.5 + faceParallaxX * 0.4).toFixed(2)} -0.2`}
                        fill="none"
                        stroke={ink}
                        strokeOpacity="0.14"
                        strokeWidth="1.15"
                        strokeLinecap="round"
                      />
                    )}
                    <path d={frontHeadPath} fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
                  </>
                ) : (
                  <>
                    {/* 1.0H Rear Squircle Chibi Head */}
                    <path d={backHeadPath} fill={activeHeadFill} />
                    {headSlotCfg.patternId !== 'flat_matte' && (
                      <path d={backHeadPath} fill={`url(#pat_${headSlotCfg.patternId})`} />
                    )}
                    <path d={backHeadPath} fill="url(#shade_iso_34)" />
                    {/* Soft lower-back cranium cel shadow */}
                    <path
                      d="M -43 -24 C -30 -2, 6 4, 34 -7 C 12 4.5, -24 2, -45 -18 Z"
                      fill={ink}
                      fillOpacity="0.10"
                    />
                    {/* Subtle curved rear cranium centerline guide (shown only on bare mannequin head) */}
                    {!hasRearHair && (
                      <path
                        d={`M ${(-2.5 + headCheekShiftX * 0.25).toFixed(2)} -99 C ${(-16.5 + faceParallaxX * 0.25).toFixed(2)} -74, ${(-18.5 + faceParallaxX * 0.3).toFixed(2)} -38, ${(-8.5 + faceParallaxX * 0.25).toFixed(2)} -0.4`}
                        fill="none"
                        stroke={ink}
                        strokeOpacity="0.14"
                        strokeWidth="1.15"
                        strokeLinecap="round"
                      />
                    )}
                    <path d={backHeadPath} fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />

                    {/* NE/NW Ear Layering: show inward 3/4 ear on bare mannequin; hide HEAD_EAR completely when
                        covered by medium/long hair (short_bob_back, wavy_long_back); keep tucked ear only for updos (low_bun_back) */}
                    {!hasRearHair ? (
                      <g transform={`translate(${(27.0 + rearEarShiftX * 0.5).toFixed(2)} ${(-32.0 + rearEarShiftY * 0.45).toFixed(2)}) rotate(6)`}>
                        <path
                          d="M -4.4 -9.4 C 4.4 -12.0, 11.4 -4.6, 9.6 5.2 C 8.0 12.2, -0.4 14.6, -6.0 9.6 C -7.6 4.6, -7.4 -4.6, -4.4 -9.4 Z"
                          fill={activeHeadFill}
                          stroke={ink}
                          strokeWidth={sw * 0.92}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M -1.5 -5.0 C 3.4 -5.6, 6.2 -0.8, 4.6 4.4 C 3.4 7.6, -0.4 8.2, -2.2 6.0"
                          fill={earInnerShade}
                          fillOpacity="0.58"
                          stroke={ink}
                          strokeOpacity="0.72"
                          strokeWidth={sw * 0.68}
                          strokeLinecap="round"
                        />
                      </g>
                    ) : !rearEarHiddenByHair ? (
                      <g transform={`translate(${(49.5 + rearEarShiftX * 0.35).toFixed(2)} ${(-31.0 + rearEarShiftY * 0.35).toFixed(2)}) rotate(5)`}>
                        <path
                          d="M -3.2 -7.2 C 2.4 -8.6, 7.2 -3.4, 6.0 3.8 C 4.8 8.8, -0.6 10.2, -4.2 6.8 Z"
                          fill={activeHeadFill}
                          stroke={ink}
                          strokeWidth={sw * 0.88}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M -1.0 -3.4 C 2.2 -3.8, 3.8 -0.6, 2.8 3.0 C 2.0 5.0, -0.4 5.4, -1.6 4.0"
                          fill={earInnerShade}
                          fillOpacity="0.55"
                          stroke={ink}
                          strokeOpacity="0.65"
                          strokeWidth={sw * 0.62}
                          strokeLinecap="round"
                        />
                      </g>
                    ) : null}
                  </>
                )}
              </g>
            </g>

            {!isFront && (
              <>
                {isLayerShown('faceFeatures') && (
                  <g
                    id={`${dir}_slot_face_features`}
                    data-slot="slot_face_features"
                    opacity={layerOpacity.faceFeatures ?? 1}
                    transform={`translate(${(faceParallaxX * 0.35).toFixed(2)} ${(faceParallaxY * 0.65).toFixed(2)})`}
                  >
                    {skinState.slots.slot_face_features.templateId !== 'none' && (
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
                    )}
                  </g>
                )}

                {isLayerShown('hairFront') && (
                  <g
                    id={`${dir}_slot_hair_front`}
                    data-slot="slot_hair_front"
                    opacity={layerOpacity.hairFront ?? 1}
                    transform={`translate(${(faceParallaxX * 0.3).toFixed(2)} ${(faceParallaxY * 0.45).toFixed(2)})`}
                  >
                    {skinState.slots.slot_hair_front.templateId !== 'none' && (
                      <g transform={`scale(${skinState.slots.slot_hair_front.scale.toFixed(4)})`}>
                        <use href="#tpl_hair_side_fringe_rear34" fill={skinState.slots.slot_hair_front.colorHex} />
                        {skinState.slots.slot_hair_front.patternId !== 'flat_matte' && (
                          <use href="#tpl_hair_side_fringe_rear34" fill={`url(#pat_${skinState.slots.slot_hair_front.patternId})`} />
                        )}
                        <use href="#tpl_hair_side_fringe_rear34" fill="url(#shade_iso_34)" />
                        <use href="#tpl_hair_side_fringe_rear34" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    )}
                  </g>
                )}

                {isLayerShown('hairBack') && (
                  <g
                    id={`${dir}_slot_hair_back`}
                    data-slot="slot_hair_back"
                    opacity={layerOpacity.hairBack ?? 1}
                    transform={`translate(${(faceParallaxX * 0.25).toFixed(2)} ${(-faceParallaxY * 0.22).toFixed(2)}) rotate(${(hairSpringLocalDeg * 0.45).toFixed(2)} 0 -55)`}
                    onClick={(e) => {
                      if (!onSelectSlot) return;
                      e.stopPropagation();
                      onSelectSlot('slot_hair_back');
                    }}
                  >
                    <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_back} isFront={false} ink={ink} sw={sw} />
                  </g>
                )}
              </>
            )}

            {isFront && (
              <>
                {isLayerShown('faceFeatures') && (
                  <g
                    id={`${dir}_slot_face_features`}
                    data-slot="slot_face_features"
                    opacity={layerOpacity.faceFeatures ?? 1}
                    transform={`translate(${faceParallaxX.toFixed(2)} ${faceParallaxY.toFixed(2)})`}
                    onClick={(e) => {
                      if (!onSelectSlot) return;
                      e.stopPropagation();
                      onSelectSlot('slot_face_features');
                    }}
                  >
                    <PureSvgMaskedPart slotConfig={skinState.slots.slot_face_features} isFront={true} ink={ink} sw={sw} />
                  </g>
                )}
                {isLayerShown('hairFront') && (
                  <g
                    id={`${dir}_slot_hair_front`}
                    data-slot="slot_hair_front"
                    opacity={layerOpacity.hairFront ?? 1}
                    transform={`translate(${(faceParallaxX * 0.55).toFixed(2)} ${(faceParallaxY * 0.42).toFixed(2)})`}
                    onClick={(e) => {
                      if (!onSelectSlot) return;
                      e.stopPropagation();
                      onSelectSlot('slot_hair_front');
                    }}
                  >
                    {/* Rule 3: Universal medium/long hair split — front side-locks drape OVER shoulders (Z17) in 03 SE / 04 SW while rear curtain stays at Z01 */}
                    {frontSideLocksHref && isLayerShown('hairBack') && (
                      <g
                        transform={`rotate(${(hairSpringLocalDeg * 0.3).toFixed(2)} 0 -30) scale(${skinState.slots.slot_hair_back.scale.toFixed(4)})`}
                      >
                        <use
                          href={frontSideLocksHref}
                          fill={skinState.slots.slot_hair_back.colorHex}
                        />
                        {skinState.slots.slot_hair_back.patternId !== 'flat_matte' && (
                          <use
                            href={frontSideLocksHref}
                            fill={`url(#pat_${skinState.slots.slot_hair_back.patternId})`}
                          />
                        )}
                        <use href={frontSideLocksHref} fill="url(#shade_iso_34)" />
                        <use
                          href={frontSideLocksHref}
                          fill="none"
                          stroke={ink}
                          strokeWidth={sw}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}
                    <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_front} isFront={true} ink={ink} sw={sw} />
                  </g>
                )}
              </>
            )}

            {/* Rule 2: Universal 3/4 Isometric Headwear Projection conforming to head yaw & pitch */}
            {isLayerShown('acc_hat') && (
              <g
                id={`${dir}_slot_headwear`}
                data-slot="slot_headwear"
                opacity={layerOpacity.acc_hat ?? 1}
                transform={`translate(${headwearIso.translateX.toFixed(2)} ${headwearIso.translateY.toFixed(2)}) rotate(${headwearIso.rotateDeg.toFixed(2)} 0 -68) translate(0 -68) scale(${headwearIso.scaleX.toFixed(4)} ${headwearIso.scaleY.toFixed(4)}) translate(0 68)`}
                onClick={(e) => {
                  if (!onSelectSlot) return;
                  e.stopPropagation();
                  onSelectSlot('slot_headwear');
                }}
              >
                <PureSvgMaskedPart slotConfig={skinState.slots.slot_headwear} isFront={isFront} ink={ink} sw={sw} />
              </g>
            )}
          </g>
        </g>
      );
    }

    return null;
  };

  // Render outer apron & satchel overlays right after the foreground leg (before the foreground arm)
  // so skirts/aprons drape cleanly over upper thighs while keeping the exact getZOrder body layering.
  const renderTorsoOverlays = () => (
    <g key="torso_outer_overlays">
      {isLayerShown('outer_apron') && (
        <g
          id={`${dir}_slot_apron_overlay`}
          data-slot="slot_apron_overlay"
          opacity={layerOpacity.outer_apron ?? 1}
          transform={boneMatrix(world.apronSpring)}
          onClick={(e) => {
            if (!onSelectSlot) return;
            e.stopPropagation();
            onSelectSlot('slot_apron_overlay');
          }}
        >
          <g transform={`translate(${(bodyYawShiftX * 0.45 + centerlineShiftX * 0.3 + garmentBellyShiftX).toFixed(2)} 0) scale(${(obliqueWidthScale * garmentBellyScaleX).toFixed(4)} ${hr.toFixed(4)})`}>
            <PureSvgMaskedPart slotConfig={skinState.slots.slot_apron_overlay} isFront={isFront} ink={ink} sw={sw} />
          </g>
        </g>
      )}

      {isLayerShown('acc_satchel') && (
        <g
          id={`${dir}_slot_bag_strap`}
          data-slot="slot_bag_strap"
          opacity={layerOpacity.acc_satchel ?? 1}
          transform={boneMatrix(world.chest_pivot)}
          onClick={(e) => {
            if (!onSelectSlot) return;
            e.stopPropagation();
            onSelectSlot('slot_bag_strap');
          }}
        >
          <g transform={`translate(${(bodyYawShiftX * 0.45).toFixed(2)} 0) scale(${obliqueWidthScale.toFixed(4)} ${hr.toFixed(4)})`}>
            <PureSvgMaskedPart slotConfig={skinState.slots.slot_bag_strap} isFront={isFront} ink={ink} sw={sw} />
          </g>
        </g>
      )}
    </g>
  );

  const lastLegIdx = Math.max(
    resolvedZOrder.lastIndexOf('leftLeg'),
    resolvedZOrder.lastIndexOf('rightLeg'),
  );

  // Rule 5: Global Held-Prop Clearance & Depth Priority (Layers 21 & 23) across ALL 4 orientations (NE, NW, SE, SW):
  // Always renders strictly above trouser, leg, torso, and apron layers (Z > Z09) so trays, mugs, cups, and books never clip,
  // and applies rear-view outward hip clearance offset in NE / NW so single-handed props remain cleanly visible outside the hip silhouette.
  const renderHeldPropsOverlay = () => {
    const showOffHandProp =
      isLayerShown('acc_gloves') && skinState.slots.slot_near_hand_prop.templateId !== 'none';
    const showMainProp =
      isLayerShown('acc_prop') && skinState.slots.slot_far_hand_prop.templateId !== 'none';
    if (!showOffHandProp && !showMainProp) return null;
    const rearMainOffsetX = !isFront
      ? getRearPropClearance(skinState.slots.slot_far_hand_prop.templateId).propOffsetX
      : 0;
    return (
      <g key="held_props_zlock" data-zlock="held-props">
        {showOffHandProp && (
          <g
            id={`${dir}_slot_near_hand_prop`}
            data-slot="slot_near_hand_prop"
            opacity={layerOpacity.acc_gloves ?? 1}
            transform={boneMatrix(world.farHand)}
            onClick={(e) => {
              if (!onSelectSlot) return;
              e.stopPropagation();
              onSelectSlot('slot_near_hand_prop');
            }}
          >
            <PureSvgMaskedPart
              slotConfig={skinState.slots.slot_near_hand_prop}
              isFront={isFront}
              ink={ink}
              sw={sw}
            />
          </g>
        )}
        {showMainProp && (
          <g
            id={`${dir}_slot_far_hand_prop`}
            data-slot="slot_far_hand_prop"
            opacity={layerOpacity.acc_prop ?? 1}
            transform={boneMatrix(world.prop_socket)}
            onClick={(e) => {
              if (!onSelectSlot) return;
              e.stopPropagation();
              onSelectSlot('slot_far_hand_prop');
            }}
          >
            <g transform={rearMainOffsetX !== 0 ? `translate(${rearMainOffsetX.toFixed(2)} 0)` : undefined}>
              <PureSvgMaskedPart
                slotConfig={skinState.slots.slot_far_hand_prop}
                isFront={isFront}
                ink={ink}
                sw={sw}
              />
            </g>
          </g>
        )}
      </g>
    );
  };

  return (
    <g
      id={`puppet_root_${dir}`}
      transform={meta.mirror ? 'scale(-1 1)' : undefined}
      filter={useStickerFilter ? 'url(#vector-sticker-cutout)' : undefined}
    >
      {/* Z01: In 03 SE / 04 SW, render 07 Hair Back curtain strictly BEHIND torso, shoulders, and garments */}
      {isFront && isLayerShown('hairBack') && hasRearHair && (
        <g
          id={`${dir}_slot_hair_back`}
          data-slot="slot_hair_back"
          opacity={layerOpacity.hairBack ?? 1}
          transform={`${boneMatrix(world.head_pivot)} scale(${effectiveHeadScale.toFixed(4)}) translate(${(-faceParallaxX * 0.35).toFixed(2)} ${(-faceParallaxY * 0.25).toFixed(2)}) rotate(${(hairSpringLocalDeg * 0.55).toFixed(2)} 0 -52)`}
          onClick={(e) => {
            if (!onSelectSlot) return;
            e.stopPropagation();
            onSelectSlot('slot_hair_back');
          }}
        >
          <PureSvgMaskedPart slotConfig={skinState.slots.slot_hair_back} isFront={true} ink={ink} sw={sw} />
        </g>
      )}

      {resolvedZOrder.map((partKey, idx) => (
        <React.Fragment key={`${partKey}_${idx}`}>
          {renderPartByZKey(partKey, idx)}
          {idx === lastLegIdx && renderTorsoOverlays()}
        </React.Fragment>
      ))}

      {renderHeldPropsOverlay()}
    </g>
  );
}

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
            strokeWidth={isToe ? 2.0 : 2.3}
            strokeDasharray={isProp ? '3 2.5' : undefined}
          />
        );
      })}

      <line
        x1={world.head_pivot.x}
        y1={world.head_pivot.y}
        x2={headTip.x}
        y2={headTip.y}
        stroke="#4FB1A5"
        strokeWidth="2.3"
      />

      {/* HEAD_CROWN (TOP Y = -210 -> 100u above head_pivot) reference marker */}
      <circle
        cx={world.head_pivot.x - Math.sin(world.head_pivot.rotation) * 96 * world.head_pivot.scaleY}
        cy={world.head_pivot.y - Math.cos(world.head_pivot.rotation) * 96 * world.head_pivot.scaleY}
        r="4.2"
        fill="#E87A3E"
        stroke="#F7F1E5"
        strokeWidth="1.8"
      />

      <g transform={`translate(${sock.x} ${sock.y}) rotate(${(sock.rotation * 180) / Math.PI})`}>
        <line x1="-7" y1="0" x2="7" y2="0" stroke="#FFD13B" strokeOpacity="0.9" strokeWidth="1.4" />
        <line x1="0" y1="-5" x2="0" y2="5" stroke="#FFD13B" strokeOpacity="0.9" strokeWidth="1.4" />
      </g>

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
            strokeOpacity="0.8"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        );
      })}

      {INTERACTIVE_NODES.map((node) => {
        const pos = getInteractiveNodeWorldPos(node, world);
        const key = `${dir}:${node.id}`;
        const isActive = activeDragKey === key;
        const isHovered = hoveredNodeKey === key;
        const baseR = node.isToePivot ? 3.8 : node.isPrimaryOrange ? 5.2 : 4.1;
        const r = isActive || isHovered ? baseR * 1.42 : baseR;

        return (
          <g
            key={node.id}
            transform={`translate(${pos.x} ${pos.y})`}
            onPointerDown={(e) => onNodePointerDown(e, dir, node)}
            onPointerEnter={() => onNodeHover(key)}
            onPointerLeave={() => onNodeHover(null)}
            className="cursor-grab active:cursor-grabbing"
          >
            <circle r="15" fill="transparent" />
            {(isActive || isHovered) && (
              <circle
                r={r * 1.95}
                fill={
                  node.isPropSocket
                    ? 'rgba(255,209,59,0.34)'
                    : node.isPrimaryOrange
                      ? 'rgba(232,122,62,0.34)'
                      : 'rgba(79,177,165,0.34)'
                }
              />
            )}
            <circle
              r={r}
              fill={node.isPrimaryOrange ? '#E87A3E' : '#111C1C'}
              stroke={
                node.isPrimaryOrange
                  ? '#F7F1E5'
                  : isActive
                    ? '#F7F1E5'
                    : node.isPropSocket
                      ? '#FFD13B'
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
    'wardrobe_top',
    'base_head',
    'acc_hat',
    'wardrobe_nearSleeve',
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
        fill={solved.invertedLimbs ? 'rgba(196,81,45,0.92)' : 'rgba(17,28,28,0.92)'}
        stroke={solved.invertedLimbs ? '#F4A690' : '#4FB1A5'}
        strokeWidth="1"
      />
      <text
        x="0"
        y="-228"
        fill="#F7F1E5"
        fontSize="8.5"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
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
              fill="rgba(17,28,28,0.92)"
              stroke="#4FB1A5"
              strokeWidth="1"
            />
            <text
              x={px}
              y={py}
              fill="#F7F1E5"
              fontSize="8.5"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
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
      <ellipse cx="0" cy="2.0" rx="46" ry="14.5" fill="rgba(5, 11, 11, 0.46)" />
      <ellipse
        cx="0"
        cy="0"
        rx="52"
        ry="16"
        fill="none"
        stroke={isFocused ? 'rgba(196, 81, 45, 0.9)' : 'rgba(79, 177, 165, 0.42)'}
        strokeWidth={isFocused ? 1.8 : 1.25}
      />
      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={strokeCol} strokeWidth="1.6" />
      <polygon points={`${ex},${ey} ${p1x},${p1y} ${p2x},${p2y}`} fill={strokeCol} />
    </g>
  );
}

export interface PuppetViewportProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  activeView: ActiveViewFilter;
  studioMode: StudioMode;
  showRig: boolean;
  showGhosts: boolean;
  debugDepth: boolean;
  useStickerFilter: boolean;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  animPreset: AnimPresetId;
  isPlaying: boolean;
  animSpeed: number;
  scrubTime: number | null;
  impulseTrigger: number;
  characterSkinState: CharacterSkinState;
  rigParams: ParametricRigConfig;
  postureParams: PostureRigConfig;
  layerOffsets: LayerOffsetsConfig;
  castPreset: CastPresetId;
  manualBoneAngles: Partial<Record<BoneId, number>>;
  onManualBoneAnglesChange: (
    updater: (prev: Partial<Record<BoneId, number>>) => Partial<Record<BoneId, number>>
  ) => void;
  onDragCommit?: () => void;
  hiddenSlots: Set<RenderSlotId>;
  soloSlots: Set<RenderSlotId>;
  layerOpacity: Record<RenderSlotId, number>;
  userLayerOrder: RenderSlotId[];
  useManualOrderOverride: boolean;
  onDragFeedback: (info: DragFeedbackInfo | null) => void;
  onSelectSlot: (slotId: BoneSlotId) => void;
  onAnimTimeSample?: (timeSec: number) => void;
}

export const PuppetViewport = React.memo(function PuppetViewport({
  svgRef,
  activeView,
  studioMode,
  showRig,
  showGhosts,
  debugDepth,
  useStickerFilter,
  zoom,
  onZoomChange,
  animPreset,
  isPlaying,
  animSpeed,
  scrubTime,
  impulseTrigger,
  characterSkinState,
  rigParams,
  postureParams,
  layerOffsets,
  castPreset,
  manualBoneAngles,
  onManualBoneAnglesChange,
  onDragCommit,
  hiddenSlots,
  soloSlots,
  layerOpacity,
  userLayerOrder,
  useManualOrderOverride,
  onDragFeedback,
  onSelectSlot,
  onAnimTimeSample,
}: PuppetViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 560 });
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredNodeKey, setHoveredNodeKey] = useState<string | null>(null);
  const [activeDragKey, setActiveDragKey] = useState<string | null>(null);

  // Local decoupled simulation clock & crossfade state (prevents parent App re-renders at 60-120Hz)
  const [simFrame, setSimFrame] = useState<{
    worldFront: Record<BoneId, WorldBoneTransform>;
    worldBack: Record<BoneId, WorldBoneTransform>;
    ghostFront: Record<BoneId, WorldBoneTransform> | null;
    ghostBack: Record<BoneId, WorldBoneTransform> | null;
    proceduralEulerFront: RigEulerGroups;
    proceduralEulerBack: RigEulerGroups;
    isSitting: boolean;
  }>(() => {
    const sf = createSpringStates();
    const sb = createSpringStates();
    const ef = evaluateAnimationPreset(animPreset, 0, 'FRONT_34', rigParams.legLength);
    const eb = evaluateAnimationPreset(animPreset, 0, 'BACK_34', rigParams.legLength);
    const eulerFront = studioMode === 'POSE_RIG' ? ZERO_EULER_GROUPS : ef.proceduralEuler;
    const eulerBack = studioMode === 'POSE_RIG' ? ZERO_EULER_GROUPS : eb.proceduralEuler;
    return {
      worldFront: solveSkeletonFK(
        'FRONT_34',
        studioMode === 'POSE_RIG' ? {} : ef.pose,
        manualBoneAngles,
        rigParams,
        postureParams,
        layerOffsets,
        sf,
        0.016,
        false,
        eulerFront
      ),
      worldBack: solveSkeletonFK(
        'BACK_34',
        studioMode === 'POSE_RIG' ? {} : eb.pose,
        manualBoneAngles,
        rigParams,
        postureParams,
        layerOffsets,
        sb,
        0.016,
        false,
        eulerBack,
        characterSkinState.slots.slot_far_hand_prop.templateId
      ),
      ghostFront: null,
      ghostBack: null,
      proceduralEulerFront: eulerFront,
      proceduralEulerBack: eulerBack,
      isSitting: ef.isSitting,
    };
  });

  // Simulation mutable refs
  const springsFrontRef = useRef(createSpringStates());
  const springsBackRef = useRef(createSpringStates());
  const animTimeRef = useRef<number>(0);
  const lastSampleReportRef = useRef<number>(0);
  const prevPresetRef = useRef<AnimPresetId>(animPreset);
  const transitionRef = useRef<{
    fromFront: Partial<Record<BoneId, LocalBonePose>>;
    fromBack: Partial<Record<BoneId, LocalBonePose>>;
    fromEulerFront: RigEulerGroups;
    fromEulerBack: RigEulerGroups;
    elapsed: number;
    duration: number;
  } | null>(null);

  const primaryHeldPropId = characterSkinState.slots.slot_far_hand_prop.templateId;

  // Sync latest config into a ref so rAF loop stays single-mounted & buttery smooth
  const configRef = useRef({
    studioMode,
    animPreset,
    isPlaying,
    animSpeed,
    scrubTime,
    showGhosts,
    rigParams,
    postureParams,
    layerOffsets,
    manualBoneAngles,
    primaryHeldPropId,
    onAnimTimeSample,
  });
  configRef.current = {
    studioMode,
    animPreset,
    isPlaying,
    animSpeed,
    scrubTime,
    showGhosts,
    rigParams,
    postureParams,
    layerOffsets,
    manualBoneAngles,
    primaryHeldPropId,
    onAnimTimeSample,
  };

  // Smooth 220ms animation crossfade whenever preset changes
  useEffect(() => {
    if (prevPresetRef.current !== animPreset) {
      const oldPreset = prevPresetRef.current;
      const t = animTimeRef.current;
      const legScale = configRef.current.rigParams.legLength;
      const prevFront = evaluateAnimationPreset(oldPreset, t, 'FRONT_34', legScale);
      const prevBack = evaluateAnimationPreset(oldPreset, t, 'BACK_34', legScale);
      transitionRef.current = {
        fromFront: prevFront.pose,
        fromBack: prevBack.pose,
        fromEulerFront: prevFront.proceduralEuler,
        fromEulerBack: prevBack.proceduralEuler,
        elapsed: 0,
        duration: 0.22,
      };
      prevPresetRef.current = animPreset;
    }
  }, [animPreset]);

  // Apply scrub time immediately when user scrubs the timeline
  useEffect(() => {
    if (scrubTime !== null) {
      animTimeRef.current = scrubTime;
    }
  }, [scrubTime]);

  // Apply interactive spring bounce impulse when triggered from UI
  useEffect(() => {
    if (impulseTrigger > 0) {
      applySpringImpulse(springsFrontRef.current, 5.2);
      applySpringImpulse(springsBackRef.current, 5.2);
    }
  }, [impulseTrigger]);

  // Reset pan when view filter changes
  useEffect(() => {
    setPanOffset({ x: 0, y: 0 });
  }, [activeView]);

  // Viewport ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      setViewportSize({
        w: Math.max(320, Math.floor(rect.width)),
        h: Math.max(280, Math.floor(rect.height)),
      });
    };
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    syncSize();
    return () => ro.disconnect();
  }, []);

  // Deterministic fixed-substep rAF simulation loop (decoupled from parent UI tree)
  useEffect(() => {
    let rafId = 0;
    let lastTs = 0;

    const tick = (ts: number) => {
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      const dt = clamp(rawDt, 0.001, 0.05);

      const cfg = configRef.current;
      const shouldAdvanceClock =
        cfg.scrubTime === null && cfg.isPlaying && cfg.studioMode !== 'POSE_RIG';
      if (shouldAdvanceClock) {
        animTimeRef.current += dt * cfg.animSpeed;
      }

      const t = cfg.scrubTime !== null ? cfg.scrubTime : animTimeRef.current;
      const evalFront = evaluateAnimationPreset(
        cfg.animPreset,
        t,
        'FRONT_34',
        cfg.rigParams.legLength
      );
      const evalBack = evaluateAnimationPreset(
        cfg.animPreset,
        t,
        'BACK_34',
        cfg.rigParams.legLength
      );

      let poseFront = cfg.studioMode === 'POSE_RIG' ? {} : evalFront.pose;
      let poseBack = cfg.studioMode === 'POSE_RIG' ? {} : evalBack.pose;
      let proceduralEulerFront =
        cfg.studioMode === 'POSE_RIG' ? ZERO_EULER_GROUPS : evalFront.proceduralEuler;
      let proceduralEulerBack =
        cfg.studioMode === 'POSE_RIG' ? ZERO_EULER_GROUPS : evalBack.proceduralEuler;

      if (transitionRef.current && cfg.studioMode !== 'POSE_RIG') {
        transitionRef.current.elapsed += dt;
        const alpha = transitionRef.current.elapsed / transitionRef.current.duration;
        if (alpha >= 1) {
          transitionRef.current = null;
        } else {
          poseFront = blendPoses(transitionRef.current.fromFront, poseFront, alpha);
          poseBack = blendPoses(transitionRef.current.fromBack, poseBack, alpha);
          proceduralEulerFront = blendEulerGroups(
            transitionRef.current.fromEulerFront,
            proceduralEulerFront,
            alpha
          );
          proceduralEulerBack = blendEulerGroups(
            transitionRef.current.fromEulerBack,
            proceduralEulerBack,
            alpha
          );
        }
      }

      // Always step spring physics cleanly with real dt so impulses and drags settle smoothly even when paused!
      const worldFront = solveSkeletonFK(
        'FRONT_34',
        poseFront,
        cfg.manualBoneAngles,
        cfg.rigParams,
        cfg.postureParams,
        cfg.layerOffsets,
        springsFrontRef.current,
        dt,
        true,
        proceduralEulerFront
      );
      const worldBack = solveSkeletonFK(
        'BACK_34',
        poseBack,
        cfg.manualBoneAngles,
        cfg.rigParams,
        cfg.postureParams,
        cfg.layerOffsets,
        springsBackRef.current,
        dt,
        true,
        proceduralEulerBack,
        cfg.primaryHeldPropId
      );

      let ghostFront: Record<BoneId, WorldBoneTransform> | null = null;
      let ghostBack: Record<BoneId, WorldBoneTransform> | null = null;
      if (cfg.showGhosts) {
        const gEvalFront =
          cfg.studioMode === 'ANIMATE'
            ? evaluateAnimationPreset(cfg.animPreset, t - 0.14, 'FRONT_34', cfg.rigParams.legLength)
            : null;
        const gEvalBack =
          cfg.studioMode === 'ANIMATE'
            ? evaluateAnimationPreset(cfg.animPreset, t - 0.14, 'BACK_34', cfg.rigParams.legLength)
            : null;
        ghostFront = solveSkeletonFK(
          'FRONT_34',
          gEvalFront ? gEvalFront.pose : {},
          cfg.manualBoneAngles,
          cfg.rigParams,
          cfg.postureParams,
          cfg.layerOffsets,
          createSpringStates(),
          0.016,
          false,
          gEvalFront ? gEvalFront.proceduralEuler : ZERO_EULER_GROUPS
        );
        ghostBack = solveSkeletonFK(
          'BACK_34',
          gEvalBack ? gEvalBack.pose : {},
          cfg.manualBoneAngles,
          cfg.rigParams,
          cfg.postureParams,
          cfg.layerOffsets,
          createSpringStates(),
          0.016,
          false,
          gEvalBack ? gEvalBack.proceduralEuler : ZERO_EULER_GROUPS,
          cfg.primaryHeldPropId
        );
      }

      setSimFrame({
        worldFront,
        worldBack,
        ghostFront,
        ghostBack,
        proceduralEulerFront,
        proceduralEulerBack,
        isSitting: evalFront.isSitting && cfg.studioMode !== 'POSE_RIG',
      });

      // Report throttled timeline position (12Hz) so timeline scrubber moves smoothly without spamming React state
      if (cfg.onAnimTimeSample && shouldAdvanceClock && ts - lastSampleReportRef.current > 80) {
        lastSampleReportRef.current = ts;
        cfg.onAnimTimeSample(animTimeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Compute responsive stage layout (switches to a crisp 2x2 grid on narrow mobile viewports)
  const cw = viewportSize.w;
  const ch = viewportSize.h;
  const visibleDirs: Direction4[] = activeView === 'ALL' ? DIRECTIONS : [activeView];
  const isGrid2x2 = activeView === 'ALL' && cw < 560;

  const baseScale = isGrid2x2
    ? Math.min((cw * 0.5) / 215, (ch * 0.5) / 298) * zoom
    : activeView === 'ALL'
      ? Math.min(cw / 710, ch / 298) * zoom
      : Math.min(cw / 260, ch / 302) * zoom;

  const estPuppetTopH = 210 * baseScale;
  const floorY = Math.round(ch * 0.53 + estPuppetTopH * 0.46) + panOffset.y;
  const crownOffsetY =
    (110 - (rigParams.neckSink ?? 0) + 100 * rigParams.headHeight * characterSkinState.headScale) *
    baseScale;
  const top21Y = floorY - crownOffsetY;
  const seatY = floorY - 16 * baseScale;

  const gridRow0FloorY = Math.round(ch * 0.445) + panOffset.y;
  const gridRow1FloorY = Math.round(ch * 0.925) + panOffset.y;

  const renderedViewsRef = useRef<RenderedViewSlot[]>([]);
  const computedViews: RenderedViewSlot[] = visibleDirs.map((dir, idx) => {
    let cx: number;
    let fy: number;
    if (isGrid2x2) {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      cx = (col === 0 ? cw * 0.26 : cw * 0.74) + panOffset.x;
      fy = row === 0 ? gridRow0FloorY : gridRow1FloorY;
    } else {
      const padX = Math.max(72, cw * 0.125);
      cx =
        (visibleDirs.length === 1
          ? cw * 0.5
          : padX + ((cw - padX * 2) * idx) / (visibleDirs.length - 1)) + panOffset.x;
      fy = floorY;
    }
    const meta = DIRECTION_META[dir];
    const world = meta.orientation === 'FRONT_34' ? simFrame.worldFront : simFrame.worldBack;
    return {
      dir,
      cx,
      floorY: fy,
      scale: baseScale,
      mirror: meta.mirror ? -1 : 1,
      world,
    };
  });
  renderedViewsRef.current = computedViews;

  // Datum label alignment: consistently left-aligned along the drafting margin so labels never collide with hats or seated legs
  const datumLabelX = 22;
  const datumTextAnchor: 'middle' | 'start' = 'start';
  const crownLabelText = `Crown Datum · ${(2.1 * rigParams.headHeight).toFixed(2)}H`;
  const seatLabelText = 'Seat Datum (Floor Sit)';
  const floorLabelText = 'Floor Datum (Y = 0.0H)';

  // Pointer coordinate helper using accurate SVG CTM inverse
  const getSvgCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return { x: transformed.x, y: transformed.y };
    }
    const rect = svg.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  // Drag sessions: either joint FK/IK drag OR background stage pan
  const dragSessionRef = useRef<
    | { type: 'JOINT'; dir: Direction4; node: DraggableNodeSpec }
    | { type: 'PAN'; startClientX: number; startClientY: number; origPanX: number; origPanY: number }
    | null
  >(null);

  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    dir: Direction4,
    node: DraggableNodeSpec
  ) => {
    if (!showRig && studioMode !== 'POSE_RIG') return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragSessionRef.current = { type: 'JOINT', dir, node };
    const isIkNode =
      node.id === 'wristL' || node.id === 'wristR' || node.id === 'ankleL' || node.id === 'ankleR';
    const currentDeg = Math.round(((manualBoneAngles[node.targetRotateBone] ?? 0) * 180) / Math.PI);
    const key = `${dir}:${node.id}`;
    setActiveDragKey(key);
    onDragFeedback({
      key,
      label: isIkNode ? `${node.label}` : node.label,
      boneId: node.targetRotateBone,
      angleDeg: currentDeg,
      isIk: isIkNode,
    });
  };

  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // Allow panning when dragging empty canvas background
    if (e.button === 0 || e.button === 1) {
      svgRef.current?.setPointerCapture(e.pointerId);
      dragSessionRef.current = {
        type: 'PAN',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: panOffset.x,
        origPanY: panOffset.y,
      };
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const session = dragSessionRef.current;
    if (!session || !svgRef.current) return;

    if (session.type === 'PAN') {
      const dx = e.clientX - session.startClientX;
      const dy = e.clientY - session.startClientY;
      setPanOffset({
        x: clamp(session.origPanX + dx, -360, 360),
        y: clamp(session.origPanY + dy, -220, 220),
      });
      return;
    }

    const { dir, node } = session;
    const view = renderedViewsRef.current.find((v) => v.dir === dir);
    if (!view) return;

    const { x, y } = getSvgCoords(e.clientX, e.clientY);
    const lx = (x - view.cx) / (view.scale * view.mirror);
    const ly = (y - view.floorY) / view.scale;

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
      const solvedIk = solveTwoBoneIkChain(
        chain.root,
        chain.mid,
        lx,
        ly,
        view.world,
        rigParams,
        chain.bendSign
      );
      if (!solvedIk) return;

      onManualBoneAnglesChange((prev) => ({
        ...prev,
        [chain.root]: solvedIk.rootLocalManual,
        [chain.mid]: solvedIk.midLocalManual,
      }));
      onDragFeedback({
        key: `${dir}:${node.id}`,
        label: node.label,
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
    localManual = normalizeAngleRad(localManual);

    const minRad = ((rotBoneDef.minDeg ?? -120) * Math.PI) / 180;
    const maxRad = ((rotBoneDef.maxDeg ?? 120) * Math.PI) / 180;
    const clamped = clamp(localManual, minRad, maxRad);

    onManualBoneAnglesChange((prev) => ({ ...prev, [node.targetRotateBone]: clamped }));
    onDragFeedback({
      key: `${dir}:${node.id}`,
      label: node.label,
      boneId: node.targetRotateBone,
      angleDeg: Math.round((clamped * 180) / Math.PI),
    });
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const session = dragSessionRef.current;
    if (session) {
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
      if (session.type === 'JOINT') {
        onDragCommit?.();
      }
      dragSessionRef.current = null;
      setActiveDragKey(null);
      onDragFeedback(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      onZoomChange(clamp(+(zoom + delta).toFixed(2), 0.65, 2.2));
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="puppet-stage-container"
      className="flex-1 min-h-0 relative bg-[#111C1C] overflow-hidden"
    >
      <svg
        ref={svgRef}
        data-testid="puppet-stage-svg"
        viewBox={`0 0 ${cw} ${ch}`}
        shapeRendering="geometricPrecision"
        strokeLinecap="round"
        strokeLinejoin="round"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
      >
        <StudioSvgDefs
          inkHex={characterSkinState.inkHex}
          inkWidth={characterSkinState.inkWidth}
        />

        <rect width={cw} height={ch} fill="#111C1C" />
        <rect width={cw} height={ch} fill="url(#draft_grid_major)" />

        {isGrid2x2 ? (
          /* Subtle per-row floor datums for 2x2 mobile grid */
          <g>
            <line
              x1="14"
              y1={gridRow0FloorY}
              x2={cw - 14}
              y2={gridRow0FloorY}
              stroke="#4FB1A5"
              strokeOpacity="0.28"
              strokeDasharray="6 5"
              strokeWidth="1"
            />
            <line
              x1="14"
              y1={gridRow1FloorY}
              x2={cw - 14}
              y2={gridRow1FloorY}
              stroke="#4FB1A5"
              strokeOpacity="0.36"
              strokeDasharray="6 5"
              strokeWidth="1.15"
            />
            <line
              x1={cw * 0.5}
              y1="14"
              x2={cw * 0.5}
              y2={ch - 14}
              stroke="#4FB1A5"
              strokeOpacity="0.12"
              strokeWidth="1"
            />
          </g>
        ) : (
          <>
            {/* 2.1H Crown Datum */}
            <line
              x1="18"
              y1={top21Y}
              x2={cw - 18}
              y2={top21Y}
              stroke="#4FB1A5"
              strokeOpacity="0.22"
              strokeDasharray="4 6"
              strokeWidth="1"
            />
            <rect
              x={datumLabelX - 5}
              y={top21Y - 17}
              width={132}
              height={14}
              rx={3}
              fill="#111C1C"
              fillOpacity="0.86"
            />
            <text
              x={datumLabelX}
              y={top21Y - 7}
              fill="#4FB1A5"
              fillOpacity="0.78"
              fontSize="9.5"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
              fontWeight="500"
              textAnchor={datumTextAnchor}
            >
              {crownLabelText}
            </text>

            {/* Chair Seat Datum when Sitting */}
            {simFrame.isSitting && (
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
                <rect
                  x={datumLabelX - 5}
                  y={seatY - 17}
                  width={164}
                  height={14}
                  rx={3}
                  fill="#111C1C"
                  fillOpacity="0.88"
                />
                <text
                  x={datumLabelX}
                  y={seatY - 7}
                  fill="#F5D293"
                  fillOpacity="0.92"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                  fontWeight="500"
                  textAnchor={datumTextAnchor}
                >
                  {seatLabelText}
                </text>
              </g>
            )}

            {/* Shared Floor Datum */}
            <line
              x1="18"
              y1={floorY}
              x2={cw - 18}
              y2={floorY}
              stroke="#4FB1A5"
              strokeOpacity="0.42"
              strokeDasharray="7 5"
              strokeWidth="1.25"
            />
            <rect
              x={datumLabelX - 5}
              y={floorY + 3}
              width={140}
              height={14}
              rx={3}
              fill="#111C1C"
              fillOpacity="0.86"
            />
            <text
              x={datumLabelX}
              y={floorY + 13}
              fill="#F7F1E5"
              fillOpacity="0.72"
              fontSize="9.5"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
              fontWeight="500"
              textAnchor={datumTextAnchor}
            >
              {floorLabelText}
            </text>
          </>
        )}

        {/* Isometric Turnaround Puppets */}
        {computedViews.map(({ dir, cx, floorY: fy, scale, world }) => {
          const meta = DIRECTION_META[dir];
          const solved = solveDynamicDepthOrder(dir, userLayerOrder, useManualOrderOverride);
          const gWorld = meta.orientation === 'FRONT_34' ? simFrame.ghostFront : simFrame.ghostBack;

          return (
            <g key={dir} transform={`translate(${cx} ${fy}) scale(${scale})`}>
              <PureSvgPedestalRing direction={dir} isFocused={activeView === dir} />

              {showGhosts && gWorld && (
                <g opacity="0.25">
                  <PureSvgPuppetView
                    dir={dir}
                    world={gWorld}
                    skinState={characterSkinState}
                    rigParams={rigParams}
                    postureParams={postureParams}
                    proceduralEuler={
                      meta.orientation === 'FRONT_34'
                        ? simFrame.proceduralEulerFront
                        : simFrame.proceduralEulerBack
                    }
                    layerOffsets={layerOffsets}
                    castPreset={castPreset}
                    hiddenSlots={new Set()}
                    soloSlots={new Set()}
                    layerOpacity={layerOpacity}
                    useStickerFilter={false}
                  />
                </g>
              )}

              <PureSvgPuppetView
                dir={dir}
                world={world}
                skinState={characterSkinState}
                rigParams={rigParams}
                postureParams={postureParams}
                proceduralEuler={
                  meta.orientation === 'FRONT_34'
                    ? simFrame.proceduralEulerFront
                    : simFrame.proceduralEulerBack
                }
                layerOffsets={layerOffsets}
                castPreset={castPreset}
                hiddenSlots={hiddenSlots}
                soloSlots={soloSlots}
                layerOpacity={layerOpacity}
                useStickerFilter={useStickerFilter}
                onSelectSlot={studioMode === 'CHARACTER' ? onSelectSlot : undefined}
              />

              {(showRig || studioMode === 'POSE_RIG') && (
                <PureSvgSkeletonOverlay
                  dir={dir}
                  world={world}
                  hoveredNodeKey={hoveredNodeKey}
                  activeDragKey={activeDragKey}
                  onNodePointerDown={handleNodePointerDown}
                  onNodeHover={setHoveredNodeKey}
                />
              )}

              {debugDepth && (
                <PureSvgDebugDepth
                  dir={dir}
                  world={world}
                  solved={solved}
                  hiddenSlots={hiddenSlots}
                />
              )}

              <text
                x="0"
                y={(isGrid2x2 ? 27 : 31) / scale}
                fill="#F7F1E5"
                fontSize={(isGrid2x2 ? 10.5 : 11) / scale}
                fontFamily="JetBrains Mono, ui-monospace, monospace"
                fontWeight="600"
                textAnchor="middle"
              >
                {meta.code}
              </text>
              {!isGrid2x2 && (
                <text
                  x="0"
                  y={44 / scale}
                  fill={meta.mirror ? '#E87A3E' : '#4FB1A5'}
                  fillOpacity="0.82"
                  fontSize={9 / scale}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="500"
                  textAnchor="middle"
                >
                  {meta.subtitle}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Subtle pan reset chip when user panned off-center */}
      {(Math.abs(panOffset.x) > 8 || Math.abs(panOffset.y) > 8) && (
        <button
          type="button"
          onClick={() => setPanOffset({ x: 0, y: 0 })}
          className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-md bg-[#162424]/95 border border-[#4FB1A5]/40 text-xs font-medium text-[#F7F1E5] hover:bg-[#1E3131] transition-colors shadow-sm"
        >
          Center Stage
        </button>
      )}
    </div>
  );
});
