import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DioramaShaderMode } from '../diorama-core/dioramaMaterials';
import type { CameraAngle } from '../diorama-core/dioramaSpatial/types';
import { playStudioSfx, unlockStudioAudio } from '../shell';
import {
  LIGHTING_RIG_PRESET_LIST,
  SHADER_MODE_OPTIONS,
  type DioramaLightingPresetId,
} from './dioramaLogic/dioramaShaderSystem';

const CAMERA_ANGLES: readonly CameraAngle[] = ['SE', 'SW', 'NW', 'NE'] as const;

interface DioramaStageBarProps {
  cameraAngle: CameraAngle;
  onCameraAngleChange: (angle: CameraAngle) => void;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  onResetView: () => void;
  activePresetId: DioramaLightingPresetId;
  onSelectPreset: (id: DioramaLightingPresetId) => void;
  shaderMode: DioramaShaderMode;
  onCycleShaderMode?: () => void;
  showPlayPause?: boolean;
  isPlaying?: boolean;
  onTogglePlaying?: () => void;
  extraControls?: React.ReactNode;
}

/**
 * Compact single-row floating stage toolbar shared by Buildings & Rooms and Props & Assets.
 * Uses solid high-opacity surfaces (zero CSS backdrop-blur over WebGL).
 */
export const DioramaStageBar: React.FC<DioramaStageBarProps> = ({
  cameraAngle,
  onCameraAngleChange,
  zoom,
  onZoomChange,
  onResetView,
  activePresetId,
  onSelectPreset,
  shaderMode,
  onCycleShaderMode,
  showPlayPause = false,
  isPlaying = true,
  onTogglePlaying,
  extraControls,
}) => {
  const activeShader =
    SHADER_MODE_OPTIONS.find((m) => m.id === shaderMode) ?? SHADER_MODE_OPTIONS[0];
  const presetIdx = LIGHTING_RIG_PRESET_LIST.findIndex((p) => p.id === activePresetId);
  const activePreset =
    LIGHTING_RIG_PRESET_LIST[presetIdx >= 0 ? presetIdx : 0];

  const handleAngle = (angle: CameraAngle) => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.72);
    onCameraAngleChange(angle);
  };

  const handleCyclePreset = () => {
    unlockStudioAudio();
    playStudioSfx('key_tick', 0.65);
    const next =
      LIGHTING_RIG_PRESET_LIST[
        (presetIdx + 1) % LIGHTING_RIG_PRESET_LIST.length
      ];
    onSelectPreset(next.id);
  };

  return (
    <div
      className="pointer-events-auto flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0F191A]/95 border border-[#243938] shadow-[0_12px_32px_rgba(0,0,0,0.55)] max-w-[96%] whitespace-nowrap"
      data-testid="diorama-stage-bar"
    >
      {/* Optional Animation Play / Pause */}
      {showPlayPause && onTogglePlaying && (
        <>
          <button
            type="button"
            onClick={() => {
              unlockStudioAudio();
              playStudioSfx('switch_mode', 0.75);
              onTogglePlaying();
            }}
            data-testid="stage-play-pause"
            title={isPlaying ? 'Pause animation' : 'Play animation'}
            className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isPlaying
                ? 'bg-[#D4603A]/20 border-[#D4603A]/70 text-[#F6B48C]'
                : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7] hover:text-[#F7F1E5]'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <div className="w-px h-5 bg-[#1F3332] shrink-0" />
        </>
      )}

      {/* 4-Way Isometric Camera Quadrants */}
      <div
        className="flex items-center gap-0.5 bg-[#0A1313] border border-[#1E3130] rounded-lg p-0.5 shrink-0"
        role="group"
        aria-label="Isometric Camera Rotation"
      >
        {CAMERA_ANGLES.map((angle) => {
          const active = cameraAngle === angle;
          return (
            <button
              key={angle}
              type="button"
              onClick={() => handleAngle(angle)}
              data-testid={`camera-angle-${angle.toLowerCase()}`}
              className={`px-2 py-1 rounded text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#D4603A] text-[#FFF8F0]'
                  : 'text-[#8FA8A7] hover:text-[#F7F1E5] hover:bg-[#152425]'
              }`}
            >
              {angle}
            </button>
          );
        })}
      </div>

      {/* Zoom Controls */}
      <div className="flex items-center gap-0.5 bg-[#0A1313] border border-[#1E3130] rounded-lg px-1 py-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.55, Number((zoom - 0.15).toFixed(2))))}
          title="Zoom out"
          className="w-6 h-6 rounded flex items-center justify-center text-[#8FA8A7] hover:text-[#F7F1E5] hover:bg-[#152425] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono text-[#C7D7D5] w-9 text-center tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(2.1, Number((zoom + 0.15).toFixed(2))))}
          title="Zoom in"
          className="w-6 h-6 rounded flex items-center justify-center text-[#8FA8A7] hover:text-[#F7F1E5] hover:bg-[#152425] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onResetView}
          title="Reset camera angle, orbit & zoom"
          data-testid="stage-reset-view"
          className="w-6 h-6 rounded flex items-center justify-center text-[#8FA8A7] hover:text-[#F7F1E5] hover:bg-[#152425] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* Workbench-Specific Controls */}
      {extraControls && (
        <>
          <div className="w-px h-5 bg-[#1F3332] shrink-0" />
          <div className="flex items-center gap-1 shrink-0">{extraControls}</div>
        </>
      )}

      {/* Compact Quick Lighting & Shader Cycles (Full Controls in Right Tab) */}
      <div className="w-px h-5 bg-[#1F3332] shrink-0" />
      <button
        type="button"
        onClick={handleCyclePreset}
        data-testid="stage-cycle-preset"
        title={`Lighting preset: ${activePreset.label} (click to cycle)`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0A1313] border border-[#1E3130] text-[10.5px] font-medium text-[#FFE4C2] hover:border-[#E5A761]/65 transition-colors cursor-pointer shrink-0"
      >
        <Sun className="w-3 h-3 text-[#E5A761]" />
        <span>{activePreset.shortLabel}</span>
      </button>

      {onCycleShaderMode && (
        <button
          type="button"
          onClick={() => {
            unlockStudioAudio();
            playStudioSfx('switch_mode', 0.7);
            onCycleShaderMode();
          }}
          data-testid="stage-cycle-shader"
          title={`Shader mode: ${activeShader.label} (click to cycle)`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0A1313] border border-[#1E3130] text-[10.5px] font-mono text-[#7DD4C8] hover:border-[#52B3A6]/60 hover:text-[#D4F3ED] transition-colors cursor-pointer shrink-0"
        >
          <Sparkles className="w-3 h-3" />
          <span>{activeShader.shortLabel}</span>
        </button>
      )}
    </div>
  );
};
