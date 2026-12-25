import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  bakeProceduralPresetToClip,
  buildPingPongClip,
  clampStopMotionPose,
  cloneStopMotionPose,
  createBlankClip,
  createNeutralStopMotionPose,
  evaluateAnimationClipPose,
  findNearestKeyframe,
  getAdjacentKeyframes,
  getNeighborKeyframeTarget,
  mirrorStopMotionPose,
  reverseClipKeyframes,
  snapTimeToFrame,
  sortKeyframes,
  spaceKeyframesEvenly,
  STARTER_ANIMATION_CLIPS,
} from '../../puppetEngine/animationSystem';
import { clamp } from '../../puppetEngine/capsuleEngine';
import { playStudioSfx } from '../../shell';
import type {
  AnimationClip,
  AnimationKeyframe,
  AnimPresetId,
  CapsulePhysicsConfig,
  KeyframeEasing,
  StopMotionPose,
} from '../../puppetEngine/types';

interface AnimUndoSnapshot {
  customClips: AnimationClip[];
  activeClipId: string;
  selectedKeyframeId: string | null;
}

function cloneAnimationClip(clip: AnimationClip): AnimationClip {
  return {
    ...clip,
    keyframes: clip.keyframes.map((k) => ({ ...k, pose: cloneStopMotionPose(k.pose) })),
  };
}

export interface UseAnimationWorkspaceOptions {
  initialClips: AnimationClip[];
  isAnimateWorkspace: boolean;
  physics: CapsulePhysicsConfig;
  pushToast: (msg: string) => void;
}

export function useAnimationWorkspace({
  initialClips,
  isAnimateWorkspace,
  physics,
  pushToast,
}: UseAnimationWorkspaceOptions) {
  const [customClips, setCustomClips] = useState<AnimationClip[]>(initialClips);
  const [activeClipId, setActiveClipId] = useState<string>(STARTER_ANIMATION_CLIPS[0].id);
  const [animPlayhead, setAnimPlayhead] = useState<number>(0);
  const [isClipPlaying, setIsClipPlaying] = useState<boolean>(false);
  const [clipPlaybackSpeed, setClipPlaybackSpeed] = useState<number>(1);
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(
    STARTER_ANIMATION_CLIPS[0].keyframes[0]?.id ?? null
  );
  const [showOnionSkin, setShowOnionSkin] = useState<boolean>(true);
  const [showAnimateHandles, setShowAnimateHandles] = useState<boolean>(true);
  const [copiedStopMotionPose, setCopiedStopMotionPose] = useState<StopMotionPose | null>(null);
  const [animUndoStack, setAnimUndoStack] = useState<AnimUndoSnapshot[]>([]);
  const [animRedoStack, setAnimRedoStack] = useState<AnimUndoSnapshot[]>([]);

  const pendingForkRef = useRef<{ srcId: string; clip: AnimationClip } | null>(null);
  const liveCustomClipsRef = useRef<AnimationClip[]>(customClips);
  liveCustomClipsRef.current = customClips;

  const allClips = useMemo(() => [...STARTER_ANIMATION_CLIPS, ...customClips], [customClips]);
  const activeClip = useMemo(
    () => allClips.find((c) => c.id === activeClipId) ?? STARTER_ANIMATION_CLIPS[0],
    [allClips, activeClipId]
  );
  const activeStopMotionPose = useMemo(
    () => evaluateAnimationClipPose(activeClip, animPlayhead, isClipPlaying),
    [activeClip, animPlayhead, isClipPlaying]
  );
  const adjacentOnion = useMemo(
    () => getAdjacentKeyframes(activeClip, animPlayhead),
    [activeClip, animPlayhead]
  );
  const selectedKeyframeObj = useMemo(
    () => activeClip.keyframes.find((k) => k.id === selectedKeyframeId) ?? null,
    [activeClip, selectedKeyframeId]
  );
  const parkedKeyframe = useMemo(
    () => findNearestKeyframe(activeClip, animPlayhead),
    [activeClip, animPlayhead]
  );

  // Stop-motion playback clock (active only inside Animate workspace when playing)
  useEffect(() => {
    if (!isAnimateWorkspace || !isClipPlaying) return;
    let rafId = 0;
    let lastTs = 0;
    const dur = Math.max(0.2, activeClip.durationSec);
    const shouldLoop = activeClip.loop;
    const stepSec = 1 / Math.max(4, Math.min(30, activeClip.fps || 12));
    let currentT = animPlayhead;
    let lastCommittedStep = Math.floor(currentT / stepSec);

    const tick = (ts: number) => {
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      const next = currentT + dt * clipPlaybackSpeed;
      if (next >= dur) {
        if (shouldLoop) {
          currentT = next % dur;
          lastCommittedStep = Math.floor(currentT / stepSec);
          setAnimPlayhead(currentT);
        } else {
          currentT = dur;
          setAnimPlayhead(dur);
          setIsClipPlaying(false);
          return;
        }
      } else {
        currentT = next;
        const step = Math.floor(currentT / stepSec);
        if (step !== lastCommittedStep) {
          lastCommittedStep = step;
          setAnimPlayhead(currentT);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAnimateWorkspace, isClipPlaying, activeClip.durationSec, activeClip.loop, activeClip.fps, clipPlaybackSpeed]);

  const currentAnimSnapshot = useCallback(
    (): AnimUndoSnapshot => ({
      customClips: liveCustomClipsRef.current.map(cloneAnimationClip),
      activeClipId,
      selectedKeyframeId,
    }),
    [activeClipId, selectedKeyframeId]
  );

  const pushAnimUndoCheckpoint = useCallback(() => {
    setAnimUndoStack((prev) => [...prev.slice(-29), currentAnimSnapshot()]);
    setAnimRedoStack([]);
  }, [currentAnimSnapshot]);

  const handleAnimUndo = useCallback(() => {
    if (animUndoStack.length === 0) return;
    const target = animUndoStack[animUndoStack.length - 1];
    setAnimRedoStack((r) => [...r.slice(-29), currentAnimSnapshot()]);
    setAnimUndoStack((prev) => prev.slice(0, -1));
    pendingForkRef.current = null;
    liveCustomClipsRef.current = target.customClips;
    setCustomClips(target.customClips);
    setActiveClipId(target.activeClipId);
    setSelectedKeyframeId(target.selectedKeyframeId);
    setIsClipPlaying(false);
    playStudioSfx('undo_soft', 1.0);
    pushToast('Undid animation edit');
  }, [animUndoStack, currentAnimSnapshot, pushToast]);

  const handleAnimRedo = useCallback(() => {
    if (animRedoStack.length === 0) return;
    const target = animRedoStack[animRedoStack.length - 1];
    setAnimUndoStack((u) => [...u.slice(-29), currentAnimSnapshot()]);
    setAnimRedoStack((prev) => prev.slice(0, -1));
    pendingForkRef.current = null;
    liveCustomClipsRef.current = target.customClips;
    setCustomClips(target.customClips);
    setActiveClipId(target.activeClipId);
    setSelectedKeyframeId(target.selectedKeyframeId);
    setIsClipPlaying(false);
    playStudioSfx('undo_soft', 1.12);
    pushToast('Redid animation edit');
  }, [animRedoStack, currentAnimSnapshot, pushToast]);

  const mutateEditableClip = useCallback(
    (
      updater: (clip: AnimationClip, idMap?: Map<string, string>) => AnimationClip
    ): AnimationClip => {
      const target = activeClip;
      const pending = pendingForkRef.current;

      if (target.isBuiltIn && pending && pending.srcId === target.id) {
        const updated = updater(pending.clip);
        pendingForkRef.current = { srcId: target.id, clip: updated };
        const nextList = liveCustomClipsRef.current.map((c) =>
          c.id === updated.id ? updated : c
        );
        liveCustomClipsRef.current = nextList;
        setCustomClips(nextList);
        return updated;
      }

      if (target.isBuiltIn) {
        const cloneId = `clip_${Date.now()}`;
        const idMap = new Map<string, string>();
        const forked: AnimationClip = {
          ...target,
          id: cloneId,
          name: `${target.name} (Edit)`,
          isBuiltIn: false,
          keyframes: target.keyframes.map((k) => {
            idMap.set(k.id, k.id);
            return {
              ...k,
              pose: cloneStopMotionPose(k.pose),
            };
          }),
        };
        const updated = updater(forked, idMap);
        pendingForkRef.current = { srcId: target.id, clip: updated };
        const nextList = [...liveCustomClipsRef.current, updated];
        liveCustomClipsRef.current = nextList;
        setCustomClips(nextList);
        setActiveClipId(updated.id);
        setSelectedKeyframeId((prevKfId) => {
          if (!prevKfId) return updated.keyframes[0]?.id ?? null;
          return idMap.get(prevKfId) ?? prevKfId;
        });
        pushToast(`Created editable copy "${updated.name}"`);
        return updated;
      }

      const liveTarget = liveCustomClipsRef.current.find((c) => c.id === target.id) ?? target;
      const updated = updater(liveTarget);
      const nextList = liveCustomClipsRef.current.map((c) =>
        c.id === liveTarget.id ? updated : c
      );
      liveCustomClipsRef.current = nextList;
      setCustomClips(nextList);
      return updated;
    },
    [activeClip, pushToast]
  );

  const handleSelectClip = useCallback(
    (id: string) => {
      const found = allClips.find((c) => c.id === id);
      if (!found) return;
      pendingForkRef.current = null;
      setActiveClipId(found.id);
      setIsClipPlaying(false);
      setAnimPlayhead(0);
      setSelectedKeyframeId(found.keyframes[0]?.id ?? null);
    },
    [allClips]
  );

  const handleCreateBlankClip = useCallback(() => {
    pushAnimUndoCheckpoint();
    pendingForkRef.current = null;
    const clip = createBlankClip(`Custom Action ${liveCustomClipsRef.current.length + 1}`, 12, 1.6);
    const nextList = [...liveCustomClipsRef.current, clip];
    liveCustomClipsRef.current = nextList;
    setCustomClips(nextList);
    setActiveClipId(clip.id);
    setAnimPlayhead(0);
    setIsClipPlaying(false);
    setSelectedKeyframeId(clip.keyframes[0]?.id ?? null);
    playStudioSfx('key_tick', 1.1);
    pushToast(`Created "${clip.name}"`);
  }, [pushAnimUndoCheckpoint, pushToast]);

  const handleBakeFromProcedural = useCallback(
    (presetName: AnimPresetId) => {
      pushAnimUndoCheckpoint();
      pendingForkRef.current = null;
      const clip = bakeProceduralPresetToClip(presetName, physics, 8);
      const nextList = [...liveCustomClipsRef.current, clip];
      liveCustomClipsRef.current = nextList;
      setCustomClips(nextList);
      setActiveClipId(clip.id);
      setAnimPlayhead(0);
      setIsClipPlaying(false);
      setSelectedKeyframeId(clip.keyframes[0]?.id ?? null);
      playStudioSfx('snap_capture', 1.0);
      pushToast(`Baked ${clip.keyframes.length} keys from ${presetName}`);
    },
    [physics, pushAnimUndoCheckpoint, pushToast]
  );

  const handleDuplicateClip = useCallback(
    (id: string) => {
      const src = allClips.find((c) => c.id === id);
      if (!src) return;
      pushAnimUndoCheckpoint();
      pendingForkRef.current = null;
      const copyId = `clip_${Date.now()}`;
      const copy: AnimationClip = {
        ...src,
        id: copyId,
        name: `${src.name} Copy`,
        isBuiltIn: false,
        keyframes: src.keyframes.map((k, idx) => ({
          ...k,
          id: `${copyId}_k${idx}`,
          pose: cloneStopMotionPose(k.pose),
        })),
      };
      const nextList = [...liveCustomClipsRef.current, copy];
      liveCustomClipsRef.current = nextList;
      setCustomClips(nextList);
      setActiveClipId(copy.id);
      setSelectedKeyframeId(copy.keyframes[0]?.id ?? null);
      playStudioSfx('snap_capture', 1.0);
      pushToast(`Saved "${copy.name}"`);
    },
    [allClips, pushAnimUndoCheckpoint, pushToast]
  );

  const handleDeleteClip = useCallback(
    (id: string) => {
      pushAnimUndoCheckpoint();
      pendingForkRef.current = null;
      const nextList = liveCustomClipsRef.current.filter((c) => c.id !== id);
      liveCustomClipsRef.current = nextList;
      setCustomClips(nextList);
      if (activeClipId === id) {
        const fallback = STARTER_ANIMATION_CLIPS[0];
        setActiveClipId(fallback.id);
        setAnimPlayhead(0);
        setSelectedKeyframeId(fallback.keyframes[0]?.id ?? null);
      }
      pushToast('Removed saved action');
    },
    [activeClipId, pushAnimUndoCheckpoint, pushToast]
  );

  const handleUpdateClipMeta = useCallback(
    (patch: Partial<Pick<AnimationClip, 'name' | 'durationSec' | 'fps' | 'loop'>>) => {
      pushAnimUndoCheckpoint();
      mutateEditableClip((clip) => {
        const nextDur = patch.durationSec ?? clip.durationSec;
        return {
          ...clip,
          ...patch,
          keyframes:
            patch.durationSec !== undefined
              ? sortKeyframes(
                  clip.keyframes.map((k) => ({ ...k, timeSec: clamp(k.timeSec, 0, nextDur) }))
                )
              : clip.keyframes,
        };
      });
    },
    [mutateEditableClip, pushAnimUndoCheckpoint]
  );

  const handleRenameKeyframe = useCallback(
    (kfId: string, label: string) => {
      mutateEditableClip((clip, idMap) => {
        const targetId = idMap?.get(kfId) ?? kfId;
        return {
          ...clip,
          keyframes: clip.keyframes.map((k) => (k.id === targetId ? { ...k, label } : k)),
        };
      });
    },
    [mutateEditableClip]
  );

  const handleReverseClip = useCallback(() => {
    pushAnimUndoCheckpoint();
    mutateEditableClip((clip) => reverseClipKeyframes(clip));
    setIsClipPlaying(false);
    playStudioSfx('key_tick', 0.92);
    pushToast('Reversed action timing');
  }, [mutateEditableClip, pushAnimUndoCheckpoint, pushToast]);

  const handleSpaceKeysEvenly = useCallback(() => {
    pushAnimUndoCheckpoint();
    mutateEditableClip((clip) => spaceKeyframesEvenly(clip));
    setIsClipPlaying(false);
    playStudioSfx('key_tick', 1.04);
    pushToast('Spaced keyframes evenly');
  }, [mutateEditableClip, pushAnimUndoCheckpoint, pushToast]);

  const handleMakePingPong = useCallback(() => {
    if (activeClip.keyframes.length < 2) {
      pushToast('Add at least 2 keyframes to ping-pong');
      return;
    }
    pushAnimUndoCheckpoint();
    mutateEditableClip((clip) => buildPingPongClip(clip));
    setIsClipPlaying(false);
    playStudioSfx('snap_capture', 1.0);
    pushToast('Built seamless ping-pong loop');
  }, [activeClip.keyframes.length, mutateEditableClip, pushAnimUndoCheckpoint, pushToast]);

  const handleJumpKeyframe = useCallback(
    (delta: -1 | 1) => {
      const target = getNeighborKeyframeTarget(activeClip, animPlayhead, delta);
      if (!target) return;
      setIsClipPlaying(false);
      setAnimPlayhead(target.timeSec);
      setSelectedKeyframeId(target.id);
      playStudioSfx('key_tick', delta > 0 ? 1.08 : 0.92);
    },
    [activeClip, animPlayhead]
  );

  const handleStepFrame = useCallback(
    (delta: -1 | 1) => {
      setIsClipPlaying(false);
      const step = 1 / Math.max(1, activeClip.fps);
      setAnimPlayhead((t) =>
        snapTimeToFrame(
          clamp(t + delta * step, 0, activeClip.durationSec),
          activeClip.fps,
          activeClip.durationSec
        )
      );
    },
    [activeClip.fps, activeClip.durationSec]
  );

  const handleSculptMotion = useCallback(
    (patch: Partial<StopMotionPose>) => {
      setIsClipPlaying(false);
      let resolvedKeyId: string | null = null;
      mutateEditableClip((clip) => {
        const snappedTime = snapTimeToFrame(animPlayhead, clip.fps, clip.durationSec);
        const existing = findNearestKeyframe(clip, snappedTime);
        if (existing) {
          const nextPose = clampStopMotionPose({ ...existing.pose, ...patch });
          resolvedKeyId = existing.id;
          return {
            ...clip,
            keyframes: clip.keyframes.map((k) =>
              k.id === existing.id ? { ...k, pose: nextPose } : k
            ),
          };
        }
        const basePose = evaluateAnimationClipPose(clip, snappedTime, false);
        const nextPose = clampStopMotionPose({ ...basePose, ...patch });
        const newId = `kf_${Date.now()}`;
        const newKf: AnimationKeyframe = {
          id: newId,
          timeSec: snappedTime,
          label: `Key ${clip.keyframes.length + 1}`,
          easing: selectedKeyframeObj?.easing ?? 'smooth',
          pose: nextPose,
        };
        resolvedKeyId = newId;
        return {
          ...clip,
          keyframes: sortKeyframes([...clip.keyframes, newKf]),
        };
      });
      if (resolvedKeyId) setSelectedKeyframeId(resolvedKeyId);
    },
    [animPlayhead, mutateEditableClip, selectedKeyframeObj?.easing]
  );

  const handleAddKeyframeAtPlayhead = useCallback(() => {
    setIsClipPlaying(false);
    const snapped = snapTimeToFrame(animPlayhead, activeClip.fps, activeClip.durationSec);
    const existing = findNearestKeyframe(activeClip, snapped);
    if (existing) {
      setSelectedKeyframeId(existing.id);
      pushToast(`Selected keyframe at ${existing.timeSec.toFixed(2)}s`);
      return;
    }
    pushAnimUndoCheckpoint();
    const newId = `kf_${Date.now()}`;
    const newKf: AnimationKeyframe = {
      id: newId,
      timeSec: snapped,
      label: `Key ${activeClip.keyframes.length + 1}`,
      easing: selectedKeyframeObj?.easing ?? 'smooth',
      pose: cloneStopMotionPose(activeStopMotionPose),
    };
    mutateEditableClip((clip) => ({
      ...clip,
      keyframes: sortKeyframes([...clip.keyframes, newKf]),
    }));
    setSelectedKeyframeId(newId);
    playStudioSfx('key_tick', 1.15);
    pushToast(`Added keyframe at ${snapped.toFixed(2)}s`);
  }, [
    activeClip,
    activeStopMotionPose,
    animPlayhead,
    mutateEditableClip,
    pushAnimUndoCheckpoint,
    pushToast,
    selectedKeyframeObj?.easing,
  ]);

  const handleDuplicateSelectedKeyframe = useCallback(() => {
    if (!selectedKeyframeObj) return;
    pushAnimUndoCheckpoint();
    const offset = Math.max(1 / Math.max(1, activeClip.fps), 0.12);
    const nextTime = snapTimeToFrame(
      selectedKeyframeObj.timeSec + offset <= activeClip.durationSec
        ? selectedKeyframeObj.timeSec + offset
        : Math.max(0, selectedKeyframeObj.timeSec - offset),
      activeClip.fps,
      activeClip.durationSec
    );
    const newId = `kf_${Date.now()}`;
    const dup: AnimationKeyframe = {
      ...selectedKeyframeObj,
      id: newId,
      timeSec: nextTime,
      label: `${selectedKeyframeObj.label ?? 'Key'}*`,
      pose: cloneStopMotionPose(selectedKeyframeObj.pose),
    };
    mutateEditableClip((clip) => ({
      ...clip,
      keyframes: sortKeyframes([...clip.keyframes, dup]),
    }));
    setSelectedKeyframeId(newId);
    setAnimPlayhead(nextTime);
    playStudioSfx('key_tick', 1.1);
    pushToast(`Duplicated keyframe to ${nextTime.toFixed(2)}s`);
  }, [
    activeClip.durationSec,
    activeClip.fps,
    mutateEditableClip,
    pushAnimUndoCheckpoint,
    pushToast,
    selectedKeyframeObj,
  ]);

  const handleDeleteSelectedKeyframe = useCallback(() => {
    if (!selectedKeyframeObj || activeClip.keyframes.length <= 1) return;
    pushAnimUndoCheckpoint();
    const updated = mutateEditableClip((clip, idMap) => {
      const targetId = idMap?.get(selectedKeyframeObj.id) ?? selectedKeyframeObj.id;
      return {
        ...clip,
        keyframes: clip.keyframes.filter((k) => k.id !== targetId),
      };
    });
    setSelectedKeyframeId(updated.keyframes[0]?.id ?? null);
    playStudioSfx('undo_soft', 0.9);
    pushToast('Deleted keyframe');
  }, [
    activeClip.keyframes.length,
    mutateEditableClip,
    pushAnimUndoCheckpoint,
    pushToast,
    selectedKeyframeObj,
  ]);

  const handleMoveKeyframe = useCallback(
    (kfId: string, nextTimeSec: number) => {
      mutateEditableClip((clip, idMap) => {
        const targetId = idMap?.get(kfId) ?? kfId;
        return {
          ...clip,
          keyframes: sortKeyframes(
            clip.keyframes.map((k) =>
              k.id === targetId ? { ...k, timeSec: clamp(nextTimeSec, 0, clip.durationSec) } : k
            )
          ),
        };
      });
    },
    [mutateEditableClip]
  );

  const handleChangeKeyframeEasing = useCallback(
    (kfId: string, easing: KeyframeEasing) => {
      pushAnimUndoCheckpoint();
      mutateEditableClip((clip, idMap) => {
        const targetId = idMap?.get(kfId) ?? kfId;
        return {
          ...clip,
          keyframes: clip.keyframes.map((k) => (k.id === targetId ? { ...k, easing } : k)),
        };
      });
    },
    [mutateEditableClip, pushAnimUndoCheckpoint]
  );

  const appendImportedClips = useCallback((imported: AnimationClip[]) => {
    const stamped = imported.map((c, idx) => ({
      ...c,
      id: `imp_${Date.now()}_${idx}`,
      isBuiltIn: false,
    }));
    pendingForkRef.current = null;
    const nextList = [...liveCustomClipsRef.current, ...stamped];
    liveCustomClipsRef.current = nextList;
    setCustomClips(nextList);
    setActiveClipId(stamped[0].id);
    setAnimPlayhead(0);
    setIsClipPlaying(false);
    setSelectedKeyframeId(stamped[0].keyframes[0]?.id ?? null);
    return stamped;
  }, []);

  const handleCopyPose = useCallback(() => {
    setCopiedStopMotionPose(cloneStopMotionPose(activeStopMotionPose));
    playStudioSfx('key_tick', 1.06);
    pushToast('Copied pose');
  }, [activeStopMotionPose, pushToast]);

  const handlePastePose = useCallback(() => {
    if (!copiedStopMotionPose) return;
    pushAnimUndoCheckpoint();
    handleSculptMotion(copiedStopMotionPose);
    playStudioSfx('key_tick', 1.12);
    pushToast('Pasted pose at playhead');
  }, [copiedStopMotionPose, handleSculptMotion, pushAnimUndoCheckpoint, pushToast]);

  const handleFlipPose = useCallback(() => {
    pushAnimUndoCheckpoint();
    handleSculptMotion(mirrorStopMotionPose(activeStopMotionPose));
    pushToast('Flipped left & right limbs');
  }, [activeStopMotionPose, handleSculptMotion, pushAnimUndoCheckpoint, pushToast]);

  const handleResetPose = useCallback(() => {
    pushAnimUndoCheckpoint();
    handleSculptMotion(createNeutralStopMotionPose());
    pushToast('Reset pose to neutral');
  }, [handleSculptMotion, pushAnimUndoCheckpoint, pushToast]);

  const handleMirrorArms = useCallback(() => {
    pushAnimUndoCheckpoint();
    handleSculptMotion({ farArmDeg: activeStopMotionPose.nearArmDeg });
    pushToast('Matched far arm to near arm');
  }, [activeStopMotionPose.nearArmDeg, handleSculptMotion, pushAnimUndoCheckpoint, pushToast]);

  return {
    customClips,
    allClips,
    activeClip,
    activeStopMotionPose,
    adjacentOnion,
    parkedKeyframe,
    animPlayhead,
    setAnimPlayhead,
    isClipPlaying,
    setIsClipPlaying,
    clipPlaybackSpeed,
    setClipPlaybackSpeed,
    selectedKeyframeId,
    setSelectedKeyframeId,
    showOnionSkin,
    setShowOnionSkin,
    showAnimateHandles,
    setShowAnimateHandles,
    hasCopiedPose: copiedStopMotionPose !== null,
    canAnimUndo: animUndoStack.length > 0,
    canAnimRedo: animRedoStack.length > 0,
    pushAnimUndoCheckpoint,
    handleAnimUndo,
    handleAnimRedo,
    handleSelectClip,
    handleCreateBlankClip,
    handleBakeFromProcedural,
    handleDuplicateClip,
    handleDeleteClip,
    handleUpdateClipMeta,
    handleRenameKeyframe,
    handleReverseClip,
    handleSpaceKeysEvenly,
    handleMakePingPong,
    handleJumpKeyframe,
    handleStepFrame,
    handleSculptMotion,
    handleAddKeyframeAtPlayhead,
    handleDuplicateSelectedKeyframe,
    handleDeleteSelectedKeyframe,
    handleMoveKeyframe,
    handleChangeKeyframeEasing,
    handleCopyPose,
    handlePastePose,
    handleFlipPose,
    handleResetPose,
    handleMirrorArms,
    appendImportedClips,
  };
}
