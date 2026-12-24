import { useCallback, useMemo, useState } from 'react';
import {
  BODY_ARCHETYPE_BY_ID,
  CAST_PRESETS,
  DEFAULT_PHYSICS,
  DEFAULT_POSE,
  DEFAULT_PRESET,
  DEFAULT_PROPORTIONS,
  RIG_VERSION,
  UNCLAD_WARDROBE,
} from '../../puppetEngine/constants';
import { generateRandomCharacterLook } from '../../puppetEngine/wardrobeRandomizer';
import {
  clampExpressionConfig,
  cloneExpressionConfig,
  DEFAULT_EXPRESSION,
  EXPRESSION_PRESET_BY_ID,
  mapFaceStyleToExpressionPreset,
} from '../../puppetEngine/expressionEngine';
import { playStudioSfx } from '../../shell';
import type { PersistedStudioData } from '../../puppetEngine/storage';
import type {
  AnimPresetId,
  BodyArchetypeId,
  CapsulePhysicsConfig,
  CapsulePoseConfig,
  CapsuleProportionsConfig,
  CapsuleRigPreset,
  CapsuleWardrobeConfig,
  CapturedPoseKeyframe,
  ExpressionConfig,
  ExpressionPresetId,
  MannequinFinishId,
  StudioUndoSnapshot,
} from '../../puppetEngine/types';

export interface UseRigStateOptions {
  initialData: PersistedStudioData | null;
  animPreset: AnimPresetId;
  onSetAnimPreset: (preset: AnimPresetId) => void;
  onTriggerImpulse: () => void;
  onFocusTechnicalRig: () => void;
  pushToast: (msg: string) => void;
}

export function isPoseModified(pose: CapsulePoseConfig): boolean {
  return (
    Math.abs(pose.headLookX - DEFAULT_POSE.headLookX) > 0.01 ||
    Math.abs(pose.headLookY - DEFAULT_POSE.headLookY) > 0.01 ||
    Math.abs(pose.headTilt - DEFAULT_POSE.headTilt) > 0.1 ||
    Math.abs(pose.bodyRoll - DEFAULT_POSE.bodyRoll) > 0.1 ||
    Math.abs(pose.bodyPitch - DEFAULT_POSE.bodyPitch) > 0.1 ||
    Math.abs(pose.armSwing - DEFAULT_POSE.armSwing) > 0.1 ||
    Math.abs(pose.armReach - DEFAULT_POSE.armReach) > 0.1
  );
}

export function useRigState({
  initialData,
  animPreset,
  onSetAnimPreset,
  onTriggerImpulse,
  onFocusTechnicalRig,
  pushToast,
}: UseRigStateOptions) {
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialData ? null : DEFAULT_PRESET.id
  );
  const [finish, setFinish] = useState<MannequinFinishId>(
    initialData?.finish ?? DEFAULT_PRESET.finish
  );
  const [proportions, setProportions] = useState<CapsuleProportionsConfig>(
    initialData?.proportions ?? DEFAULT_PRESET.proportions
  );
  const [wardrobe, setWardrobe] = useState<CapsuleWardrobeConfig>(
    initialData?.wardrobe ?? DEFAULT_PRESET.wardrobe
  );
  const [physics, setPhysics] = useState<CapsulePhysicsConfig>(
    initialData?.physics ?? DEFAULT_PRESET.physics
  );
  const [pose, setPose] = useState<CapsulePoseConfig>(
    initialData?.pose ?? DEFAULT_PRESET.pose
  );
  const [expression, setExpression] = useState<ExpressionConfig>(
    initialData?.expression
      ? clampExpressionConfig(initialData.expression)
      : cloneExpressionConfig(DEFAULT_EXPRESSION)
  );
  const [capturedKeyframes, setCapturedKeyframes] = useState<CapturedPoseKeyframe[]>(
    initialData?.capturedKeyframes ?? []
  );
  const [customPresets, setCustomPresets] = useState<CapsuleRigPreset[]>(
    initialData?.customPresets ?? []
  );

  const [undoStack, setUndoStack] = useState<StudioUndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioUndoSnapshot[]>([]);

  const activePresetMeta = useMemo(() => {
    const all = [...CAST_PRESETS, ...customPresets];
    return all.find((p) => p.id === activePresetId) ?? null;
  }, [activePresetId, customPresets]);

  const currentRigPreset = useMemo<CapsuleRigPreset>(
    () => ({
      rigVersion: RIG_VERSION,
      id: activePresetMeta?.id ?? 'custom_capsule',
      label: activePresetMeta?.label ?? 'Custom Style 4 Capsule',
      subtitle: activePresetMeta?.subtitle ?? 'Style 4 Felted Wool Capsule',
      role: activePresetMeta?.role ?? 'custom',
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
      expression,
    }),
    [activePresetMeta, finish, proportions, wardrobe, physics, pose, expression]
  );

  const currentSnapshot = useCallback(
    (): StudioUndoSnapshot => ({
      finish,
      proportions,
      wardrobe,
      physics,
      pose,
      expression,
    }),
    [finish, proportions, wardrobe, physics, pose, expression]
  );

  const pushUndoCheckpoint = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-29), currentSnapshot()]);
    setRedoStack([]);
  }, [currentSnapshot]);

  const applySnapshot = useCallback((snap: StudioUndoSnapshot) => {
    setFinish(snap.finish);
    setProportions(snap.proportions);
    setWardrobe(snap.wardrobe);
    setPhysics(snap.physics);
    setPose(snap.pose);
    if (snap.expression) {
      setExpression(clampExpressionConfig(snap.expression));
    }
    setActivePresetId(null);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const target = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-29), currentSnapshot()]);
    setUndoStack((prev) => prev.slice(0, -1));
    applySnapshot(target);
    playStudioSfx('undo_soft', 1.0);
    pushToast('Undid last change');
  }, [undoStack, applySnapshot, currentSnapshot, pushToast]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const target = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-29), currentSnapshot()]);
    setRedoStack((prev) => prev.slice(0, -1));
    applySnapshot(target);
    playStudioSfx('undo_soft', 1.12);
    pushToast('Redid change');
  }, [redoStack, applySnapshot, currentSnapshot, pushToast]);

  const handleUpdateWardrobe = useCallback(
    (patch: Partial<CapsuleWardrobeConfig>) => {
      pushUndoCheckpoint();
      setActivePresetId(null);
      setWardrobe((prev) => ({ ...prev, ...patch }));
      if (patch.faceStyle && patch.faceStyle !== 'none') {
        const mappedPresetId = mapFaceStyleToExpressionPreset(patch.faceStyle);
        const mapped = EXPRESSION_PRESET_BY_ID[mappedPresetId];
        if (mapped) {
          setExpression((prev) =>
            prev.liveFaceEnabled
              ? cloneExpressionConfig(mapped.config)
              : prev
          );
        }
      }
    },
    [pushUndoCheckpoint]
  );

  const handleSelectBodyArchetype = useCallback(
    (id: BodyArchetypeId) => {
      const def = BODY_ARCHETYPE_BY_ID[id];
      if (!def) return;
      pushUndoCheckpoint();
      setActivePresetId(null);
      setWardrobe((prev) => ({ ...prev, bodyArchetype: id }));
      setProportions({ ...def.proportions });
      onTriggerImpulse();
      pushToast(`Applied "${def.label}" body archetype`);
    },
    [onTriggerImpulse, pushUndoCheckpoint, pushToast]
  );

  const handleUpdateProportions = useCallback((patch: Partial<CapsuleProportionsConfig>) => {
    setActivePresetId(null);
    setProportions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePose = useCallback((patch: Partial<CapsulePoseConfig>) => {
    setPose((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdatePhysics = useCallback((patch: Partial<CapsulePhysicsConfig>) => {
    setPhysics((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectFinish = useCallback(
    (nextFinish: MannequinFinishId) => {
      pushUndoCheckpoint();
      setFinish(nextFinish);
    },
    [pushUndoCheckpoint]
  );

  const handleSelectExpressionPreset = useCallback(
    (presetId: ExpressionPresetId) => {
      const def = EXPRESSION_PRESET_BY_ID[presetId];
      if (!def) return;
      pushUndoCheckpoint();
      setExpression(cloneExpressionConfig(def.config));
      onTriggerImpulse();
      playStudioSfx('switch_mode', 1.06);
      pushToast(`Expression: ${def.label}`);
    },
    [onTriggerImpulse, pushToast, pushUndoCheckpoint]
  );

  const handleUpdateExpression = useCallback((patch: Partial<ExpressionConfig>) => {
    setExpression((prev) =>
      clampExpressionConfig({
        ...prev,
        ...patch,
        presetId: patch.presetId ?? 'custom',
      })
    );
  }, []);

  const handleResetExpression = useCallback(() => {
    pushUndoCheckpoint();
    setExpression(cloneExpressionConfig(DEFAULT_EXPRESSION));
    playStudioSfx('undo_soft', 1.05);
    pushToast('Reset expression to Cozy Neutral');
  }, [pushToast, pushUndoCheckpoint]);

  const handleApplyPreset = useCallback(
    (preset: CapsuleRigPreset) => {
      pushUndoCheckpoint();
      setActivePresetId(preset.id);
      setFinish(preset.finish);
      setProportions({ ...DEFAULT_PROPORTIONS, ...preset.proportions });
      setWardrobe({ ...UNCLAD_WARDROBE, ...preset.wardrobe });
      setPhysics({ ...DEFAULT_PHYSICS, ...preset.physics });
      setPose({ ...DEFAULT_POSE, ...preset.pose });
      if (preset.expression) {
        setExpression(clampExpressionConfig(preset.expression));
      } else {
        const mappedId = mapFaceStyleToExpressionPreset(preset.wardrobe.faceStyle);
        setExpression(
          cloneExpressionConfig(
            EXPRESSION_PRESET_BY_ID[mappedId]?.config ?? DEFAULT_EXPRESSION
          )
        );
      }
      onTriggerImpulse();
      pushToast(`Applied "${preset.label}"`);
    },
    [onTriggerImpulse, pushUndoCheckpoint, pushToast]
  );

  const handleStripAll = useCallback(() => {
    pushUndoCheckpoint();
    setActivePresetId(null);
    setWardrobe((prev) => ({
      ...UNCLAD_WARDROBE,
      colorMedium: prev.colorMedium,
      woolBaseHex: prev.woolBaseHex,
      feetTintHex: prev.feetTintHex,
      inkHex: prev.inkHex,
      inkWidth: prev.inkWidth,
    }));
    onTriggerImpulse();
    pushToast('Stripped wardrobe to blank felted wool capsule');
  }, [onTriggerImpulse, pushUndoCheckpoint, pushToast]);

  const handleRandomizeLook = useCallback(() => {
    pushUndoCheckpoint();
    const result = generateRandomCharacterLook({
      preserveMedium: wardrobe.colorMedium,
      inkWidth: wardrobe.inkWidth,
    });
    setActivePresetId(null);
    setProportions(result.proportions);
    setWardrobe(result.wardrobe);
    const mappedId = mapFaceStyleToExpressionPreset(result.wardrobe.faceStyle);
    setExpression(
      cloneExpressionConfig(
        EXPRESSION_PRESET_BY_ID[mappedId]?.config ?? DEFAULT_EXPRESSION
      )
    );
    onTriggerImpulse();
    playStudioSfx('snap_capture', 1.05);
    pushToast('Randomized character look');
  }, [onTriggerImpulse, pushToast, pushUndoCheckpoint, wardrobe.colorMedium, wardrobe.inkWidth]);

  const handleResetProportions = useCallback(() => {
    pushUndoCheckpoint();
    setProportions(DEFAULT_PROPORTIONS);
    setWardrobe((prev) => ({ ...prev, bodyArchetype: 'classic_bean' }));
    pushToast('Reset to Classic Bean proportions');
  }, [pushUndoCheckpoint, pushToast]);

  const handleResetPose = useCallback(() => {
    pushUndoCheckpoint();
    setPose(DEFAULT_POSE);
    pushToast('Centered 2.5D pose');
  }, [pushUndoCheckpoint, pushToast]);

  const handleSaveCustomPreset = useCallback(
    (name: string) => {
      const nextPreset: CapsuleRigPreset = {
        rigVersion: RIG_VERSION,
        id: `custom_${Date.now()}`,
        label: name,
        subtitle: 'Saved custom capsule',
        role: 'custom',
        isCustom: true,
        finish,
        proportions: { ...proportions },
        wardrobe: { ...wardrobe },
        physics: { ...physics },
        pose: { ...pose },
        expression: cloneExpressionConfig(expression),
      };
      setCustomPresets((prev) => [...prev, nextPreset]);
      setActivePresetId(nextPreset.id);
      playStudioSfx('snap_capture', 1.0);
      pushToast(`Saved "${name}" to Cast Presets`);
    },
    [finish, proportions, wardrobe, physics, pose, expression, pushToast]
  );

  const handleDeleteCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePresetId === id) setActivePresetId(null);
      pushToast('Removed custom preset');
    },
    [activePresetId, pushToast]
  );

  const handleCaptureKeyframe = useCallback(
    (customName?: string) => {
      const idx = capturedKeyframes.length + 1;
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nextKf: CapturedPoseKeyframe = {
        id: `kf_${Date.now()}`,
        name: customName || `Pose ${idx} (${animPreset})`,
        capturedAt: stamp,
        animPreset,
        pose: { ...pose },
        expression: cloneExpressionConfig(expression),
      };
      setCapturedKeyframes((prev) => [...prev, nextKf]);
      playStudioSfx('snap_capture', 1.05);
      pushToast(`Captured "${nextKf.name}"`);
    },
    [capturedKeyframes.length, animPreset, pose, expression, pushToast]
  );

  const handleApplyKeyframe = useCallback(
    (kf: CapturedPoseKeyframe) => {
      pushUndoCheckpoint();
      setPose({ ...kf.pose });
      if (kf.expression) {
        setExpression(clampExpressionConfig(kf.expression));
      }
      onSetAnimPreset(kf.animPreset);
      onFocusTechnicalRig();
      pushToast(`Restored "${kf.name}"`);
    },
    [onFocusTechnicalRig, onSetAnimPreset, pushUndoCheckpoint, pushToast]
  );

  const handleDeleteKeyframe = useCallback(
    (id: string) => {
      setCapturedKeyframes((prev) => prev.filter((k) => k.id !== id));
      pushToast('Deleted pose keyframe');
    },
    [pushToast]
  );

  const hydrateFromImport = useCallback(
    (hydrated: {
      finish: MannequinFinishId;
      proportions: CapsuleProportionsConfig;
      wardrobe: CapsuleWardrobeConfig;
      physics: CapsulePhysicsConfig;
      pose: CapsulePoseConfig;
      expression?: ExpressionConfig;
    }) => {
      pushUndoCheckpoint();
      setActivePresetId(null);
      setFinish(hydrated.finish);
      setProportions(hydrated.proportions);
      setWardrobe(hydrated.wardrobe);
      setPhysics(hydrated.physics);
      setPose(hydrated.pose);
      if (hydrated.expression) {
        setExpression(clampExpressionConfig(hydrated.expression));
      }
      onTriggerImpulse();
    },
    [onTriggerImpulse, pushUndoCheckpoint]
  );

  return {
    activePresetId,
    activePresetMeta,
    currentRigPreset,
    finish,
    proportions,
    wardrobe,
    physics,
    pose,
    expression,
    poseHasOverrides: isPoseModified(pose),
    capturedKeyframes,
    customPresets,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    pushUndoCheckpoint,
    handleUndo,
    handleRedo,
    handleUpdateWardrobe,
    handleSelectBodyArchetype,
    handleUpdateProportions,
    handleUpdatePose,
    handleUpdatePhysics,
    handleSelectExpressionPreset,
    handleUpdateExpression,
    handleResetExpression,
    handleSelectFinish,
    handleApplyPreset,
    handleStripAll,
    handleRandomizeLook,
    handleResetProportions,
    handleResetPose,
    handleSaveCustomPreset,
    handleDeleteCustomPreset,
    handleCaptureKeyframe,
    handleApplyKeyframe,
    handleDeleteKeyframe,
    hydrateFromImport,
  };
}
