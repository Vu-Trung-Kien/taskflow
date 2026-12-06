import { Link, useLocation } from 'react-router-dom';
import { ArchiveIcon, FolderIcon, XIcon } from '../icons';
import { Brand } from './Brand';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  projects?: Array<{ id: string; name: string }>;
  activeProjectId?: string;
  projectName?: string;
}

export function Sidebar({ isOpen, onClose, projects, activeProjectId, projectName }: SidebarProps) {
  const { pathname, search } = useLocation();
  const isProjectsPage = pathname === '/projects';
  const isArchive = isProjectsPage && new URLSearchParams(search).get('view') === 'archived';
  const shortcuts = projects ?? [];
  const currentProject = activeProjectId && projectName ? { id: activeProjectId, name: projectName } : null;
  const visibleProjects = currentProject && !shortcuts.some((item) => item.id === currentProject.id)
    ? [currentProject, ...shortcuts]
    : shortcuts;

  return (
    <>
      {isOpen && <div className="tf-sidebar-overlay" onClick={onClose} aria-hidden="true" />}
      <aside id="taskflow-sidebar" className={`tf-sidebar ${isOpen ? 'tf-sidebar-open' : ''}`}>
        <div className="tf-sidebar-header">
          <Brand className="tf-sidebar-brand" onClick={onClose} />
          <button type="button" className="tf-sidebar-close-btn" onClick={onClose} aria-label="Đóng thanh điều hướng">
            <XIcon size={18} />
          </button>
        </div>
        <div className="tf-sidebar-content">
          <nav className="tf-sidebar-nav" aria-label="Dự án">
            <Link
              to="/projects"
              className={`tf-sidebar-link ${isProjectsPage && !isArchive ? 'active' : ''}`}
              aria-current={isProjectsPage && !isArchive ? 'page' : undefined}
              onClick={onClose}
            >
              <FolderIcon size={18} />
              <span>Dự án của bạn</span>
            </Link>

            {visibleProjects.length > 0 && (
              <ul className="tf-sidebar-projects">
                {visibleProjects.map((project) => (
                  <li key={project.id}>
                    <Link
                      to={`/projects/${project.id}`}
                      className={`tf-sidebar-link ${activeProjectId === project.id ? 'active' : ''}`}
                      aria-current={activeProjectId === project.id ? 'page' : undefined}
                      onClick={onClose}
                    >
                      <FolderIcon size={16} />
                      <span>{project.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <Link
              to="/projects?view=archived"
              className={`tf-sidebar-link tf-sidebar-archive ${isArchive ? 'active' : ''}`}
              aria-current={isArchive ? 'page' : undefined}
              onClick={onClose}
            >
              <ArchiveIcon size={18} />
              <span>Dự án đã lưu trữ</span>
            </Link>
          </nav>
        </div>
      </aside>
    </>
  );
}
