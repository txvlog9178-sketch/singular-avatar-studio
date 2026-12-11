import { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ROLE_LABELS,
  type AttachTarget,
  type LayerConfig,
  type LayerRole,
} from '../types/avatar';

interface LayerPanelProps {
  layers: LayerConfig[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<LayerConfig>) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (id: string) => void;
  onReplaceLayerAsset: (layer: LayerConfig, file: File) => void;
  onAddLayersFromFiles: (files: File[]) => void;
}

export function LayerPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onMoveLayer,
  onDeleteLayer,
  onReplaceLayerAsset,
  onAddLayersFromFiles,
}: LayerPanelProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  // Display top-most layer first (highest zIndex at top)
  const sorted = [...layers].sort((a, b) => b.zIndex - a.zIndex);
  const selected = layers.find((l) => l.id === selectedLayerId) ?? sorted[0] ?? null;

  return (
    <aside className="side-panel">
      <div className="panel-header">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Layers size={14} color="#22d3ee" />
          图层与部件 ({layers.length})
        </span>
        <button
          className="btn btn-xs"
          onClick={() => addInputRef.current?.click()}
          title="向当前角色追加 PNG 图层"
        >
          <ImagePlus size={12} />
          追加图层
        </button>
        <input
          ref={addInputRef}
          type="file"
          accept=".png"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) {
              onAddLayersFromFiles(Array.from(e.target.files));
              e.target.value = '';
            }
          }}
        />
      </div>

      <div className="panel-scroll">
        <div className="section-card" style={{ padding: 8, gap: 4 }}>
          {sorted.map((layer) => {
            const isSelected = selected?.id === layer.id;
            return (
              <div
                key={layer.id}
                className={`layer-item ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectLayer(layer.id)}
              >
                <button
                  className="btn btn-icon btn-xs"
                  style={{ border: 'none', background: 'transparent' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateLayer(layer.id, { visible: !layer.visible });
                  }}
                  title={layer.visible ? '隐藏图层' : '显示图层'}
                >
                  {layer.visible ? (
                    <Eye size={13} color="#22d3ee" />
                  ) : (
                    <EyeOff size={13} color="#64748b" />
                  )}
                </button>

                <span
                  className="layer-name"
                  style={{ opacity: layer.visible ? 1 : 0.45 }}
                  title={layer.filename}
                >
                  {layer.name}
                </span>

                <span className="role-chip">{layer.role}</span>
              </div>
            );
          })}
        </div>

        {selected && (
          <div className="section-card">
            <div className="section-title">
              <span>图层属性 · {selected.name}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  className="btn btn-icon btn-xs"
                  onClick={() => onMoveLayer(selected.id, 'up')}
                  title="上移一层 (zIndex +)"
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  className="btn btn-icon btn-xs"
                  onClick={() => onMoveLayer(selected.id, 'down')}
                  title="下移一层 (zIndex -)"
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  className="btn btn-icon btn-xs"
                  onClick={() => onDeleteLayer(selected.id)}
                  title="移除图层"
                  style={{ color: '#FDA4AF' }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            <div className="slider-row">
              <span className="slider-label">部件语义角色 (自动绑定依据)</span>
              <select
                className="select-input"
                value={selected.role}
                onChange={(e) =>
                  onUpdateLayer(selected.id, { role: e.target.value as LayerRole })
                }
              >
                {Object.entries(ROLE_LABELS).map(([role, label]) => (
                  <option key={role} value={role}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="slider-row">
              <span className="slider-label">跟随骨骼节点</span>
              <select
                className="select-input"
                value={selected.attachTo}
                onChange={(e) =>
                  onUpdateLayer(selected.id, { attachTo: e.target.value as AttachTarget })
                }
              >
                <option value="head">头部 (Head)</option>
                <option value="body">身体 (Body)</option>
                <option value="root">根容器 (Root)</option>
              </select>
            </div>

            <div className="slider-row">
              <div className="slider-label">
                <span>X 偏移</span>
                <span className="slider-value">{selected.x}px</span>
              </div>
              <input
                type="range"
                min={-300}
                max={300}
                step={1}
                value={selected.x}
                onChange={(e) => onUpdateLayer(selected.id, { x: Number(e.target.value) })}
              />
            </div>

            <div className="slider-row">
              <div className="slider-label">
                <span>Y 偏移</span>
                <span className="slider-value">{selected.y}px</span>
              </div>
              <input
                type="range"
                min={-300}
                max={300}
                step={1}
                value={selected.y}
                onChange={(e) => onUpdateLayer(selected.id, { y: Number(e.target.value) })}
              />
            </div>

            <div className="slider-row">
              <div className="slider-label">
                <span>缩放 (Scale)</span>
                <span className="slider-value">{selected.scaleX.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.01}
                value={selected.scaleX}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  onUpdateLayer(selected.id, { scaleX: s, scaleY: s });
                }}
              />
            </div>

            <div className="slider-row">
              <div className="slider-label">
                <span>2.5D 景深 (Depth)</span>
                <span className="slider-value">{selected.depth.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.02}
                value={selected.depth}
                onChange={(e) =>
                  onUpdateLayer(selected.id, { depth: Number(e.target.value) })
                }
              />
            </div>

            <div className="slider-row">
              <div className="slider-label">
                <span>透明度</span>
                <span className="slider-value">{Math.round(selected.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={selected.opacity}
                onChange={(e) =>
                  onUpdateLayer(selected.id, { opacity: Number(e.target.value) })
                }
              />
            </div>

            <div className="toggle-row">
              <span>柔体物理摆动</span>
              <input
                type="checkbox"
                checked={selected.physics.enabled}
                onChange={(e) =>
                  onUpdateLayer(selected.id, {
                    physics: { ...selected.physics, enabled: e.target.checked },
                  })
                }
              />
            </div>

            {selected.physics.enabled && (
              <>
                <div className="slider-row">
                  <div className="slider-label">
                    <span>摆动幅度</span>
                    <span className="slider-value">
                      {selected.physics.swayAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={2.5}
                    step={0.05}
                    value={selected.physics.swayAmp}
                    onChange={(e) =>
                      onUpdateLayer(selected.id, {
                        physics: {
                          ...selected.physics,
                          swayAmp: Number(e.target.value),
                        },
                      })
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-label">
                    <span>弹性刚度 (Stiffness)</span>
                    <span className="slider-value">{selected.physics.stiffness}</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={260}
                    step={5}
                    value={selected.physics.stiffness}
                    onChange={(e) =>
                      onUpdateLayer(selected.id, {
                        physics: {
                          ...selected.physics,
                          stiffness: Number(e.target.value),
                        },
                      })
                    }
                  />
                </div>
              </>
            )}

            <button
              className="btn"
              style={{ width: '100%', marginTop: 4 }}
              onClick={() => replaceInputRef.current?.click()}
            >
              <Upload size={13} />
              替换此图层 PNG
            </button>
            <input
              ref={replaceInputRef}
              type="file"
              accept=".png"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onReplaceLayerAsset(selected, file);
                  e.target.value = '';
                }
              }}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
