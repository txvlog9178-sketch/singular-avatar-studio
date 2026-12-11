import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  EyeOff,
  FolderPlus,
  Maximize,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Radio,
  Share2,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { BottomDock } from './components/BottomDock';
import { ControlPanel } from './components/ControlPanel';
import { ImportModal } from './components/ImportModal';
import { LayerPanel } from './components/LayerPanel';
import { ObsView } from './components/ObsView';
import { StageViewport } from './components/StageViewport';
import { TopBar } from './components/TopBar';
import { AvatarStage } from './engine/AvatarStage';
import { buildLayerConfigFromRole, classifyLayerRole, fileToDataUrl } from './services/assetImporter';
import {
  deleteAvatarProject,
  getAvatar,
  getStorageMode,
  listAvatars,
  saveAvatarConfig,
  uploadAvatarAsset,
} from './services/avatarApi';
import { exportAvatarZip } from './services/zipExporter';
import type {
  AnimationSettings,
  AvatarProject,
  AvatarSummary,
  BackgroundMode,
  CameraPreset,
  ExpressionId,
  LayerConfig,
  LipSyncMode,
  MotionId,
} from './types/avatar';

export function App() {
  const isObsMode = new URLSearchParams(window.location.search).get('obs') === '1';
  if (isObsMode) {
    return <ObsView />;
  }

  return <StudioApp />;
}

function StudioApp() {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<AvatarStage | null>(null);

  const [avatars, setAvatars] = useState<AvatarSummary[]>([]);
  const [project, setProject] = useState<AvatarProject | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [studioOpen, setStudioOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>('starlight');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamLoading, setWebcamLoading] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);

  const [fps, setFps] = useState(60);
  const [expression, setExpression] = useState<ExpressionId>('idle');
  const [activeMotion, setActiveMotion] = useState<MotionId | null>(null);
  const [lipLevel, setLipLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [importFiles, setImportFiles] = useState<File[] | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const studioOpenRef = useRef(studioOpen);
  studioOpenRef.current = studioOpen;

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 1800);
  }, []);

  const loadProjectById = useCallback(async (id: string) => {
    const loaded = await getAvatar(id);
    setProject(loaded);
    setSelectedLayerId(loaded.layers[0]?.id ?? null);
    setDirty(false);
    setExpression('idle');
    setCameraPreset(loaded.animation.cameraPreset ?? 'full');
    await stageRef.current?.loadProject(loaded);
  }, []);

  // Boot PixiJS stage & load initial avatar list
  useEffect(() => {
    let mounted = true;
    const host = canvasHostRef.current;
    if (!host) return;

    (async () => {
      const stage = await AvatarStage.create(host, {
        onTelemetry: (t) => {
          setFps(t.fps);
          setExpression(t.expression);
          setActiveMotion(t.activeMotion);
          setLipLevel(t.lipLevel);
        },
        onInteraction: (_motion, label) => {
          showToast(label);
        },
      });
      if (!mounted) {
        stage.destroy();
        return;
      }
      stageRef.current = stage;
      stage.setAmbientStarlight(backgroundMode === 'starlight');

      const list = await listAvatars();
      if (!mounted) return;
      setAvatars(list);

      const requestedId = new URLSearchParams(window.location.search).get('avatar');
      const preferred =
        (requestedId && list.find((a) => a.id === requestedId)?.id) ||
        list.find((a) => a.id === 'singular-starcat')?.id ||
        list.find((a) => a.id === 'singular-nova')?.id ||
        list[0]?.id;
      if (preferred) {
        await loadProjectById(preferred);
      }
    })();

    return () => {
      mounted = false;
      stageRef.current?.destroy();
      stageRef.current = null;
    };
  }, [loadProjectById, showToast]);

  // Sync config changes to live stage
  useEffect(() => {
    if (project) {
      stageRef.current?.updateConfig(project);
    }
  }, [project]);

  // Sync Starlight ambient motes
  useEffect(() => {
    stageRef.current?.setAmbientStarlight(backgroundMode === 'starlight');
  }, [backgroundMode]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const exprMap: Record<string, ExpressionId> = {
        '1': 'idle',
        '2': 'happy',
        '3': 'surprised',
        '4': 'shy',
        '5': 'cool',
      };
      if (exprMap[e.key]) {
        stageRef.current?.setExpression(exprMap[e.key]);
        setExpression(exprMap[e.key]);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          stageRef.current?.setPlaying(next);
          return next;
        });
      } else if (e.key.toLowerCase() === 'r') {
        stageRef.current?.resetView();
        setZoom(1);
        setFlipped(false);
        setExpression('idle');
      } else if (e.key.toLowerCase() === 'h') {
        setFocusMode((prev) => {
          const next = !prev;
          if (!studioOpenRef.current) {
            if (next) showToast('纯净录屏模式 · 按 H 键恢复界面');
            else setToastText(null);
          }
          return next;
        });
      }
    };

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onGlobalPointerMove = (e: PointerEvent) => {
      stageRef.current?.setPointerFromClient(e.clientX, e.clientY);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointermove', onGlobalPointerMove, { passive: true });
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointermove', onGlobalPointerMove);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const handleUpdateLayer = (id: string, patch: Partial<LayerConfig>) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      };
    });
    setDirty(true);
  };

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    setProject((prev) => {
      if (!prev) return prev;
      const sorted = [...prev.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;

      const currZ = sorted[idx].zIndex;
      sorted[idx] = { ...sorted[idx], zIndex: sorted[swapIdx].zIndex };
      sorted[swapIdx] = { ...sorted[swapIdx], zIndex: currZ };
      return { ...prev, layers: sorted };
    });
    setDirty(true);
  };

  const handleDeleteLayer = (id: string) => {
    setProject((prev) => {
      if (!prev) return prev;
      const nextLayers = prev.layers.filter((l) => l.id !== id);
      return { ...prev, layers: nextLayers };
    });
    setDirty(true);
    if (project) {
      const updated = {
        ...project,
        layers: project.layers.filter((l) => l.id !== id),
      };
      void stageRef.current?.loadProject(updated);
    }
  };

  const handleReplaceLayerAsset = async (layer: LayerConfig, file: File) => {
    if (!project) return;
    const dataUrl = await fileToDataUrl(file);
    await uploadAvatarAsset(project.id, layer.filename, dataUrl);
    await stageRef.current?.loadProject(project, String(Date.now()));
    showToast(`已替换图层：${layer.name}`);
  };

  const handleAddLayersFromFiles = async (files: File[]) => {
    if (!project) return;
    const pngs = files.filter((f) => f.name.toLowerCase().endsWith('.png'));
    if (pngs.length === 0) return;

    const newLayers: LayerConfig[] = [];
    for (let i = 0; i < pngs.length; i++) {
      const file = pngs[i];
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
      const dataUrl = await fileToDataUrl(file);
      await uploadAvatarAsset(project.id, safeName, dataUrl);
      const role = classifyLayerRole(file.name);
      newLayers.push(
        buildLayerConfigFromRole(
          safeName,
          file.name.replace(/\.png$/i, ''),
          role,
          project.layers.length + i,
        ),
      );
    }

    const updatedProject: AvatarProject = {
      ...project,
      layers: [...project.layers, ...newLayers],
    };
    setProject(updatedProject);
    setDirty(true);
    await stageRef.current?.loadProject(updatedProject, String(Date.now()));
    showToast(`已追加 ${newLayers.length} 个图层`);
  };

  const handleUpdateAnimation = (patch: Partial<AnimationSettings>) => {
    setProject((prev) =>
      prev ? { ...prev, animation: { ...prev.animation, ...patch } } : prev,
    );
    setDirty(true);
  };

  const handleChangeLipSyncMode = async (mode: LipSyncMode) => {
    setMicError(null);
    if (mode === 'mic') {
      try {
        await stageRef.current?.lipSync.startMic();
      } catch (err: any) {
        setMicError(err?.message || '无法开启麦克风权限');
        return;
      }
    } else {
      stageRef.current?.lipSync.stopMic();
    }
    handleUpdateAnimation({ lipSyncMode: mode });
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    try {
      const saved = await saveAvatarConfig(project);
      setProject(saved);
      setDirty(false);
      setAvatars(await listAvatars());
      showToast(
        getStorageMode() === 'static'
          ? '角色配置已保存到浏览器本地'
          : '角色配置已保存到本地',
      );
    } catch (err: any) {
      showToast(err?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!project) return;
    await deleteAvatarProject(project.id);
    const list = await listAvatars();
    setAvatars(list);
    if (list[0]) {
      await loadProjectById(list[0].id);
    }
    showToast('已删除自定义角色');
  };

  const handleTriggerMotion = (motion: MotionId) => {
    stageRef.current?.triggerMotion(motion);
  };

  const handleChangeCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stageRef.current?.setCameraPreset(preset);
    handleUpdateAnimation({ cameraPreset: preset });
  };

  const handleToggleWebcam = async () => {
    const stage = stageRef.current;
    if (!stage) return;
    setWebcamError(null);
    if (stage.webcam.isActive) {
      stage.webcam.stop();
      setWebcamActive(false);
      showToast('已关闭摄像头面捕');
      return;
    }
    setWebcamLoading(true);
    try {
      await stage.webcam.start();
      setWebcamActive(true);
      showToast('已开启摄像头实时面捕');
    } catch (err: any) {
      setWebcamError(err?.message || '无法开启摄像头面捕');
      setWebcamActive(false);
    } finally {
      setWebcamLoading(false);
    }
  };

  const openObsTab = () => {
    if (!project) return;
    const bg =
      backgroundMode === 'green' || backgroundMode === 'blue'
        ? backgroundMode
        : 'transparent';
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    window.open(
      `${baseUrl}?obs=1&avatar=${encodeURIComponent(project.id)}&view=${cameraPreset}&bg=${bg}`,
      '_blank',
    );
  };

  const shareAvatarLink = async () => {
    if (!project) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?avatar=${encodeURIComponent(project.id)}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${project.name} · SinGular Avatar Studio`,
          text: '来和我的 Live2D 风格虚拟角色实时互动！',
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('已复制互动分享链接');
    } catch {
      showToast(shareUrl);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  };

  const stageElement = (
    <StageViewport
      canvasHostRef={canvasHostRef}
      backgroundMode={backgroundMode}
      fps={fps}
      expression={expression}
      toastText={toastText}
      showCornerPill={studioOpen}
      onPointerMove={(x, y) => stageRef.current?.setPointerFromClient(x, y)}
      onPointerDown={(x, y) => stageRef.current?.handlePointerDown(x, y)}
      onPointerUp={() => stageRef.current?.handlePointerUp()}
      onStageClick={(x, y) => stageRef.current?.handleStageClick(x, y)}
      onWheelZoom={(deltaY) => {
        const next = Math.max(0.4, Math.min(2.5, zoom - deltaY * 0.001));
        setZoom(next);
        stageRef.current?.setZoom(next);
      }}
      onPanDelta={(dx, dy) => stageRef.current?.panBy(dx, dy)}
      onDropFiles={(files) => {
        setImportFiles(files);
        setShowImportModal(true);
      }}
    />
  );

  const lipSimActive = project?.animation.lipSyncMode === 'simulate';
  const showcaseMotions: { id: MotionId; label: string }[] = [
    { id: 'tilt_cute', label: '歪头杀' },
    { id: 'happy_sway', label: '开心晃晃' },
    { id: 'curious_peek', label: '凑近看你' },
    { id: 'shy_fidget', label: '害羞扭捏' },
    { id: 'excited_hop', label: '惊喜蹦跳' },
    { id: 'cheerful_greet', label: '元气点头' },
  ];
  const showcaseExpressions: { id: ExpressionId; label: string }[] = [
    { id: 'idle', label: '待机' },
    { id: 'happy', label: '开心' },
    { id: 'surprised', label: '惊讶' },
    { id: 'shy', label: '害羞' },
    { id: 'cool', label: '专注' },
  ];

  const showcaseClean = !studioOpen && focusMode;

  return (
    <div
      className={`studio-shell ${studioOpen ? '' : 'showcase-active'} ${
        showcaseClean ? 'showcase-clean' : ''
      }`}
    >
      {studioOpen ? (
        <TopBar
          avatars={avatars}
          currentId={project?.id ?? ''}
          dirty={dirty}
          saving={saving}
          isFullscreen={isFullscreen}
          isStaticMode={getStorageMode() === 'static'}
          onSelectAvatar={(id) => void loadProjectById(id)}
          onOpenImport={() => {
            setImportFiles(null);
            setShowImportModal(true);
          }}
          onSave={() => void handleSave()}
          onDeleteCurrent={() => void handleDeleteCurrent()}
          onOpenObs={openObsTab}
          onToggleFullscreen={toggleFullscreen}
          onBackToShowcase={() => {
            setFocusMode(false);
            setStudioOpen(false);
          }}
        />
      ) : (
        <div style={{ height: 0, overflow: 'visible' }}>
          <header className="showcase-header">
            <div className="showcase-header-group">
              <div className="brand-mark" style={{ width: 24, height: 24 }}>
                <Sparkles size={13} color="#06121E" strokeWidth={2.4} />
              </div>
              <span className="brand-title" style={{ fontSize: 13 }}>SinGular Avatar</span>
              <select
                className="select-input"
                aria-label="切换虚拟角色"
                value={project?.id ?? ''}
                onChange={(e) => void loadProjectById(e.target.value)}
                style={{ height: 28, borderRadius: 999, minWidth: 165 }}
              >
                {avatars.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="showcase-header-group">
              <button
                className="pill-btn active"
                onClick={() => {
                  setFocusMode(false);
                  setStudioOpen(true);
                }}
                title="展开图层、物理与参数编辑面板"
              >
                <SlidersHorizontal size={13} />
                编辑工作室
              </button>
              <button
                className="pill-btn"
                onClick={() => void shareAvatarLink()}
                title="复制当前角色互动分享链接"
              >
                <Share2 size={13} />
                分享
              </button>
              <button className="pill-btn" onClick={openObsTab} title="打开 OBS 纯净透明出镜页面">
                <MonitorPlay size={13} />
                OBS 出镜
              </button>
              <button
                className="pill-btn"
                onClick={() => {
                  setFocusMode(true);
                  showToast('纯净录屏模式 · 按 H 键恢复界面');
                }}
                title="纯净录屏模式 (按 H 键切换)"
                style={{ padding: '0 8px' }}
              >
                <EyeOff size={13} />
              </button>
              <button
                className="pill-btn"
                onClick={toggleFullscreen}
                title={isFullscreen ? '退出全屏' : '全屏展示'}
                style={{ padding: '0 8px' }}
              >
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>
          </header>
        </div>
      )}

      <div
        className={`workspace-grid ${
          !studioOpen ? 'showcase-mode' : focusMode ? 'focus-mode' : ''
        }`}
      >
        <LayerPanel
          layers={project?.layers ?? []}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
          onUpdateLayer={handleUpdateLayer}
          onMoveLayer={handleMoveLayer}
          onDeleteLayer={handleDeleteLayer}
          onReplaceLayerAsset={(layer, file) => void handleReplaceLayerAsset(layer, file)}
          onAddLayersFromFiles={(files) => void handleAddLayersFromFiles(files)}
        />

        {stageElement}

        <ControlPanel
          avatarId={project?.id ?? 'singular-nova'}
          expression={expression}
          animation={
            project?.animation ?? {
              enabled: true,
              speed: 1,
              breathingAmp: 1,
              headTurnRange: 1,
              eyeTrackRange: 1,
              blinkRate: 1,
              hairPhysicsAmp: 1,
              mouseFollow: true,
              autoBlink: true,
              lipSyncGain: 1.4,
              lipSyncMode: 'off',
            }
          }
          backgroundMode={backgroundMode}
          cameraPreset={cameraPreset}
          webcamActive={webcamActive}
          webcamLoading={webcamLoading}
          webcamError={webcamError}
          lipLevel={lipLevel}
          micError={micError}
          onSetExpression={(expr) => {
            setExpression(expr);
            stageRef.current?.setExpression(expr);
          }}
          onTriggerMotion={handleTriggerMotion}
          onUpdateAnimation={handleUpdateAnimation}
          onChangeLipSyncMode={(mode) => void handleChangeLipSyncMode(mode)}
          onChangeBackground={setBackgroundMode}
          onChangeCameraPreset={handleChangeCameraPreset}
          onToggleWebcam={() => void handleToggleWebcam()}
        />

        {studioOpen ? (
          <BottomDock
            isPlaying={isPlaying}
            focusMode={focusMode}
            flipped={flipped}
            cameraPreset={cameraPreset}
            onTogglePlay={() => {
              const next = !isPlaying;
              setIsPlaying(next);
              stageRef.current?.setPlaying(next);
            }}
            onResetView={() => {
              stageRef.current?.resetView();
              setZoom(1);
              setFlipped(false);
              setExpression('idle');
            }}
            onZoomIn={() => {
              const next = Math.min(2.5, zoom + 0.15);
              setZoom(next);
              stageRef.current?.setZoom(next);
            }}
            onZoomOut={() => {
              const next = Math.max(0.4, zoom - 0.15);
              setZoom(next);
              stageRef.current?.setZoom(next);
            }}
            onToggleFlip={() => {
              const next = stageRef.current?.toggleFlip() ?? !flipped;
              setFlipped(next);
            }}
            onToggleCameraPreset={() =>
              handleChangeCameraPreset(cameraPreset === 'bust' ? 'full' : 'bust')
            }
            onToggleFocusMode={() => setFocusMode((prev) => !prev)}
            onExportZip={() => {
              if (project) void exportAvatarZip(project);
            }}
          />
        ) : (
          <div className="showcase-dock-wrap">
            <div className="showcase-hint">
              移动鼠标全身倾斜追视 · 划过长发甩动 · 按住头顶摸头 · 悬停星芒点亮
            </div>
            <div className="showcase-dock" style={{ padding: '5px 10px' }}>
              {showcaseMotions.map((m) => (
                <button
                  key={m.id}
                  className={`pill-btn ${activeMotion === m.id ? 'active' : ''}`}
                  style={{ height: 26, fontSize: 11 }}
                  onClick={() => handleTriggerMotion(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="showcase-dock">
              {showcaseExpressions.map((item) => (
                <button
                  key={item.id}
                  className={`pill-btn ${expression === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setExpression(item.id);
                    stageRef.current?.setExpression(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}

              <div className="dock-divider" />

              <button
                className={`pill-btn ${cameraPreset === 'bust' ? 'active' : ''}`}
                onClick={() =>
                  handleChangeCameraPreset(cameraPreset === 'bust' ? 'full' : 'bust')
                }
                title="切换半身特写 / 全身展示"
              >
                {cameraPreset === 'bust' ? <User size={13} /> : <Maximize size={13} />}
                {cameraPreset === 'bust' ? '半身' : '全身'}
              </button>

              <button
                className={`pill-btn ${lipSimActive ? 'active' : ''}`}
                onClick={() =>
                  void handleChangeLipSyncMode(lipSimActive ? 'off' : 'simulate')
                }
                title="切换模拟说话口型"
              >
                <Radio size={13} />
                说话
              </button>

              <button
                className={`pill-btn ${webcamActive ? 'active' : ''}`}
                disabled={webcamLoading}
                onClick={() => void handleToggleWebcam()}
                title="开启/关闭摄像头实时面捕"
              >
                <Camera size={13} />
                {webcamLoading ? '加载中' : '面捕'}
              </button>

              <button
                className="pill-btn"
                onClick={() => {
                  setImportFiles(null);
                  setShowImportModal(true);
                }}
                title="导入新角色"
              >
                <FolderPlus size={13} />
                导入
              </button>
            </div>
          </div>
        )}
      </div>

      {showImportModal && (
        <ImportModal
          initialFiles={importFiles}
          onClose={() => {
            setShowImportModal(false);
            setImportFiles(null);
          }}
          onCreated={async (created) => {
            setShowImportModal(false);
            setImportFiles(null);
            setAvatars(await listAvatars());
            await loadProjectById(created.id);
            showToast(`已导入角色：${created.name}`);
          }}
        />
      )}
    </div>
  );
}
