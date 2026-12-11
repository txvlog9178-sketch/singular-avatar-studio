import { useState } from 'react';
import {
  Activity,
  Camera,
  CameraOff,
  Check,
  Copy,
  Maximize,
  Mic,
  MicOff,
  Radio,
  Sliders,
  Smile,
  Sparkles,
  User,
  Video,
} from 'lucide-react';
import type {
  AnimationSettings,
  BackgroundMode,
  CameraPreset,
  ExpressionId,
  LipSyncMode,
  MotionId,
} from '../types/avatar';

interface ControlPanelProps {
  avatarId: string;
  expression: ExpressionId;
  animation: AnimationSettings;
  backgroundMode: BackgroundMode;
  cameraPreset: CameraPreset;
  webcamActive: boolean;
  webcamLoading: boolean;
  webcamError: string | null;
  lipLevel: number;
  micError: string | null;
  onSetExpression: (expr: ExpressionId) => void;
  onTriggerMotion: (motion: MotionId) => void;
  onUpdateAnimation: (patch: Partial<AnimationSettings>) => void;
  onChangeLipSyncMode: (mode: LipSyncMode) => void;
  onChangeBackground: (mode: BackgroundMode) => void;
  onChangeCameraPreset: (preset: CameraPreset) => void;
  onToggleWebcam: () => void;
}

const EXPRESSIONS: { id: ExpressionId; label: string; key: string }[] = [
  { id: 'idle', label: '待机', key: '1' },
  { id: 'happy', label: '开心', key: '2' },
  { id: 'surprised', label: '惊讶', key: '3' },
  { id: 'shy', label: '害羞', key: '4' },
  { id: 'cool', label: '专注', key: '5' },
];

export function ControlPanel({
  avatarId,
  expression,
  animation,
  backgroundMode,
  cameraPreset,
  webcamActive,
  webcamLoading,
  webcamError,
  lipLevel,
  micError,
  onSetExpression,
  onTriggerMotion,
  onUpdateAnimation,
  onChangeLipSyncMode,
  onChangeBackground,
  onChangeCameraPreset,
  onToggleWebcam,
}: ControlPanelProps) {
  const [copied, setCopied] = useState(false);

  const obsBgParam =
    backgroundMode === 'green' || backgroundMode === 'blue' ? backgroundMode : 'transparent';
  const obsUrl = `${window.location.origin}${window.location.pathname}?obs=1&avatar=${encodeURIComponent(avatarId)}&view=${cameraPreset}&bg=${obsBgParam}`;

  const copyObsUrl = async () => {
    try {
      await navigator.clipboard.writeText(obsUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <aside className="side-panel right">
      <div className="panel-header">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sliders size={14} color="#22d3ee" />
          动作与演播控制
        </span>
      </div>

      <div className="panel-scroll">
        {/* Live Webcam Face Tracking */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Camera size={13} color="#22d3ee" />
              实时面捕驱动 (MediaPipe)
            </span>
            <span className="hotkey">{webcamActive ? '追踪中' : '按需加载'}</span>
          </div>
          <button
            className={`btn ${webcamActive ? 'btn-primary' : ''}`}
            disabled={webcamLoading}
            onClick={onToggleWebcam}
            style={{ width: '100%' }}
          >
            {webcamActive ? <CameraOff size={13} /> : <Camera size={13} />}
            {webcamLoading
              ? '正在加载面捕模型...'
              : webcamActive
                ? '关闭摄像头实时面捕'
                : '开启摄像头实时面捕'}
          </button>
          {webcamError && (
            <div style={{ fontSize: 11, color: '#FDA4AF' }}>{webcamError}</div>
          )}
        </div>

        {/* Expressions */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Smile size={13} color="#22d3ee" />
              表情切换
            </span>
            <span className="hotkey">快捷键 1-5</span>
          </div>
          <div className="expr-grid">
            {EXPRESSIONS.map((item) => (
              <button
                key={item.id}
                className={`expr-btn ${expression === item.id ? 'active' : ''}`}
                onClick={() => onSetExpression(item.id)}
              >
                <span>{item.label}</span>
                <span className="hotkey">[{item.key}]</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Motions */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} color="#22d3ee" />
              互动动作
            </span>
            <span className="hotkey">点击角色也可触发</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('tilt_cute')}>
              歪头杀
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('happy_sway')}>
              开心晃晃
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('curious_peek')}>
              凑近看你
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('shy_fidget')}>
              害羞扭捏
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('excited_hop')}>
              惊喜蹦跳
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('cheerful_greet')}>
              元气点头
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('headpat')}>
              摸头 Headpat
            </button>
            <button className="btn btn-xs" onClick={() => onTriggerMotion('blink')}>
              眨眼 Blink
            </button>
          </div>
        </div>

        {/* Voice & Lip-Sync */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Activity size={13} color="#22d3ee" />
              语音与口型驱动
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            <button
              className={`btn btn-xs ${animation.lipSyncMode === 'off' ? 'btn-primary' : ''}`}
              onClick={() => onChangeLipSyncMode('off')}
            >
              <MicOff size={12} />
              关闭
            </button>
            <button
              className={`btn btn-xs ${animation.lipSyncMode === 'simulate' ? 'btn-primary' : ''}`}
              onClick={() => onChangeLipSyncMode('simulate')}
            >
              <Radio size={12} />
              模拟说话
            </button>
            <button
              className={`btn btn-xs ${animation.lipSyncMode === 'mic' ? 'btn-primary' : ''}`}
              onClick={() => onChangeLipSyncMode('mic')}
            >
              <Mic size={12} />
              麦克风
            </button>
          </div>

          <div className="meter-bar" title="实时口型强度">
            <div className="meter-fill" style={{ width: `${Math.round(lipLevel * 100)}%` }} />
          </div>

          {micError && (
            <div style={{ fontSize: 11, color: '#FDA4AF' }}>{micError}</div>
          )}

          <div className="slider-row">
            <div className="slider-label">
              <span>口型灵敏度</span>
              <span className="slider-value">{animation.lipSyncGain.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={animation.lipSyncGain}
              onChange={(e) =>
                onUpdateAnimation({ lipSyncGain: Number(e.target.value) })
              }
            />
          </div>
        </div>

        {/* Animation & Physics Sliders */}
        <div className="section-card">
          <div className="section-title">动画与物理参数</div>

          <div className="toggle-row">
            <span>鼠标视线追踪</span>
            <input
              type="checkbox"
              checked={animation.mouseFollow}
              onChange={(e) => onUpdateAnimation({ mouseFollow: e.target.checked })}
            />
          </div>

          <div className="toggle-row">
            <span>自然自动眨眼</span>
            <input
              type="checkbox"
              checked={animation.autoBlink}
              onChange={(e) => onUpdateAnimation({ autoBlink: e.target.checked })}
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>整体动画速度</span>
              <span className="slider-value">{animation.speed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.0}
              step={0.05}
              value={animation.speed}
              onChange={(e) => onUpdateAnimation({ speed: Number(e.target.value) })}
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>呼吸起伏幅度</span>
              <span className="slider-value">{animation.breathingAmp.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.2}
              step={0.05}
              value={animation.breathingAmp}
              onChange={(e) =>
                onUpdateAnimation({ breathingAmp: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>头部转动幅度</span>
              <span className="slider-value">{animation.headTurnRange.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.8}
              step={0.05}
              value={animation.headTurnRange}
              onChange={(e) =>
                onUpdateAnimation({ headTurnRange: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>眼球追视范围</span>
              <span className="slider-value">{animation.eyeTrackRange.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.8}
              step={0.05}
              value={animation.eyeTrackRange}
              onChange={(e) =>
                onUpdateAnimation({ eyeTrackRange: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>头发/饰品物理幅度</span>
              <span className="slider-value">{animation.hairPhysicsAmp.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.2}
              step={0.05}
              value={animation.hairPhysicsAmp}
              onChange={(e) =>
                onUpdateAnimation({ hairPhysicsAmp: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-row">
            <div className="slider-label">
              <span>眨眼频率</span>
              <span className="slider-value">{animation.blinkRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.2}
              step={0.05}
              value={animation.blinkRate}
              onChange={(e) => onUpdateAnimation({ blinkRate: Number(e.target.value) })}
            />
          </div>
        </div>

        {/* OBS & Stage Background */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Video size={13} color="#22d3ee" />
              景别机位与 OBS 出镜
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              className={`btn btn-xs ${cameraPreset === 'bust' ? 'btn-primary' : ''}`}
              onClick={() => onChangeCameraPreset('bust')}
            >
              <User size={12} />
              半身特写
            </button>
            <button
              className={`btn btn-xs ${cameraPreset === 'full' ? 'btn-primary' : ''}`}
              onClick={() => onChangeCameraPreset('full')}
            >
              <Maximize size={12} />
              全身展示
            </button>
          </div>

          <select
            className="select-input"
            aria-label="舞台背景模式"
            value={backgroundMode}
            onChange={(e) => onChangeBackground(e.target.value as BackgroundMode)}
          >
            <option value="starlight">星夜柔光氛围 (默认展示)</option>
            <option value="grid">科技暗色网格 (编辑工作台)</option>
            <option value="checker">透明棋盘格预览</option>
            <option value="transparent">纯透明背景</option>
            <option value="green">抠像绿幕 (Chroma Green)</option>
            <option value="blue">抠像蓝幕 (Chroma Blue)</option>
          </select>

          <button className="btn btn-primary" onClick={copyObsUrl}>
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? '已复制 OBS 浏览器源链接' : '复制 OBS 浏览器源 URL'}
          </button>

          <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.45 }}>
            在 OBS 中添加「浏览器源」并粘贴此链接（推荐 1080×1080），即可直接获得透明背景实时虚拟形象。
          </div>
        </div>
      </div>
    </aside>
  );
}
