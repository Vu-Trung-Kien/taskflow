import { useState, type FormEvent } from 'react';
import type { Project, ProjectRole } from '../../types';
import { RoleBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { projectApi } from '../../api';
import {
  ArchiveIcon,
  SettingsIcon,
} from '../icons';

interface ProjectHeaderProps {
  project: Project;
  userRole: ProjectRole;
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onArchive: () => Promise<void>;
}

export function ProjectHeader({
  project,
  userRole,
  canManage,
  onRefresh,
  onArchive,
}: ProjectHeaderProps) {
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [error, setError] = useState('');

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await projectApi.update(project.id, {
        name: String(form.get('name') ?? '').trim(),
        description: String(form.get('description') ?? '').trim() || null,
      });
      setEditModalOpen(false);
      await onRefresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể cập nhật dự án.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmArchive() {
    setArchiving(true);
    try {
      await onArchive();
    } finally {
      setArchiving(false);
      setArchiveModalOpen(false);
    }
  }

  return (
    <header className="tf-workspace-header-card">
      <div className="tf-workspace-header-main">
        <div className="tf-project-info">
          <div className="tf-project-title-row">
            <h1 className="tf-project-heading">{project.name}</h1>
            <RoleBadge role={userRole} />
          </div>
          {project.description && <p className="tf-project-description-text">{project.description}</p>}
        </div>

        <div className="tf-workspace-actions">
          {canManage && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={<SettingsIcon size={15} />}
                onClick={() => setEditModalOpen(true)}
              >
                Cài đặt
              </Button>
              <Button
                variant="quiet"
                size="sm"
                icon={<ArchiveIcon size={15} />}
                onClick={() => setArchiveModalOpen(true)}
                className="tf-text-danger"
              >
                Lưu trữ
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Edit Project Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Chỉnh sửa thông tin dự án"
        description="Cập nhật tên và mô tả chi tiết của dự án."
      >
        <form onSubmit={handleSaveSettings} className="tf-modal-form">
          {error && (
            <div className="tf-alert tf-alert-error" role="alert">
              {error}
            </div>
          )}
          <div className="tf-field-group">
            <label htmlFor="edit-name" className="tf-field-label required">
              Tên dự án
            </label>
            <input
              id="edit-name"
              name="name"
              className="tf-input"
              defaultValue={project.name}
              maxLength={120}
              required
            />
          </div>
          <div className="tf-field-group">
            <label htmlFor="edit-desc" className="tf-field-label">
              Mô tả dự án
            </label>
            <textarea
              id="edit-desc"
              name="description"
              className="tf-textarea"
              defaultValue={project.description ?? ''}
              maxLength={10000}
              rows={4}
            />
          </div>
          <div className="tf-modal-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditModalOpen(false)}
              disabled={saving}
            >
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Archive Modal */}
      <ConfirmModal
        isOpen={archiveModalOpen}
        onClose={() => setArchiveModalOpen(false)}
        onConfirm={handleConfirmArchive}
        title="Lưu trữ dự án"
        message={`Bạn có chắc chắn muốn lưu trữ dự án "${project.name}"? Dự án sẽ bị ẩn khỏi danh sách chính nhưng bạn vẫn có thể khôi phục lại từ kho lưu trữ.`}
        confirmLabel="Lưu trữ dự án"
        variant="danger"
        loading={archiving}
      />
    </header>
  );
}
