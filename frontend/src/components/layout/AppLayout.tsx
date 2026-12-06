import { useState, type ReactNode } from 'react';
import { useAuth } from '../../auth';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { AlertCircleIcon } from '../icons';

interface AppLayoutProps {
  children: ReactNode;
  breadcrumbs?: ReactNode;
  activeProjectId?: string;
  projectName?: string;
  projects?: Array<{ id: string; name: string }>;
}

export function AppLayout({
  children,
  breadcrumbs,
  activeProjectId,
  projectName,
  projects,
}: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { sessionError } = useAuth();

  return (
    <div className="tf-app-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeProjectId={activeProjectId}
        projectName={projectName}
        projects={projects}
      />

      <div className="tf-main-wrapper">
        <TopBar
          breadcrumbs={breadcrumbs}
          onToggleSidebar={() => setSidebarOpen(true)}
          sidebarOpen={sidebarOpen}
        />

        {sessionError && (
          <div className="tf-global-banner" role="alert">
            <AlertCircleIcon size={16} />
            <span>Không thể khôi phục phiên trước đó: {sessionError}</span>
          </div>
        )}

        <div className="tf-content-viewport">{children}</div>
      </div>
    </div>
  );
}
