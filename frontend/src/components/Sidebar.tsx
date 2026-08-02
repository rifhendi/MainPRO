import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Boxes, 
  CalendarClock, 
  ClipboardList, 
  BarChart3, 
  History, 
  Settings, 
  LogOut,
  Wrench
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/assets', label: 'Assets', icon: Boxes },
    { to: '/pm', label: 'Maintenance', icon: CalendarClock },
    { to: '/checklists', label: 'Checklists', icon: ClipboardList },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
  ];

  // Admin-only items
  if (user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN') {
    navItems.push({ to: '/logs', label: 'Audit Logs', icon: History });
  }

  navItems.push({ to: '/settings', label: 'Settings', icon: Settings });

  return (
    <aside className="w-64 bg-card border-r border-border flex flex-col justify-between h-screen sticky top-0">
      <div className="flex flex-col">
        {/* Brand Logo Header */}
        <div className="h-16 px-6 border-b border-border flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary text-primary-foreground">
            <Wrench className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="font-extrabold tracking-tight text-lg leading-none">Maint<span className="text-primary">AI</span></h1>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-mono">Enterprise</span>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* User Footer Profile & Logout */}
      <div className="p-4 border-t border-border space-y-3">
        <div className="flex items-center gap-3 px-2">
          <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center font-bold text-sm text-foreground">
            {user?.name?.substring(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate leading-none mb-1">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate leading-none capitalize">{user?.role?.toLowerCase().replace('_', ' ')}</p>
          </div>
        </div>
        
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};
export default Sidebar;
