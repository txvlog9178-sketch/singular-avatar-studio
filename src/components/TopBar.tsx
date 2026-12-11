import {
  FolderPlus,
  LayoutGrid,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { isStaticBuiltinAvatar } from '../services/avatarApi';
import type { AvatarSummary } from '../types/avatar';

interface TopBarProps {
  avatars: AvatarSummary[];
  currentId: string;
  dirty: boolean;
  saving: boolean;
  isFullscreen: boolean;
  isStaticMode?: boolean;
  onSelectAvatar: (id: string) => void;
  onOpenImport: () => void;
  onSave: () => void;
  onDeleteCurrent: () => void;
  onOpenObs: () => void;
  onToggleFullscreen: () => void;
  onBackToShowcase: () => void;
}

export function TopBar({
  avatars,
  currentId,
  dirty,
  saving,
  isFullscreen,
  isStaticMode = false,
  onSelectAvatar,
  onOpenImport,
  onSave,
  onDeleteCurrent,
  onOpenObs,
  onToggleFullscreen,
  onBackToShowcase,
}: TopBarProps) {
  const isBuiltin = isStaticMode
    ? isStaticBuiltinAvatar(currentId)
    : currentId === 'singular-nova' || currentId === 'singular-echo';

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <div className="brand-mark">
          <Sparkles size={16} color="#06121E" strokeWidth={2.4} />
        </div>
        <span className="brand-title">SinGular Avatar Studio</span>
        <span className="brand-badge">Live2D-Style Web</span>
      </div>

      <div className="topbar-center">
        <select
          className="select-input topbar-avatar-select"
          aria-label="选择角色项目"
          value={currentId}
          onChange={(e) => onSelectAvatar(e.target.value)}
        >
          {avatars.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.layerCount} 图层)
            </option>
          ))}
        </select>

        <button className="btn btn-primary" onClick={onOpenImport}>
          <FolderPlus size={14} />
          新建 / 导入角色
        </button>

        {!isBuiltin && currentId && (
          <button
            className="btn btn-icon"
            title="删除当前自定义角色"
            onClick={onDeleteCurrent}
            style={{ color: '#FDA4AF' }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <div className="topbar-actions">
        <button
          className={`btn ${dirty ? 'btn-primary' : ''}`}
          onClick={onSave}
          disabled={saving || !currentId}
        >
          <Save size={14} />
          {saving ? '保存中...' : dirty ? '保存配置 *' : '已保存'}
        </button>

        <button className="btn" onClick={onBackToShowcase} title="返回沉浸式展示页">
          <LayoutGrid size={14} />
          沉浸展示页
        </button>

        <button className="btn" onClick={onOpenObs} title="打开 OBS 独立透明预览页">
          <MonitorPlay size={14} />
          OBS 预览
        </button>

        <button
          className="btn btn-icon"
          onClick={onToggleFullscreen}
          title={isFullscreen ? '退出全屏' : '全屏展示'}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>
    </header>
  );
}
