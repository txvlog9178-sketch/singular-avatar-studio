import { useEffect, useRef } from 'react';
import { AvatarStage } from '../engine/AvatarStage';
import { getAvatar } from '../services/avatarApi';
import type { CameraPreset, ExpressionId } from '../types/avatar';

export function ObsView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<AvatarStage | null>(null);

  const params = new URLSearchParams(window.location.search);
  const avatarId = params.get('avatar') || 'singular-starcat';
  const bg = params.get('bg') || 'transparent';
  const mirror = params.get('mirror') === '1';
  const startMic = params.get('mic') === '1';
  const startWebcam = params.get('webcam') === '1';
  const viewParam = params.get('view');
  const viewPreset: CameraPreset | null =
    viewParam === 'bust' || viewParam === 'full' ? viewParam : null;

  useEffect(() => {
    if (bg === 'transparent') {
      document.documentElement.classList.add('obs-transparent');
    } else {
      document.documentElement.classList.remove('obs-transparent');
    }
    return () => {
      document.documentElement.classList.remove('obs-transparent');
    };
  }, [bg]);

  useEffect(() => {
    let active = true;
    const host = hostRef.current;
    if (!host) return;

    (async () => {
      const stage = await AvatarStage.create(host);
      if (!active) {
        stage.destroy();
        return;
      }
      stageRef.current = stage;
      const project = await getAvatar(avatarId);
      if (!active) return;
      if (startMic) {
        project.animation.lipSyncMode = 'mic';
        await stage.lipSync.startMic().catch(() => {});
      }
      if (startWebcam) {
        await stage.webcam.start().catch(() => {});
      }
      await stage.loadProject(project);
      if (viewPreset) stage.setCameraPreset(viewPreset, true);
      if (mirror) stage.setFlipped(true);
    })();

    const onKeyDown = (e: KeyboardEvent) => {
      const exprMap: Record<string, ExpressionId> = {
        '1': 'idle',
        '2': 'happy',
        '3': 'surprised',
        '4': 'shy',
        '5': 'cool',
      };
      if (exprMap[e.key]) {
        stageRef.current?.setExpression(exprMap[e.key]);
      } else if (e.key.toLowerCase() === 'r') {
        stageRef.current?.resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
      stageRef.current?.destroy();
      stageRef.current = null;
    };
  }, [avatarId, mirror, startMic, startWebcam, viewPreset]);

  const bgStyle =
    bg === 'green'
      ? '#00b140'
      : bg === 'blue'
        ? '#0047bb'
        : 'transparent';

  return (
    <div
      ref={hostRef}
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: bgStyle,
      }}
      onPointerMove={(e) => stageRef.current?.setPointerFromClient(e.clientX, e.clientY)}
      onClick={(e) => stageRef.current?.handleStageClick(e.clientX, e.clientY)}
    />
  );
}
