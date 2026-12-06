export type WorkspaceTab = 'tasks' | 'dashboard' | 'members';

const tabs: Record<WorkspaceTab, string> = {
  tasks: 'Công việc',
  dashboard: 'Tổng quan',
  members: 'Thành viên',
};

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
}

export function WorkspaceTabs({ activeTab, onChangeTab }: WorkspaceTabsProps) {
  return (
    <div className="tf-workspace-tabs" role="tablist" aria-label="Không gian dự án">
      {(Object.keys(tabs) as WorkspaceTab[]).map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          className={`tf-workspace-tab ${activeTab === tab ? 'active' : ''}`}
          onClick={() => onChangeTab(tab)}
        >
          {tabs[tab]}
        </button>
      ))}
    </div>
  );
}
