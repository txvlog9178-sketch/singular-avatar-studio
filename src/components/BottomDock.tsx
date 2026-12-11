import {
  Download,
  FlipHorizontal2,
  Maximize,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  RotateCcw,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CameraPreset } from '../types/avatar';

interface BottomDockProps {
  isPlaying: boolean;
  focusMode: boolean;
  flipped: boolean;
  cameraPreset: CameraPreset;
  onTogglePlay: () => void;
  onResetView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleFlip: () => void;
  onToggleCameraPreset: () => void;
  onToggleFocusMode: () => void;
  onExportZip: () => void;
}

export function BottomDock({
  isPlaying,
  focusMode,
  flipped,
  cameraPreset,
  onTogglePlay,
  onResetView,
  onZoomIn,
  onZoomOut,
  onToggleFlip,
  onToggleCameraPreset,
  onToggleFocusMode,
  onExportZip,
}: BottomDockProps) {
  return (
    <div className="bottom-dock">
      <button
        className={`btn btn-icon ${isPlaying ? 'btn-primary' : ''}`}
        onClick={onTogglePlay}
        title="播放 / 暂停 (Space)"
      >
        {isPlaying ? <Pause size={14} /> : <Play size={14} />}
      </button>

      <button className="btn btn-icon" onClick={onResetView} title="重置视角与姿态 (R)">
        <RotateCcw size={14} />
      </button>

      <div className="dock-divider" />

      <button className="btn btn-icon" onClick={onZoomOut} title="缩小">
        <ZoomOut size={14} />
      </button>
      <button className="btn btn-icon" onClick={onZoomIn} title="放大">
        <ZoomIn size={14} />
      </button>
      <button
        className={`btn btn-icon ${flipped ? 'btn-primary' : ''}`}
        onClick={onToggleFlip}
        title="水平镜像翻转"
      >
        <FlipHorizontal2 size={14} />
      </button>

      <button
        className={`btn btn-xs ${cameraPreset === 'bust' ? 'btn-primary' : ''}`}
        onClick={onToggleCameraPreset}
        title="一键切换 半身特写 / 全身展示"
      >
        {cameraPreset === 'bust' ? <User size={12} /> : <Maximize size={12} />}
        {cameraPreset === 'bust' ? '半身特写' : '全身展示'}
      </button>

      <div className="dock-divider" />

      <button
        className={`btn btn-icon ${focusMode ? 'btn-primary' : ''}`}
        onClick={onToggleFocusMode}
        title="专注展示模式 / 隐藏面板 (H)"
      >
        {focusMode ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
      </button>

      <button className="btn" onClick={onExportZip} title="打包导出 .singular.zip">
        <Download size={14} />
        导出包
      </button>
    </div>
  );
}
