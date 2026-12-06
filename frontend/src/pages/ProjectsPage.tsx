import { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { projectApi, ApiError } from '../api';
import type { Project } from '../types';
import { AppLayout } from '../components/layout/AppLayout';
import { roleConfig } from '../components/ui/Badge';
import { CreateProjectModal } from '../components/projects/CreateProjectModal';
import { EmptyState } from '../components/ui/EmptyState';
import {
  PlusIcon,
  SearchIcon,
  ArchiveIcon,
  FolderIcon,
  Loader2Icon,
  AlertCircleIcon,
} from '../components/icons';
import { Button } from '../components/ui/Button';

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchParams] = useSearchParams();
  const showArchived = searchParams.get('view') === 'archived';
  const title = showArchived ? 'Dự án đã lưu trữ' : 'Dự án của bạn';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  async function loadProjects() {
    setLoading(true);
    setError('');
    try {
      const data = await projectApi.list(true);
      setProjects(data);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  async function handleRestore(projectId: string) {
    setError('');
    setRestoringId(projectId);
    try {
      await projectApi.restore(projectId);
      await loadProjects();
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setRestoringId(null);
    }
  }

  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return projects.filter((project) =>
      Boolean(project.archivedAt) === showArchived &&
      (!query ||
        project.name.toLowerCase().includes(query) ||
        project.description?.toLowerCase().includes(query)),
    );
  }, [projects, searchQuery, showArchived]);

  return (
    <AppLayout
      projects={projects.filter((project) => !project.archivedAt)}
      breadcrumbs={<span className="tf-breadcrumb-current">{title}</span>}
    >
      <main className="tf-page-container">
        <header className="tf-page-header">
          <h1 className="tf-page-title">{title}</h1>
          {!showArchived && (
            <Button variant="primary" icon={<PlusIcon size={16} />} onClick={() => setCreateModalOpen(true)}>
              Tạo dự án
            </Button>
          )}
        </header>

        {/* Search & Filter Bar */}
        <div className="tf-toolbar-row">
          <div className="tf-search-wrapper">
            <SearchIcon size={16} className="tf-search-icon" />
            <input
              type="text"
              className="tf-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm dự án"
              placeholder="Tìm kiếm dự án"
            />
            {searchQuery && (
              <button
                type="button"
                className="tf-search-clear"
                aria-label="Xóa tìm kiếm"
                onClick={() => setSearchQuery('')}
              >
                ×
              </button>
            )}
          </div>

        </div>

        {/* Error banner */}
        {error && (
          <div className="tf-alert tf-alert-error" role="alert">
            <AlertCircleIcon size={18} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="tf-loading-state" role="status">
            <Loader2Icon size={24} className="animate-spin tf-text-primary" aria-hidden="true" />
            <p>Đang tải dự án…</p>
          </div>
        ) : filteredProjects.length > 0 ? (
          <div className="tf-data-table">
            <table className="tf-table tf-project-table" aria-label={title}>
              <thead>
                <tr>
                  <th scope="col">Tên dự án</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">{showArchived ? 'Ngày lưu trữ' : 'Ngày tạo'}</th>
                  {showArchived && <th scope="col" className="tf-text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((project) => {
                  const role = project.members[0]?.role ?? 'MEMBER';
                  return (
                    <tr key={project.id}>
                      <th scope="row">
                        {showArchived
                          ? project.name
                          : <Link className="tf-table-link" to={`/projects/${project.id}`}>{project.name}</Link>}
                        {project.description && <span className="tf-table-description">{project.description}</span>}
                      </th>
                      <td>{roleConfig[role].label}</td>
                      <td className="tf-table-date">
                        {new Date(project.archivedAt ?? project.createdAt).toLocaleDateString('vi-VN')}
                      </td>
                      {showArchived && (
                        <td className="tf-text-right">
                          {role === 'OWNER' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleRestore(project.id)}
                              loading={restoringId === project.id}
                            >
                              Khôi phục
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={searchQuery.trim() ? <SearchIcon size={24} /> : showArchived ? <ArchiveIcon size={24} /> : <FolderIcon size={24} />}
            title={searchQuery.trim() ? 'Không tìm thấy dự án phù hợp' : showArchived ? 'Kho lưu trữ trống' : 'Chưa có dự án nào'}
            action={searchQuery.trim() ? (
              <Button variant="outline" size="sm" onClick={() => setSearchQuery('')}>Xóa tìm kiếm</Button>
            ) : undefined}
          />
        )}

        {/* Create Project Modal */}
        <CreateProjectModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onCreated={loadProjects}
        />
      </main>
    </AppLayout>
  );
}
