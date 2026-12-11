import { useRef, useState } from 'react';
import { FileArchive, Layers, UploadCloud, X } from 'lucide-react';
import {
  buildProjectFromImport,
  parseImageFiles,
  parsePsdFile,
  parseZipFile,
  type ImportBundleResult,
} from '../services/assetImporter';
import { createAvatarProject } from '../services/avatarApi';
import { ROLE_LABELS, type AvatarProject, type LayerRole } from '../types/avatar';

interface ImportModalProps {
  initialFiles?: File[] | null;
  onClose: () => void;
  onCreated: (project: AvatarProject) => void;
}

export function ImportModal({ initialFiles, onClose, onCreated }: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bundle, setBundle] = useState<ImportBundleResult | null>(null);
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      let result: ImportBundleResult;
      const psdFile = files.find((f) => f.name.toLowerCase().endsWith('.psd'));
      const zipFile = files.find((f) => f.name.toLowerCase().endsWith('.zip'));

      if (psdFile) {
        result = await parsePsdFile(psdFile);
      } else if (zipFile) {
        result = await parseZipFile(zipFile);
      } else {
        result = await parseImageFiles(files);
      }

      if (result.items.length === 0) {
        throw new Error('未检测到可用的透明 PNG 图层或 PSD 可见图层');
      }

      setBundle(result);
      setProjectName(result.suggestedName);
    } catch (err: any) {
      setError(err?.message || '解析素材失败');
    } finally {
      setLoading(false);
    }
  };

  // Handle files dropped onto the main stage
  if (initialFiles && initialFiles.length > 0 && !bundle && !loading && !error) {
    void processFiles(initialFiles);
  }

  const handleRoleChange = (index: number, role: LayerRole) => {
    if (!bundle) return;
    const next = [...bundle.items];
    next[index] = { ...next[index], role };
    setBundle({ ...bundle, items: next });
  };

  const handleConfirm = async () => {
    if (!bundle) return;
    setLoading(true);
    setError(null);
    try {
      const config = buildProjectFromImport(projectName, bundle);
      const created = await createAvatarProject({
        name: projectName.trim() || 'New Avatar',
        config,
        assets: bundle.items.map((item) => ({
          filename: item.filename,
          dataUrl: item.dataUrl,
        })),
      });
      onCreated(created);
    } catch (err: any) {
      setError(err?.message || '保存新角色失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header" style={{ padding: '14px 18px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f1f5f9' }}>
            <FileArchive size={16} color="#22d3ee" />
            导入新角色 (PNG 多图 / ZIP 包 / PSD 分层)
          </span>
          <button className="btn btn-icon btn-xs" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="panel-scroll" style={{ padding: 18 }}>
          {!bundle ? (
            <div
              className="drop-zone"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void processFiles(Array.from(e.dataTransfer.files));
              }}
            >
              <UploadCloud size={32} color="#22d3ee" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
                点击选择或拖拽素材文件到此区域
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                支持多选透明 PNG 部件、`.singular.zip` / `.zip` 压缩包，或直接导入 `.psd` 分层文件。
                <br />
                建议使用相同画布尺寸导出（如 1024×1280），系统将自动对齐并识别五官与头发物理层。
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".png,.zip,.psd"
                hidden
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void processFiles(Array.from(e.target.files));
                  }
                }}
              />
            </div>
          ) : (
            <>
              <div className="slider-row">
                <span className="slider-label">角色名称</span>
                <input
                  className="text-input"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="输入角色名称，如：SinGular Luna"
                />
              </div>

              <div className="section-card" style={{ maxHeight: 300, overflowY: 'auto' }}>
                <div className="section-title">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Layers size={13} color="#22d3ee" />
                    自动识别图层 ({bundle.items.length} 个部件 · {bundle.canvasWidth}×{bundle.canvasHeight})
                  </span>
                </div>

                {bundle.items.map((item, idx) => (
                  <div
                    key={item.filename}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 180px',
                      gap: 10,
                      alignItems: 'center',
                      padding: '4px 0',
                      borderBottom: '1px solid rgba(255,255,255,0.04)',
                    }}
                  >
                    <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.displayName} <span style={{ color: 'var(--text-muted)' }}>({item.filename})</span>
                    </span>
                    <select
                      className="select-input"
                      style={{ height: 28, fontSize: 11 }}
                      value={item.role}
                      onChange={(e) => handleRoleChange(idx, e.target.value as LayerRole)}
                    >
                      {Object.entries(ROLE_LABELS).map(([role, label]) => (
                        <option key={role} value={role}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </>
          )}

          {loading && (
            <div style={{ fontSize: 12, color: 'var(--accent)', textAlign: 'center' }}>
              正在解析图层并生成透明对齐素材...
            </div>
          )}

          {error && (
            <div style={{ fontSize: 12, color: '#FDA4AF', textAlign: 'center' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button className="btn" onClick={onClose}>
              取消
            </button>
            {bundle && (
              <button
                className="btn btn-primary"
                disabled={loading}
                onClick={handleConfirm}
              >
                创建角色并加载到舞台
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
