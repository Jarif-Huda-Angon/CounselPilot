import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Database,
  Globe,
  GraduationCap,
  Kanban,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  Upload,
  Zap,
} from 'lucide-react';
import { useTenant } from '../context/TenantContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { SchemaModal } from './SchemaModal.tsx';
import { useToast } from './Toast.tsx';

interface WorkspaceShellProps {
  children: React.ReactNode;
  onOpenSchemaExternal?: () => void;
}

export function WorkspaceShell({ children }: WorkspaceShellProps) {
  const { theme, toggleTheme } = useTheme();
  const {
    tenants,
    activeTenantId,
    setActiveTenantId,
    leadCount,
    defaultPortalToken,
    simulateWebhookIngest,
  } = useTenant();
  const { pushToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSchemaModal, setShowSchemaModal] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const isPublic = location.pathname === '/';
  const isDashboard = location.pathname === '/dashboard';
  const isPipeline = location.pathname.startsWith('/pipeline') || location.pathname.startsWith('/leads');
  const isPortal = location.pathname.startsWith('/portal');
  const isSettings = location.pathname === '/settings';

  const handleSimulateWebhook = async () => {
    if (simulating) return;
    setSimulating(true);
    try {
      const res = await simulateWebhookIngest();
      pushToast({
        title: `${res.lead.fullName} synced to CounselPilot!`,
        description: `${res.syncMessage} AI Score: ${res.lead.aiScore}/100 (${res.lead.temperature})`,
        variant: 'success',
        actionLabel: 'Open Kanban',
        onAction: () => navigate(`/leads/${res.lead.id}`),
      });
    } catch (err) {
      pushToast({
        title: 'Webhook simulation failed',
        description: err instanceof Error ? err.message : 'Unable to ingest test lead.',
        variant: 'error',
      });
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200 flex flex-col">
      {/* TOP GLOBAL NAVIGATION & DEMO SWITCHER BAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2 overflow-hidden">
          {/* Brand Identity */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="flex items-center gap-2 text-left group shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                    CounselPilot
                  </span>
                  <span className="hidden 2xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                    AI CRM
                  </span>
                </div>
                <p className="hidden 2xl:block text-[11px] text-slate-500 dark:text-slate-400 leading-none">
                  Counsel your students. We handle the rest.
                </p>
              </div>
            </Link>
          </div>

          {/* Primary Workspace Route Tabs */}
          <nav
            aria-label="Primary Workspace Navigation"
            className="hidden lg:flex items-center gap-0.5 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/70 shrink-0"
          >
            <NavTabLink
              to="/"
              active={isPublic}
              icon={<Globe className="w-3.5 h-3.5" />}
              label="Public Website (/)"
              badge="Live"
            />
            <NavTabLink
              to="/dashboard"
              active={isDashboard}
              icon={<LayoutDashboard className="w-3.5 h-3.5" />}
              label="Command Center"
            />
            <NavTabLink
              to="/pipeline"
              active={isPipeline}
              icon={<Kanban className="w-3.5 h-3.5" />}
              label="Kanban"
              count={leadCount}
            />
            <NavTabLink
              to={`/portal/${defaultPortalToken}`}
              active={isPortal}
              icon={<Upload className="w-3.5 h-3.5" />}
              label="Magic Portal"
            />
            <NavTabLink
              to="/settings"
              active={isSettings}
              icon={<Settings className="w-3.5 h-3.5" />}
              label="Sheets & APIs"
            />
          </nav>

          {/* Right Controls: Tenant Switcher, Webhook Sim, SQL Schema, Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <select
                value={activeTenantId}
                onChange={(e) => setActiveTenantId(e.target.value)}
                className="bg-transparent font-medium focus:outline-none cursor-pointer pr-1 max-w-[155px] 2xl:max-w-[205px] truncate"
                aria-label="Select Tenant"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="dark:bg-slate-900">
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSimulateWebhook}
              disabled={simulating}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all active:scale-95 disabled:opacity-60 whitespace-nowrap"
              title="Simulate Incoming Meta Ad / WhatsApp Webhook"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>
                {simulating ? (
                  'Syncing...'
                ) : (
                  <>
                    Simulate <span className="hidden 2xl:inline">Lead </span>Webhook
                  </>
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSchemaModal(true)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              title="View PostgreSQL Multi-Tenant Schema"
            >
              <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>SQL Schema</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <NavTabLink
                to="/"
                active={isPublic}
                onClick={() => setMobileMenuOpen(false)}
                icon={<Globe className="w-4 h-4" />}
                label="Public Website"
              />
              <NavTabLink
                to="/dashboard"
                active={isDashboard}
                onClick={() => setMobileMenuOpen(false)}
                icon={<LayoutDashboard className="w-4 h-4" />}
                label="Dashboard"
              />
              <NavTabLink
                to="/pipeline"
                active={isPipeline}
                onClick={() => setMobileMenuOpen(false)}
                icon={<Kanban className="w-4 h-4" />}
                label="Kanban Pipeline"
                count={leadCount}
              />
              <NavTabLink
                to={`/portal/${defaultPortalToken}`}
                active={isPortal}
                onClick={() => setMobileMenuOpen(false)}
                icon={<Upload className="w-4 h-4" />}
                label="Magic Portal"
              />
              <NavTabLink
                to="/settings"
                active={isSettings}
                onClick={() => setMobileMenuOpen(false)}
                icon={<Settings className="w-4 h-4" />}
                label="Integrations"
              />
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <select
                value={activeTenantId}
                onChange={(e) => setActiveTenantId(e.target.value)}
                aria-label="Mobile Tenant Selector"
                className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg w-full"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    Tenant: {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSimulateWebhook}
                className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
              >
                + Webhook
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 flex flex-col min-w-0">{children}</main>

      {/* SQL SCHEMA MODAL */}
      {showSchemaModal && <SchemaModal onClose={() => setShowSchemaModal(false)} />}
    </div>
  );
}

function NavTabLink({
  to,
  active,
  onClick,
  icon,
  label,
  badge,
  count,
}: {
  to: string;
  active: boolean;
  onClick?: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
  count?: number;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
        active
          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge && (
        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          {badge}
        </span>
      )}
      {typeof count === 'number' && (
        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
          {count}
        </span>
      )}
    </Link>
  );
}
