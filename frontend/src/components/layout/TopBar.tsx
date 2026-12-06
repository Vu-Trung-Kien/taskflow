import { useState, useRef, useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth';
import { Brand } from './Brand';
import { Avatar } from '../ui/Avatar';
import { NotificationBell } from '../notifications/NotificationBell';
import { LogOutIcon, SettingsIcon } from '../icons';
import { ProfileSettingsModal } from '../profile/ProfileSettingsModal';

interface TopBarProps {
  breadcrumbs?: ReactNode;
  onToggleSidebar?: () => void;
  sidebarOpen?: boolean;
}

export function TopBar({ breadcrumbs, onToggleSidebar, sidebarOpen }: TopBarProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleLogout() {
    setUserMenuOpen(false);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      // ignore
    }
  }

  return (
    <header className="tf-topbar">
      <div className="tf-topbar-left">
        {onToggleSidebar && (
          <button
            type="button"
            className="tf-mobile-menu-btn"
            onClick={onToggleSidebar}
            aria-label="Mở thanh điều hướng"
            aria-expanded={sidebarOpen}
            aria-controls="taskflow-sidebar"
          >
            <span className="tf-hamburger-icon" />
          </button>
        )}
        <Brand className="tf-topbar-brand" />
        {breadcrumbs && <div className="tf-topbar-breadcrumbs">{breadcrumbs}</div>}
      </div>

      <div className="tf-topbar-right">
        <NotificationBell />

        <div className="tf-user-menu-container" ref={menuRef}>
          <button
            type="button"
            className={`tf-user-profile-btn ${userMenuOpen ? 'active' : ''}`}
            onClick={() => setUserMenuOpen((prev) => !prev)}
            aria-expanded={userMenuOpen}
            aria-label="Hồ sơ tài khoản"
          >
            <Avatar name={user?.name} email={user?.email} size="sm" />
          </button>

          {userMenuOpen && (
            <div className="tf-user-dropdown" role="menu">
              <div className="tf-user-dropdown-header">
                <Avatar name={user?.name} email={user?.email} size="md" />
                <div className="tf-user-dropdown-details">
                  <strong>{user?.name || 'Thành viên TaskFlow'}</strong>
                  <span className="tf-text-muted">{user?.email}</span>
                </div>
              </div>
              <div className="tf-dropdown-divider" />
              <button
                type="button"
                className="tf-dropdown-item"
                onClick={() => {
                  setUserMenuOpen(false);
                  setShowSettingsModal(true);
                }}
                role="menuitem"
              >
                <SettingsIcon size={16} />
                <span>Cài đặt tài khoản</span>
              </button>
              <button
                type="button"
                className="tf-dropdown-item tf-danger-item"
                onClick={() => void handleLogout()}
                role="menuitem"
              >
                <LogOutIcon size={16} />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <ProfileSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />
    </header>
  );
}
