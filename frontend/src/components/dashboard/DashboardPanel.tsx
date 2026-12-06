import { useEffect, useState } from 'react';
import type { ProjectMetrics, TaskPriority, TaskStatus } from '../../types';
import { projectApi, ApiError } from '../../api';
import { Avatar } from '../ui/Avatar';
import { RoleBadge, PriorityBadge, statusConfig } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  DownloadIcon,
  RefreshCwIcon,
  MessageSquareIcon,
  PaperclipIcon,
  AlertCircleIcon,
  Loader2Icon,
} from '../icons';

export const statusLabels: Record<TaskStatus, string> = {
  TODO: 'Cần làm',
  IN_PROGRESS: 'Đang làm',
  DONE: 'Hoàn tất',
  BLOCKED: 'Bị chặn',
};

export const priorityLabels: Record<TaskPriority, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
};

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

interface DashboardPanelProps {
  projectId: string;
  onNavigateToTasks: (filters?: { status?: string; priority?: string }) => void;
  onExportCsv?: () => Promise<void>;
  exporting?: boolean;
}

export function DashboardPanel({
  projectId,
  onNavigateToTasks,
  onExportCsv,
  exporting = false,
}: DashboardPanelProps) {
  const [metrics, setMetrics] = useState<ProjectMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadMetrics() {
    setLoading(true);
    setError('');
    try {
      const data = await projectApi.metrics(projectId);
      setMetrics(data);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMetrics();
  }, [projectId]);

  if (loading && !metrics) {
    return (
      <div className="tf-dashboard-loading">
        <Loader2Icon size={32} className="animate-spin tf-text-primary" />
        <p>Đang tổng hợp số liệu phân tích dự án...</p>
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="tf-alert tf-alert-error" role="alert">
        <AlertCircleIcon size={18} />
        <span>{error}</span>
        <Button variant="outline" size="sm" onClick={() => void loadMetrics()}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (!metrics) return null;

  const { tasks, members, activity } = metrics;
  const total = tasks.total;

  return (
    <section className="tf-dashboard-layout" aria-label="Báo cáo phân tích">
      {/* Dashboard Top Header */}
      <div className="tf-dashboard-header">
        <h2 className="tf-dashboard-title">Tổng quan dự án</h2>

        <div className="tf-dashboard-header-actions">
          {onExportCsv && (
            <Button
              variant="outline"
              size="sm"
              icon={<DownloadIcon size={15} />}
              onClick={() => void onExportCsv()}
              loading={exporting}
              title="Xuất dữ liệu dự án sang file CSV"
            >
              Xuất CSV
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCwIcon size={15} className={loading ? 'animate-spin' : ''} />}
            onClick={() => void loadMetrics()}
            disabled={loading}
          >
            Làm mới số liệu
          </Button>
        </div>
      </div>

      {error && (
        <div className="tf-alert tf-alert-error" role="alert">
          <AlertCircleIcon size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="tf-metric-cards-grid">
        <button type="button" className="tf-metric-card" onClick={() => onNavigateToTasks({ status: '', priority: '' })}>
          <span className="tf-metric-card-label">Tổng công việc</span>
          <strong className="tf-metric-card-value">{total}</strong>
        </button>
        <button type="button" className="tf-metric-card" onClick={() => onNavigateToTasks({ status: 'DONE', priority: '' })}>
          <span className="tf-metric-card-label">Hoàn tất</span>
          <strong className="tf-metric-card-value">{tasks.byStatus.DONE}</strong>
        </button>
        <div className="tf-metric-card">
          <span className="tf-metric-card-label">Quá hạn</span>
          <strong className="tf-metric-card-value">{tasks.overdue}</strong>
          <span className="tf-text-muted">{tasks.dueSoon} việc đến hạn trong 7 ngày</span>
        </div>
      </div>

      <div className="tf-dashboard-card">
        <div className="tf-card-header-row">
          <div>
            <h3 className="tf-card-title">Tiến độ tổng thể dự án</h3>
            <p className="tf-card-subtitle">{tasks.byStatus.DONE} / {total} công việc đã hoàn tất</p>
          </div>
          <strong className="tf-progress-badge-large">{tasks.completionRate}%</strong>
        </div>
        <div className="tf-progress-bar-track tf-status-breakdown" aria-hidden="true">
          {(['DONE', 'IN_PROGRESS', 'TODO', 'BLOCKED'] as const).map((status) => (
            <span
              key={status}
              className={`tf-status-segment status-${status.toLowerCase().replace('_', '-')}`}
              style={{ flexGrow: tasks.byStatus[status] }}
            />
          ))}
        </div>
        <div className="tf-progress-summary-row">
          {(['DONE', 'IN_PROGRESS', 'TODO', 'BLOCKED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              className="tf-progress-meta-item"
              onClick={() => onNavigateToTasks({ status, priority: '' })}
            >
              <span className="tf-meta-dot" style={{ backgroundColor: statusConfig[status].dot }} aria-hidden="true" />
              {statusLabels[status]} <strong>{tasks.byStatus[status]}</strong>
            </button>
          ))}
        </div>
      </div>

      {/* Team Workload Table */}
      <div className="tf-dashboard-card">
        <div className="tf-card-header-row">
          <div>
            <h3 className="tf-card-title">Phân bổ công việc theo thành viên</h3>
            <p className="tf-card-subtitle">
              Tổng số {members.total} thành viên tham gia thực hiện dự án
            </p>
          </div>
          <div className="tf-activity-summary-tags">
            <span className="tf-activity-chip">
              <MessageSquareIcon size={14} /> {activity.totalComments} bình luận
            </span>
            <span className="tf-activity-chip">
              <PaperclipIcon size={14} /> {activity.totalAttachments} tệp đính kèm
            </span>
          </div>
        </div>

        <div className="tf-table-container">
          <table className="tf-table">
            <thead>
              <tr>
                <th>Thành viên</th>
                <th>Vai trò</th>
                <th className="tf-text-center">Được giao</th>
                <th className="tf-text-center">Đã xong</th>
                <th className="tf-text-center">Quá hạn</th>
                <th className="tf-text-right">Tỷ lệ hoàn thành</th>
              </tr>
            </thead>
            <tbody>
              {members.breakdown.map((m) => {
                const completion =
                  m.assignedTasks > 0
                    ? Math.round((m.completedTasks / m.assignedTasks) * 100)
                    : 0;

                return (
                  <tr key={m.userId}>
                    <td>
                      <div className="tf-user-table-cell">
                        <Avatar name={m.name} email={m.email} size="sm" />
                        <div className="tf-user-info-text">
                          <strong className="tf-user-primary-name">{m.name || m.email}</strong>
                          {m.name && <span className="tf-user-secondary-email">{m.email}</span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <RoleBadge role={m.role} />
                    </td>
                    <td className="tf-text-center font-semibold">{m.assignedTasks}</td>
                    <td className="tf-text-center tf-text-success font-semibold">
                      {m.completedTasks}
                    </td>
                    <td className="tf-text-center">
                      {m.overdueTasks > 0 ? (
                        <span className="tf-badge tf-badge-danger">{m.overdueTasks}</span>
                      ) : (
                        <span className="tf-text-muted">0</span>
                      )}
                    </td>
                    <td className="tf-text-right">
                      <div className="tf-member-progress-wrap">
                        <span className="tf-percent-text">
                          {m.assignedTasks > 0 ? `${completion}%` : '—'}
                        </span>
                        {m.assignedTasks > 0 && (
                          <div className="tf-mini-progress-track">
                            <div
                              className="tf-mini-progress-fill"
                              style={{ width: `${completion}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {/* Priority Distribution */}
      <div className="tf-dashboard-card">
        <div className="tf-card-header-row">
          <div>
            <h3 className="tf-card-title">Mức độ ưu tiên</h3>
            <p className="tf-card-subtitle">Nhấp vào mức ưu tiên để lọc nhanh danh sách</p>
          </div>
        </div>

        <div className="tf-distribution-list">
          {(['URGENT', 'HIGH', 'MEDIUM', 'LOW'] as TaskPriority[]).map((pr) => {
            const count = tasks.byPriority[pr] ?? 0;
            const percent = total > 0 ? Math.round((count / total) * 100) : 0;

            return (
              <button
                key={pr}
                type="button"
                className="tf-distribution-btn"
                onClick={() => onNavigateToTasks({ status: '', priority: pr })}
                title={`Lọc công việc mức ${priorityLabels[pr]}`}
              >
                <div className="tf-dist-row-top">
                  <PriorityBadge priority={pr} />
                  <span className="tf-dist-count">
                    <strong>{count}</strong> <span className="tf-text-muted">({percent}%)</span>
                  </span>
                </div>
                <div className="tf-sub-progress-track">
                  <div
                    className={`tf-sub-progress-bar priority-${pr.toLowerCase()}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
