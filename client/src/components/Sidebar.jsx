import React, { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  FileText,
  Folder,
  Users,
  Flag,
  FileCheck2,
  Settings,
  BarChart3,
  ShieldAlert,
  Award,
  Wrench,
  CalendarClock,
  ShieldCheck,
  Briefcase,
  ChevronDown,
  ClipboardList,
  HardHat,
  QrCode,
  FileWarning,
  Flame,
  Siren,
  FlaskConical,
  Building2,
  GraduationCap,
  BookOpen,
  Navigation,
  Scale
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

export default function Sidebar() {
  const location = useLocation();
  const { canViewAudits, enabledModules } = useAuth();

  const isModuleEnabled = (path) => {
    if (!Array.isArray(enabledModules)) return true;
    return enabledModules.includes(path);
  };

  const menuGroups = useMemo(() => {
    const groups = [
      {
        id: 'home',
        label: 'Home',
        icon: Home,
        to: '/'
      },
      {
        id: 'docs',
        label: 'Safety Docs',
        icon: ClipboardList,
        children: [
          { to: '/forms', label: 'Forms', icon: FileText },
          { to: '/resources', label: 'Resources & JSAs', icon: Folder },
          { to: '/sds', label: 'WHMIS / SDS Binder', icon: FlaskConical },
          { to: '/history', label: 'Signed Docs', icon: FileCheck2 },
          ...(canViewAudits ? [{ to: '/schedules', label: 'Schedules', icon: CalendarClock }] : [])
        ]
      },
      {
        id: 'field',
        label: 'Field Ops',
        icon: HardHat,
        children: [
          { to: '/incidents', label: 'Incidents & 5-Whys', icon: FileWarning },
          { to: '/actions', label: 'CAPA / Actions', icon: ShieldAlert },
          { to: '/permits', label: 'Permits & LOTO', icon: Flame },
          { to: '/site-muster', label: 'Site Check-In & Muster', icon: Siren },
          { to: '/journey', label: 'Journey & Lone Worker', icon: Navigation },
          { to: '/equipment', label: 'Equipment & QR', icon: Wrench },
          { to: '/jobs', label: 'Job Sites', icon: Briefcase }
        ]
      },
      {
        id: 'people',
        label: 'People',
        icon: Users,
        children: [
          { to: '/profile', label: 'My Profile & QR', icon: QrCode },
          { to: '/worker-compliance', label: 'Worker Compliance', icon: ShieldCheck },
          { to: '/training', label: 'Training & Videos', icon: GraduationCap },
          { to: '/divisions', label: 'Workers & Groups', icon: Users },
          { to: '/certifications', label: 'Certifications', icon: Award }
        ]
      }
    ];

    if (canViewAudits) {
      groups.push({
        id: 'compliance',
        label: 'Compliance',
        icon: ShieldCheck,
        children: [
          { to: '/jhsc', label: 'JHSC & ERP Drills', icon: ClipboardList },
          { to: '/vendors', label: 'Vendors & Subs', icon: Building2 },
          { to: '/audits', label: 'Audits', icon: Flag },
          { to: '/metrics', label: 'Metrics', icon: BarChart3 },
          { to: '/enterprise', label: 'Enterprise & BI', icon: ShieldCheck }
        ]
      });
    }

    groups.push({
      id: 'help',
      label: 'Help & Docs',
      icon: BookOpen,
      to: '/help'
    });

    groups.push({
      id: 'legal',
      label: 'Privacy & Policies',
      icon: Scale,
      to: '/legal'
    });

    groups.push({
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      to: '/settings'
    });

    // Filter configurable category children by company-enabled modules (hide empty groups)
    return groups
      .map((g) => {
        if (!g.children) return g;
        const visibleChildren = g.children.filter((c) => isModuleEnabled(c.to));
        return { ...g, children: visibleChildren };
      })
      .filter((g) => !g.children || g.children.length > 0);
  }, [canViewAudits, enabledModules]);

  const isRouteActive = (path) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

  const activeGroupId = useMemo(() => {
    for (const g of menuGroups) {
      if (g.children && g.children.some((c) => isRouteActive(c.to))) {
        return g.id;
      }
    }
    return null;
  }, [location.pathname, menuGroups]);

  const [openGroups, setOpenGroups] = useState(() => ({
    docs: true,
    ...(activeGroupId ? { [activeGroupId]: true } : {})
  }));
  const [mobileOpenGroupId, setMobileOpenGroupId] = useState(null);

  useEffect(() => {
    if (activeGroupId) {
      setOpenGroups((prev) => ({ ...prev, [activeGroupId]: true }));
    }
    setMobileOpenGroupId(null);
  }, [activeGroupId, location.pathname]);

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const mobileActiveGroup = menuGroups.find((g) => g.id === mobileOpenGroupId);

  return (
    <>
      {/* Desktop Left Sidebar with Slide-Down Accordion Menus */}
      <aside className="hidden md:flex md:flex-col md:w-52 md:min-w-[13rem] md:max-w-[13rem] h-full bg-white border-r border-slate-200 select-none shrink-0 overflow-y-auto py-3 px-2.5">
        <nav className="space-y-1">
          {menuGroups.map((group) => {
            const Icon = group.icon;

            // Direct link (Home / Settings)
            if (group.to) {
              const active = isRouteActive(group.to);
              return (
                <Link
                  key={group.id}
                  to={group.to}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${active
                      ? 'bg-orange-50 text-orange-700 border border-orange-200/80 font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-orange-600' : 'text-slate-400'}`} />
                  <span className="truncate">{group.label}</span>
                </Link>
              );
            }

            // Collapsible Slide-Down Group
            const isOpen = Boolean(openGroups[group.id]);
            const hasActiveChild = group.children.some((c) => isRouteActive(c.to));

            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${hasActiveChild
                      ? 'text-slate-900 bg-slate-100/80 font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${hasActiveChild ? 'text-orange-600' : 'text-slate-400'}`} />
                    <span className="truncate">{group.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''
                      }`}
                  />
                </button>

                {/* Smooth Slide-Down Submenu */}
                <div
                  className={`grid transition-all duration-200 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                >
                  <div className="overflow-hidden">
                    <div className="ml-4 pl-2.5 border-l border-slate-200 space-y-0.5 py-0.5">
                      {group.children.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = isRouteActive(sub.to);
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition ${subActive
                                ? 'bg-orange-50 text-orange-700 font-bold'
                                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50 font-medium'
                              }`}
                          >
                            <SubIcon className={`w-3.5 h-3.5 shrink-0 ${subActive ? 'text-orange-600' : 'text-slate-400'}`} />
                            <span className="truncate">{sub.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
        <div className="px-3 py-2.5 border-t border-slate-100 text-[10px] text-slate-400 leading-tight">
          <Link to="/legal#copyright-ip" className="hover:text-slate-700 transition block">
            &copy; {new Date().getFullYear()} Sarg Tech Group
          </Link>
          <span>SafetyDocs Enterprise &bull; All rights reserved</span>
        </div>
      </aside>

      {/* Mobile Slide-Up Submenu Backdrop & Sheet */}
      {mobileActiveGroup && mobileActiveGroup.children && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/30"
          onClick={() => setMobileOpenGroupId(null)}
        >
          <div
            className="fixed bottom-14 inset-x-0 bg-white border-t border-slate-200 rounded-t-xl shadow-2xl p-3 space-y-1 z-50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
              {mobileActiveGroup.label}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {mobileActiveGroup.children.map((sub) => {
                const SubIcon = sub.icon;
                const subActive = isRouteActive(sub.to);
                return (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileOpenGroupId(null)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold border transition ${subActive
                        ? 'bg-orange-50 border-orange-200 text-orange-700 font-bold'
                        : 'bg-slate-50 border-slate-100 text-slate-700'
                      }`}
                  >
                    <SubIcon className={`w-4 h-4 shrink-0 ${subActive ? 'text-orange-600' : 'text-slate-500'}`} />
                    <span className="truncate">{sub.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (Compact Categories) */}
      <aside className="md:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 flex items-center justify-around px-1 select-none z-50">
        {menuGroups.map((group) => {
          const Icon = group.icon;
          if (group.to) {
            const active = isRouteActive(group.to);
            return (
              <Link
                key={group.id}
                to={group.to}
                onClick={() => setMobileOpenGroupId(null)}
                className={`flex flex-col items-center justify-center py-1 px-1 flex-1 h-full transition ${active ? 'text-orange-600 font-bold border-t-2 border-orange-500 bg-orange-50/40' : 'text-slate-400'
                  }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="text-[9px] leading-tight truncate max-w-full">{group.label}</span>
              </Link>
            );
          }

          const hasActiveChild = group.children.some((c) => isRouteActive(c.to));
          const isSheetOpen = mobileOpenGroupId === group.id;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setMobileOpenGroupId((prev) => (prev === group.id ? null : group.id))}
              className={`flex flex-col items-center justify-center py-1 px-1 flex-1 h-full transition cursor-pointer ${hasActiveChild || isSheetOpen
                  ? 'text-orange-600 font-bold border-t-2 border-orange-500 bg-orange-50/40'
                  : 'text-slate-400'
                }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] leading-tight truncate max-w-full">{group.label}</span>
            </button>
          );
        })}
      </aside>
    </>
  );
}
