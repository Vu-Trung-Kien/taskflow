import { useState, type FormEvent } from 'react';
import type { ProjectMember, ProjectRole } from '../../types';
import { projectApi, ApiError } from '../../api';
import { Avatar } from '../ui/Avatar';
import { RoleBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ConfirmModal } from '../ui/ConfirmModal';
import {
  UserPlusIcon,
  ShieldIcon,
  TrashIcon,
  AlertCircleIcon,
} from '../icons';

export const roleLabels: Record<ProjectRole, string> = {
  OWNER: 'Chủ dự án',
  MEMBER: 'Thành viên',
  VIEWER: 'Người xem',
};

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

interface MembersPanelProps {
  projectId: string;
  members: ProjectMember[];
  currentUserId: string;
  canManage: boolean;
  onChanged: () => Promise<void>;
}

export function MembersPanel({
  projectId,
  members,
  currentUserId,
  canManage,
  onChanged,
}: MembersPanelProps) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState('');

  // Modals for confirmation
  const [removeMemberTarget, setRemoveMemberTarget] = useState<ProjectMember | null>(null);
  const [transferOwnerTarget, setTransferOwnerTarget] = useState<ProjectMember | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError('');
    setSaving(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await projectApi.addMember(
        projectId,
        String(form.get('email') ?? '').trim(),
        String(form.get('role') ?? 'MEMBER') as 'MEMBER' | 'VIEWER',
      );
      setInviteOpen(false);
      await onChanged();
    } catch (requestError) {
      setInviteError(messageOf(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(userId: string, newRole: 'MEMBER' | 'VIEWER') {
    setError('');
    try {
      await projectApi.updateMember(projectId, userId, newRole);
      await onChanged();
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  }

  async function handleConfirmRemoveMember() {
    if (!removeMemberTarget) return;
    setActionLoading(true);
    setError('');
    try {
      await projectApi.removeMember(projectId, removeMemberTarget.userId);
      setRemoveMemberTarget(null);
      await onChanged();
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmTransferOwner() {
    if (!transferOwnerTarget) return;
    setActionLoading(true);
    setError('');
    try {
      await projectApi.transferOwner(projectId, transferOwnerTarget.userId);
      setTransferOwnerTarget(null);
      await onChanged();
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <section className="tf-members-layout" aria-label="Quản lý thành viên">
      <div className="tf-members-header">
        <h2 className="tf-members-title">Thành viên dự án</h2>
        {canManage && (
          <Button variant="primary" icon={<UserPlusIcon size={16} />} onClick={() => {
            setInviteError('');
            setInviteOpen(true);
          }}>
            Thêm thành viên
          </Button>
        )}
      </div>

      {error && (
        <div className="tf-alert tf-alert-error" role="alert">
          <AlertCircleIcon size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Members List Card */}
      <div className="tf-data-table">
        <table className="tf-table tf-members-table" aria-label="Thành viên dự án">
          <thead>
            <tr>
              <th scope="col">Tên</th>
              <th scope="col">Email</th>
              <th scope="col">Vai trò</th>
              {canManage && <th scope="col" className="tf-text-right">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
          {members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const displayName = member.user.name || member.user.email;

            return (
              <tr key={member.userId}>
                <th scope="row">
                  <div className="tf-member-user-cell">
                    <Avatar name={member.user.name} email={member.user.email} size="sm" />
                    <span className="tf-member-name">{displayName}</span>
                    {isSelf && <span className="tf-self-tag">Bạn</span>}
                  </div>
                </th>
                <td>{member.user.email}</td>
                <td>
                  {canManage && member.role !== 'OWNER' ? (
                      <select
                        aria-label={`Vai trò của ${member.user.email}`}
                        value={member.role}
                        onChange={(e) =>
                          void handleRoleChange(
                            member.userId,
                            e.target.value as 'MEMBER' | 'VIEWER',
                          )
                        }
                        className="tf-select tf-role-select"
                      >
                        <option value="MEMBER">Thành viên</option>
                        <option value="VIEWER">Người xem</option>
                      </select>

                  ) : <RoleBadge role={member.role} />}
                </td>
                {canManage && (
                  <td className="tf-text-right">
                    {member.role !== 'OWNER' && (
                      <div className="tf-member-controls">
                        <Button variant="quiet" size="sm" icon={<ShieldIcon size={14} />} onClick={() => setTransferOwnerTarget(member)}>
                          Chuyển quyền
                        </Button>
                        <Button variant="quiet" size="sm" icon={<TrashIcon size={14} />} className="tf-text-danger" onClick={() => setRemoveMemberTarget(member)}>
                          Xóa
                        </Button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
          </tbody>
        </table>
      </div>

      <Modal isOpen={canManage && inviteOpen} onClose={() => setInviteOpen(false)} title="Mời thành viên mới">
        <form onSubmit={handleAddMember} className="tf-modal-form">
          {inviteError && <div className="tf-alert tf-alert-error" role="alert">{inviteError}</div>}
          <div className="tf-field-group">
            <label className="tf-field-label" htmlFor="invite-email">Email của tài khoản đã đăng ký</label>
            <input id="invite-email" type="email" name="email" required className="tf-input" autoFocus />
          </div>
          <div className="tf-field-group">
            <label className="tf-field-label" htmlFor="invite-role">Vai trò</label>
            <select id="invite-role" name="role" defaultValue="MEMBER" className="tf-select">
              <option value="MEMBER">Thành viên</option>
              <option value="VIEWER">Người xem</option>
            </select>
          </div>
          <div className="tf-modal-actions">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)} disabled={saving}>Hủy</Button>
            <Button type="submit" variant="primary" loading={saving}>Thêm thành viên</Button>
          </div>
        </form>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(removeMemberTarget)}
        onClose={() => setRemoveMemberTarget(null)}
        onConfirm={handleConfirmRemoveMember}
        title="Xóa thành viên"
        message={`Bạn có chắc muốn xóa "${removeMemberTarget?.user.name || removeMemberTarget?.user.email}" khỏi dự án này không? Thành viên sẽ mất quyền truy cập toàn bộ công việc và tài liệu của dự án.`}
        confirmLabel="Xóa khỏi dự án"
        variant="danger"
        loading={actionLoading}
      />

      {/* Transfer Ownership Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(transferOwnerTarget)}
        onClose={() => setTransferOwnerTarget(null)}
        onConfirm={handleConfirmTransferOwner}
        title="Chuyển quyền Chủ dự án"
        message={`Bạn có chắc chắn muốn chuyển quyền Chủ dự án (OWNER) cho "${transferOwnerTarget?.user.name || transferOwnerTarget?.user.email}" không? Sau khi chuyển, bạn sẽ trở thành Thành viên (MEMBER) thông thường và không còn quyền xóa hoặc lưu trữ dự án này.`}
        confirmLabel="Chuyển quyền chủ dự án"
        variant="primary"
        loading={actionLoading}
      />
    </section>
  );
}
