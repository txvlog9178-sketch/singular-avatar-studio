import { useRef, useState } from 'react';
import type { BackgroundMode, ExpressionId } from '../types/avatar';

interface StageViewportProps {
  canvasHostRef: React.RefObject<HTMLDivElement>;
  backgroundMode: BackgroundMode;
  fps: number;
  expression: ExpressionId;
  toastText: string | null;
  showCornerPill?: boolean;
  onPointerMove: (clientX: number, clientY: number) => void;
  onPointerDown?: (clientX: number, clientY: number) => void;
  onPointerUp?: () => void;
  onStageClick: (clientX: number, clientY: number) => void;
  onWheelZoom: (deltaY: number) => void;
  onPanDelta: (dx: number, dy: number) => void;
  onDropFiles: (files: File[]) => void;
}

export function StageViewport({
  canvasHostRef,
  backgroundMode,
  fps,
  expression,
  toastText,
  showCornerPill = true,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onStageClick,
  onWheelZoom,
  onPanDelta,
  onDropFiles,
}: StageViewportProps) {
  const [draggingOver, setDraggingOver] = useState(false);
  const panState = useRef<{ active: boolean; startX: number; startY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    moved: false,
  });

  const bgClass = `stage-bg-${backgroundMode}`;

  return (
    <main
      className={`stage-viewport ${bgClass}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
          onDropFiles(files);
        }
      }}
    >
      <div
        ref={canvasHostRef}
        className="stage-canvas-host"
        onPointerMove={(e) => {
          onPointerMove(e.clientX, e.clientY);
          if (panState.current.active) {
            const dx = e.clientX - panState.current.startX;
            const dy = e.clientY - panState.current.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
              panState.current.moved = true;
            }
            panState.current.startX = e.clientX;
            panState.current.startY = e.clientY;
            onPanDelta(dx, dy);
          }
        }}
        onPointerDown={(e) => {
          panState.current = {
            active: e.button === 1 || e.shiftKey || e.button === 2,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
          };
          if (e.button === 0 && !e.shiftKey) {
            onPointerDown?.(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          onPointerUp?.();
          const wasMoved = panState.current.moved;
          const wasPan = panState.current.active;
          panState.current.active = false;
          if (!wasMoved && !wasPan && e.button === 0) {
            onStageClick(e.clientX, e.clientY);
          }
        }}
        onPointerLeave={() => {
          onPointerUp?.();
        }}
        onPointerCancel={() => {
          onPointerUp?.();
        }}
        onWheel={(e) => {
          onWheelZoom(e.deltaY);
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {showCornerPill && (
        <div className="stage-pill">
          <span className="stage-dot" />
          <span>{fps} FPS</span>
          <span>·</span>
          <span>EXPR: {expression.toUpperCase()}</span>
          <span>·</span>
          <span>点击或按住摸头互动 / 滚轮缩放 / Shift+拖拽平移</span>
        </div>
      )}

      {toastText && <div className="stage-toast">{toastText}</div>}

      {draggingOver && (
        <div
          style={{
            position: 'absolute',
            inset: 16,
            border: '2px dashed #22d3ee',
            borderRadius: 16,
            background: 'rgba(11, 14, 20, 0.78)',
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            fontSize: 16,
            fontWeight: 600,
            color: '#cffafe',
          }}
        >
          松开即可导入 PNG / ZIP / PSD 角色素材
        </div>
      )}
    </main>
  );
}
