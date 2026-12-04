import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  ShieldCheck,
  ClipboardList,
  FolderKanban,
  FileCheck2,
  History,
  Users2,
  PlusSquare,
  LogOut,
  Menu,
  X,
  LayoutDashboard
} from 'lucide-react';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const navLinks = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/forms', label: 'Safety Forms', icon: ClipboardList },
    { to: '/jobs', label: 'Jobs & Folders', icon: FolderKanban },
    { to: '/audits', label: 'Safety Audits', icon: FileCheck2 },
    { to: '/history', label: 'Signed History', icon: History },
  ];

  if (isAdmin) {
    navLinks.push(
      { to: '/divisions', label: 'Divisions & Techs', icon: Users2 },
      { to: '/form-builder', label: 'Form Builder', icon: PlusSquare }
    );
  }

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <Link to="/" className="flex items-center space-x-2.5 group">
              <div className="p-2 bg-amber-500 rounded-lg text-slate-950 shadow-sm group-hover:bg-amber-400 transition">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-base tracking-tight text-slate-900 flex items-center gap-1">
                  Safety<span className="text-amber-600">Docs</span>
                </span>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Compliance Hub</span>
              </div>
            </Link>

            {/* Division Badge for technician */}
            {user.divisions && user.divisions.length > 0 && (
              <div className="hidden md:flex items-center space-x-1.5 px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span className="font-medium">{user.divisions.map(d => d.name).join(', ')}</span>
              </div>
            )}
          </div>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${active
                      ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User Profile & Actions */}
          <div className="hidden sm:flex items-center space-x-3">
            <div className="flex items-center space-x-2.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="w-7 h-7 rounded-md bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">
                {user.firstName ? user.firstName[0] : 'U'}
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-slate-800 leading-tight">
                  {user.firstName} {user.lastName}
                </p>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded ${isAdmin ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                  {user.role}
                </span>
              </div>
            </div>

            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile hamburger button */}
          <div className="flex items-center sm:hidden space-x-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-2">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200">
            <div>
              <p className="text-sm font-semibold text-slate-900">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${isAdmin ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
              {user.role}
            </span>
          </div>

          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${active
                    ? 'bg-amber-50 text-amber-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
              >
                <Icon className="w-5 h-5" />
                <span>{link.label}</span>
              </Link>
            );
          })}

          <button
            onClick={() => {
              setMobileMenuOpen(false);
              logout();
            }}
            className="flex items-center space-x-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition mt-2"
          >
            <LogOut className="w-5 h-5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </header>
  );
}
