import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { projectApi, taskApi, ApiError } from '../api';
import { useAuth } from '../auth';
import type { Project, ProjectMember, Task } from '../types';
import { AppLayout } from '../components/layout/AppLayout';
import { ProjectHeader } from '../components/workspace/ProjectHeader';
import { WorkspaceTabs, type WorkspaceTab } from '../components/workspace/WorkspaceTabs';
import { TaskRow } from '../components/tasks/TaskRow';
import { TaskCreateForm, priorityLabels, statusLabels } from '../components/tasks/TaskCreateForm';
import { TaskDetailsPanel } from '../components/tasks/TaskDetailsPanel';
import { DashboardPanel } from '../components/dashboard/DashboardPanel';
import { MembersPanel } from '../components/members/MembersPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import {
  PlusIcon,
  DownloadIcon,
  TrashIcon,
  Loader2Icon,
  AlertCircleIcon,
  CheckCircleIcon,
} from '../components/icons';

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

export function WorkspacePage() {
  const { projectId = '' } = useParams();
  return <ProjectWorkspace key={projectId} projectId={projectId} />;
}

function ProjectWorkspace({ projectId }: { projectId: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState<(Project & { members: ProjectMember[] }) | null>(null);
  const [projectShortcuts, setProjectShortcuts] = useState<Project[]>();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [tab, setTab] = useState<WorkspaceTab>('tasks');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const role = useMemo(
    () => members.find((member) => member.userId === user?.id)?.role ?? 'VIEWER',
    [members, user?.id],
  );
  const canEdit = !project?.archivedAt && (role === 'OWNER' || role === 'MEMBER');
  const canManage = !project?.archivedAt && role === 'OWNER';
  const listedTasks = tasks.filter((task) => showDeleted || !task.parentTaskId);

  async function loadWorkspace() {
    setLoading(true);
    setError('');
    try {
      const [nextProject, nextMembers, nextTasks] = await Promise.all([
        projectApi.get(projectId),
        projectApi.members(projectId),
        taskApi.list(projectId, {
          status: status || undefined,
          priority: priority || undefined,
          includeDeleted: showDeleted,
        }),
      ]);
      setProject(nextProject);
      setMembers(nextMembers);
      setTasks(nextTasks);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, [projectId, status, priority, showDeleted]);

  useEffect(() => {
    let current = true;
    void projectApi.list()
      .then((projects) => {
        if (current) setProjectShortcuts(projects.filter((project) => !project.archivedAt));
      })
      .catch(() => {
        // The current project still appears in the sidebar if shortcuts fail to load.
      });
    return () => { current = false; };
  }, []);

  async function refreshTasks() {
    try {
      setTasks(
        await taskApi.list(projectId, {
          status: status || undefined,
          priority: priority || undefined,
          includeDeleted: showDeleted,
        }),
      );
      if (selectedTask && !showDeleted) {
        const refreshed = await taskApi.get(projectId, selectedTask.id);
        setSelectedTask(refreshed);
      }
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  }

  async function handleArchiveProject() {
    setError('');
    try {
      await projectApi.archive(projectId);
      navigate('/projects');
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    setError('');
    try {
      const blob = await taskApi.exportCsv(projectId, {
        status: status || undefined,
        priority: priority || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      const projectSlug =
        project?.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tasks';
      link.download = `taskflow-${projectSlug}-${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setExporting(false);
    }
  }

  if (loading && !project) {
    return (
      <AppLayout>
        <div className="tf-loading-state">
          <Loader2Icon size={32} className="animate-spin tf-text-primary" />
          <p>Đang tải không gian làm việc dự án...</p>
        </div>
      </AppLayout>
    );
  }

  if (error && !project) {
    return (
      <AppLayout>
        <main className="tf-page-container">
          <div className="tf-alert tf-alert-error" role="alert">
            <AlertCircleIcon size={18} />
            <span>{error}</span>
          </div>
          <Link to="/projects" className="tf-button tf-button-outline">
            ← Quay lại danh sách dự án
          </Link>
        </main>
      </AppLayout>
    );
  }

  if (!project) return null;

  return (
    <AppLayout
      activeProjectId={project.id}
      projectName={project.name}
      projects={projectShortcuts}
      breadcrumbs={
        <div className="tf-breadcrumb-chain">
          <Link to="/projects" className="tf-breadcrumb-link">
            Dự án
          </Link>
          <span className="tf-breadcrumb-separator">/</span>
          <span className="tf-breadcrumb-active">{project.name}</span>
        </div>
      }
    >
      <main className="tf-workspace-container">
        {/* Project Header Info */}
        <ProjectHeader
          project={project}
          userRole={role}
          canManage={canManage}
          onRefresh={loadWorkspace}
          onArchive={handleArchiveProject}
        />

        {error && (
          <div className="tf-alert tf-alert-error" role="alert">
            <AlertCircleIcon size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Workspace Navigation Tabs */}
        <WorkspaceTabs
          activeTab={tab}
          onChangeTab={setTab}
        />

        {/* Tab 1: Tasks */}
        {tab === 'tasks' && (
          <section className="tf-tasks-view-wrapper">
            <div className="tf-tasks-main-column">
              <h2 className="tf-section-title">{showDeleted ? 'Thùng rác' : 'Danh sách công việc'}</h2>
              <div className="tf-tasks-toolbar">
                {canEdit && !showDeleted && (
                  <Button variant="primary" icon={<PlusIcon size={16} />} onClick={() => setCreateTaskOpen(true)}>
                    Tạo công việc
                  </Button>
                )}
                <div className="tf-tasks-controls">
                  {/* Status Filter */}
                  <div className="tf-filter-select-wrap">
                    <select
                      aria-label="Lọc trạng thái"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="tf-select tf-select-sm"
                    >
                      <option value="">Trạng thái</option>
                      {Object.entries(statusLabels).map(([key, value]) => (
                        <option key={key} value={key}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Priority Filter */}
                  <div className="tf-filter-select-wrap">
                    <select
                      aria-label="Lọc mức ưu tiên"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="tf-select tf-select-sm"
                    >
                      <option value="">Mức ưu tiên</option>
                      {Object.entries(priorityLabels).map(([key, value]) => (
                        <option key={key} value={key}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Export CSV */}
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<DownloadIcon size={14} />}
                    onClick={() => void handleExportCsv()}
                    loading={exporting}
                    title="Xuất công việc ra file CSV"
                  >
                    Xuất CSV
                  </Button>

                  {/* Deleted Toggle */}
                  {canEdit && (
                    <label className={`tf-trash-toggle-btn ${showDeleted ? 'active' : ''}`}>
                      <input
                        type="checkbox"
                        checked={showDeleted}
                        onChange={(e) => {
                          setShowDeleted(e.target.checked);
                          setSelectedTask(null);
                        }}
                      />
                      <TrashIcon size={14} />
                      <span>Thùng rác</span>
                    </label>
                  )}
                </div>
              </div>

              {createTaskOpen && canEdit && !showDeleted && (
                <Modal isOpen onClose={() => setCreateTaskOpen(false)} title="Tạo công việc" maxWidth="lg">
                  <TaskCreateForm
                    projectId={projectId}
                    members={members}
                    onCancel={() => setCreateTaskOpen(false)}
                    onCreated={async () => {
                      setCreateTaskOpen(false);
                      await refreshTasks();
                    }}
                  />
                </Modal>
              )}

              {/* Loading Indicator */}
              {loading && (
                <div className="tf-tasks-loading-inline">
                  <Loader2Icon size={20} className="animate-spin tf-text-primary" />
                  <span>Đang cập nhật danh sách công việc...</span>
                </div>
              )}

              {/* Empty State */}
              {!loading && listedTasks.length === 0 && (
                <EmptyState
                  icon={showDeleted ? <TrashIcon size={36} /> : <CheckCircleIcon size={36} />}
                  title={showDeleted ? 'Thùng rác trống' : 'Chưa có công việc nào'}
                  description={
                    showDeleted
                      ? 'Các công việc đã xóa mềm sẽ xuất hiện tại đây nếu có.'
                      : status || priority
                      ? 'Không có công việc nào phù hợp với bộ lọc hiện tại.'
                      : 'Hãy tạo công việc đầu tiên để bắt đầu phân công và theo dõi tiến độ.'
                  }
                />
              )}

              {/* List View */}
              {!loading && listedTasks.length > 0 && (
                <div className={`tf-task-list-view ${showDeleted ? 'tf-task-list-deleted' : ''}`}>
                  <div className="tf-task-list-header">
                    <span className="tf-list-header-title">Công việc</span>
                    <span className="tf-list-header-status">Trạng thái</span>
                    <span className="tf-list-header-priority">Ưu tiên</span>
                    <span className="tf-list-header-assignee">Phụ trách</span>
                    <span className="tf-list-header-due">Hạn chót</span>
                    {showDeleted && <span className="tf-list-header-actions">Thao tác</span>}
                  </div>
                  <div className="tf-task-list-body">
                    {listedTasks.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          selected={selectedTask?.id === task.id}
                          deleted={showDeleted}
                          canEdit={canEdit}
                          onSelect={() => setSelectedTask(task)}
                          onChanged={refreshTasks}
                          projectId={projectId}
                        />
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Task Details Side Panel */}
            {selectedTask && !showDeleted && (
              <TaskDetailsPanel
                key={selectedTask.id}
                task={selectedTask}
                projectId={projectId}
                currentUserId={user?.id ?? ''}
                canEdit={canEdit}
                isOwner={canManage}
                members={members}
                onClose={() => setSelectedTask(null)}
                onOpenTask={setSelectedTask}
                onChanged={refreshTasks}
              />
            )}
          </section>
        )}

        {/* Tab 2: Dashboard */}
        {tab === 'dashboard' && (
          <DashboardPanel
            projectId={projectId}
            onNavigateToTasks={(filters) => {
              if (filters?.status !== undefined) setStatus(filters.status);
              if (filters?.priority !== undefined) setPriority(filters.priority);
              setTab('tasks');
            }}
            onExportCsv={handleExportCsv}
            exporting={exporting}
          />
        )}

        {/* Tab 3: Members */}
        {tab === 'members' && (
          <MembersPanel
            projectId={projectId}
            members={members}
            currentUserId={user?.id ?? ''}
            canManage={canManage}
            onChanged={loadWorkspace}
          />
        )}
      </main>
    </AppLayout>
  );
}
