import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  FileText,
  Folder,
  Users,
  Flag,
  FileCheck2,
  Settings,
  BarChart3
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

export default function Sidebar() {
  const location = useLocation();
  const { isAdmin, canViewAudits } = useAuth();

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/forms', label: 'Forms', icon: FileText },
    { to: '/resources', label: 'Resources', icon: Folder },
    { to: '/divisions', label: 'Workers', icon: Users },
    ...(canViewAudits ? [{ to: '/audits', label: 'Audits', icon: Flag }] : []),
    ...(canViewAudits ? [{ to: '/metrics', label: 'Metrics', icon: BarChart3 }] : []),
    { to: '/history', label: 'Signed Docs', icon: FileCheck2 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 flex items-center justify-around px-1 select-none z-40 md:static md:w-20 md:min-w-[5rem] md:max-w-[5rem] md:h-full md:border-r md:border-t-0 md:flex-col md:justify-start md:py-3 md:px-0 md:shrink-0">
      <div className="flex flex-row md:flex-col items-center justify-around md:justify-start md:space-y-4 w-full h-full md:h-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to));

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center py-1.5 md:py-2 px-1 flex-1 md:flex-none md:w-full h-full md:h-auto transition group ${isActive
                  ? 'text-slate-900 font-bold border-t-2 md:border-t-0 md:border-l-4 border-orange-500 bg-slate-50'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-50'
                }`}
            >
              <Icon className={`w-4 h-4 md:w-5 md:h-5 mb-0.5 md:mb-1 ${isActive ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'}`} />
              <span className="text-[9px] md:text-[10px] tracking-tight text-center leading-tight truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
