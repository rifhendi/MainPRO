import React, { useState, useEffect } from 'react';
import { Sun, Moon, Bell, Shield, Wifi, WifiOff } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';
import io from 'socket.io-client';

interface InAppNotification {
  id: string;
  message: string;
  timestamp: Date;
  read: boolean;
}

export const Navbar: React.FC = () => {
  const { user } = useAuth();
  const [darkMode, setDarkMode] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [companyName, setCompanyName] = useState('MaintAI Industrial Solutions');

  useEffect(() => {
    // 1. Dark Mode setup
    const isDark = document.documentElement.classList.contains('dark') || 
                   localStorage.getItem('maint_ai_theme') === 'dark';
    if (isDark) {
      document.documentElement.classList.add('dark');
      setDarkMode(true);
    } else {
      document.documentElement.classList.remove('dark');
      setDarkMode(false);
    }

    // 2. Fetch Company Name from Settings
    axios.get('/api/settings')
      .then(res => {
        if (res.data?.companyName) setCompanyName(res.data.companyName);
      })
      .catch(() => {});

    // 3. Socket.io Real-time connection
    const socket = io(axios.defaults.baseURL || 'http://localhost:5000');
    
    socket.on('connect', () => {
      setSocketConnected(true);
      console.log('Realtime socket connected');
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('pm-updated', (data: any) => {
      let msg = '';
      if (data.type === 'AUTO_GENERATE') {
        msg = `System generated ${data.count} new PM orders automatically.`;
      } else if (data.type === 'COMPLETED') {
        msg = 'Technician completed a PM order. Approval required.';
      } else if (data.type === 'APPROVED') {
        msg = 'Supervisor approved a PM order.';
      } else if (data.type === 'REJECTED') {
        msg = 'Supervisor rejected a PM order.';
      } else {
        msg = 'Maintenance updates received.';
      }

      setNotifications(prev => [
        {
          id: Math.random().toString(),
          message: msg,
          timestamp: new Date(),
          read: false
        },
        ...prev
      ]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const toggleDarkMode = () => {
    if (darkMode) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('maint_ai_theme', 'light');
      setDarkMode(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('maint_ai_theme', 'dark');
      setDarkMode(true);
    }
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <header className="h-16 px-6 bg-card border-b border-border flex items-center justify-between sticky top-0 z-30">
      {/* Company Name */}
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">{companyName}</h2>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-secondary text-xs text-foreground border border-border">
          <Shield className="w-3 h-3 text-primary" />
          <span className="font-mono text-[10px] uppercase">{user?.role?.replace('_', ' ')}</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-4">
        {/* Realtime Status Indicator */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {socketConnected ? (
            <>
              <Wifi className="w-4 h-4 text-emerald-500" />
              <span className="hidden md:inline text-emerald-500 font-medium">Realtime Connected</span>
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4 text-amber-500" />
              <span className="hidden md:inline text-amber-500 font-medium">Reconnecting...</span>
            </>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleDarkMode}
          className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          title="Toggle Theme"
        >
          {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
        </button>

        {/* Notifications Icon & Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors relative"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center animate-bounce">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="p-3 border-b border-border flex items-center justify-between">
                <span className="text-sm font-semibold">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No new notifications
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 text-xs transition-colors ${
                          n.read ? 'opacity-70' : 'bg-primary/5'
                        }`}
                      >
                        <p className="font-medium text-foreground">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {n.timestamp.toLocaleTimeString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
export default Navbar;
