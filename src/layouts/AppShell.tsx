import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  Bell,
  Bot,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Container as ContainerIcon,
  History,
  LayoutDashboard,
  Menu,
  Network,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useContainersQuery,
  useIncidentsQuery,
  useOverviewQuery,
  useServicesQuery,
} from '@/hooks/useSentinelData';
import { useSentinelStore } from '@/stores/sentinelStore';
import { formatRelativeTime } from '@/utils/formatters';
import { healthToVariant, StatusBadge } from '@/components/common/StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  title: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', title: 'Command Centre Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/infrastructure', label: 'Infrastructure', title: 'Docker Infrastructure', icon: <ContainerIcon className="h-4 w-4" /> },
  { to: '/services', label: 'Services', title: 'Monitored Services', icon: <Server className="h-4 w-4" /> },
  { to: '/incidents', label: 'Incidents', title: 'Incident Management', icon: <AlertOctagon className="h-4 w-4" /> },
  { to: '/intelligence', label: 'Reasoning Explorer', title: 'Live Intelligence & Validation', icon: <Activity className="h-4 w-4" /> },
  { to: '/investigation', label: 'AI Investigation', title: 'AI Multi-Agent Investigation', icon: <Bot className="h-4 w-4" /> },
  { to: '/dependencies', label: 'Dependency Map', title: 'Service Dependency Map', icon: <Network className="h-4 w-4" /> },
  { to: '/repair-centre', label: 'Repair Centre', title: 'Validated Repair Plans & Human Approvals', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/recovery', label: 'Recovery Console', title: 'Controlled Recovery Console', icon: <ShieldAlert className="h-4 w-4" /> },
  { to: '/simulator', label: 'Scenario Simulator', title: 'Interactive Scenario Simulator (Scenarios A-E)', icon: <Activity className="h-4 w-4" /> },
  { to: '/audit', label: 'Audit & Memory', title: 'Operational Memory & Audit Centre', icon: <History className="h-4 w-4" /> },
  { to: '/history', label: 'Incident History', title: 'Incident & Recovery History', icon: <History className="h-4 w-4" /> },
  { to: '/settings', label: 'Settings', title: 'System & Runtime Settings', icon: <Settings className="h-4 w-4" /> },
];

export const AppShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const sidebarCollapsed = useSentinelStore((s) => s.sidebarCollapsed);
  const mobileMenuOpen = useSentinelStore((s) => s.mobileMenuOpen);
  const toggleSidebar = useSentinelStore((s) => s.toggleSidebar);
  const setMobileMenuOpen = useSentinelStore((s) => s.setMobileMenuOpen);
  const globalSearch = useSentinelStore((s) => s.globalSearch);
  const setGlobalSearch = useSentinelStore((s) => s.setGlobalSearch);
  const backendState = useSentinelStore((s) => s.backendState);
  const wsConnected = useSentinelStore((s) => s.wsConnected);
  const notifications = useSentinelStore((s) => s.notifications);
  const markAllNotificationsRead = useSentinelStore((s) => s.markAllNotificationsRead);
  const clearNotifications = useSentinelStore((s) => s.clearNotifications);
  const triggerRefresh = useSentinelStore((s) => s.triggerRefresh);

  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const overviewQuery = useOverviewQuery();
  const servicesQuery = useServicesQuery();
  const incidentsQuery = useIncidentsQuery();
  const containersQuery = useContainersQuery();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const pageTitle = useMemo(() => {
    if (location.pathname.startsWith('/services/')) return 'Service Detail';
    if (location.pathname.startsWith('/incidents/')) return 'Incident Detail';
    const match = NAV_ITEMS.find((item) => item.to === location.pathname);
    return match?.title ?? 'Project Sentinel';
  }, [location.pathname]);

  const systemHealth = useMemo(() => {
    const overview = overviewQuery.data;
    if (!overview) return 'unknown' as const;
    if (overview.criticalServices > 0) return 'critical' as const;
    if (overview.degradedServices > 0 || overview.activeIncidents > 0) return 'degraded' as const;
    return 'healthy' as const;
  }, [overviewQuery.data]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ kind: string; label: string; sub: string; route: string }> = [];

    (servicesQuery.data ?? []).forEach((s) => {
      if (s.name.toLowerCase().includes(q) || s.version.toLowerCase().includes(q)) {
        results.push({
          kind: 'Service',
          label: s.name,
          sub: `${s.version} • ${s.health.toUpperCase()}`,
          route: `/services/${s.id}`,
        });
      }
    });

    (incidentsQuery.data ?? []).forEach((inc) => {
      if (
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.affectedService.toLowerCase().includes(q)
      ) {
        results.push({
          kind: 'Incident',
          label: `${inc.id} — ${inc.title}`,
          sub: `${inc.severity.toUpperCase()} • ${inc.status}`,
          route: `/incidents/${inc.id}`,
        });
      }
    });

    (containersQuery.data ?? []).forEach((cnt) => {
      if (cnt.name.toLowerCase().includes(q) || cnt.image.toLowerCase().includes(q)) {
        results.push({
          kind: 'Container',
          label: cnt.name,
          sub: `${cnt.image} • CPU ${cnt.cpuPercent.toFixed(1)}%`,
          route: '/infrastructure',
        });
      }
    });

    return results.slice(0, 8);
  }, [globalSearch, servicesQuery.data, incidentsQuery.data, containersQuery.data]);

  const handleRefresh = () => {
    triggerRefresh();
    toast.success('Refreshing telemetry from backend');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-sentinel-border px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/40 bg-gradient-to-br from-blue-500/20 via-cyan-500/15 to-violet-500/20">
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
            </div>
            {(!sidebarCollapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate text-xs font-bold tracking-widest text-sentinel-text">
                  SENTINEL
                </p>
                <p className="truncate text-[10px] text-cyan-400/90">AI SRE COMMAND</p>
              </div>
            )}
          </div>
          {!isMobile ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-md p-1 text-sentinel-muted transition hover:bg-sentinel-elevated hover:text-sentinel-text"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close mobile menu"
              className="rounded-md p-1 text-sentinel-muted hover:text-sentinel-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="space-y-1 p-2.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => isMobile && setMobileMenuOpen(false)}
              title={sidebarCollapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'border border-cyan-500/35 bg-cyan-500/12 text-cyan-200 shadow-sm'
                    : 'border border-transparent text-sentinel-muted hover:border-sentinel-border hover:bg-sentinel-elevated/70 hover:text-sentinel-text'
                }`
              }
            >
              <span className="shrink-0">{item.icon}</span>
              {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            title="Open NEXORA Target Storefront"
            className="group flex items-center gap-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-2 text-xs font-medium text-cyan-200 transition-all hover:bg-cyan-500/20"
          >
            <Server className="h-4 w-4 shrink-0" />
            {(!sidebarCollapsed || isMobile) && <span className="truncate">NEXORA Storefront</span>}
          </a>
          <a
            href="/security-lab/"
            target="_blank"
            rel="noreferrer"
            title="Open Standalone NEXORA Security Lab"
            className="group flex items-center gap-3 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-2 text-xs font-medium text-violet-200 transition-all hover:bg-violet-500/20"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {(!sidebarCollapsed || isMobile) && <span className="truncate">Security Lab</span>}
          </a>
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-sentinel-border p-3">
        {(!sidebarCollapsed || isMobile) && (
          <div className="rounded-lg border border-sentinel-border bg-sentinel-bg/70 p-2.5 text-[11px]">
            <div className="flex items-center justify-between text-sentinel-muted">
              <span>API Link</span>
              <span className="flex items-center gap-1 font-mono text-[10px]">
                {backendState === 'connected' ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span className="text-emerald-300">ONLINE</span>
                  </>
                ) : backendState === 'connecting' ? (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span className="text-cyan-300">CONNECTING</span>
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                    <span className="text-red-300">OFFLINE</span>
                  </>
                )}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-sentinel-subtle">
              <span>WebSocket</span>
              <span className="font-mono text-[10px]">{wsConnected ? 'OPEN' : 'CLOSED'}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2.5 rounded-lg px-1.5 py-1">
          <UserCircle2 className="h-6 w-6 shrink-0 text-sentinel-muted" />
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-sentinel-text">SRE Lead</p>
              <p className="truncate text-[10px] text-sentinel-subtle">oncall@sentinel.local</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sentinel-bg text-sentinel-text">
      <aside
        className={`hidden shrink-0 border-r border-sentinel-border bg-sentinel-surface transition-all duration-200 lg:block ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-sentinel-border bg-sentinel-surface">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-sentinel-border bg-sentinel-surface/90 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-md border border-sentinel-border p-1.5 text-sentinel-muted hover:text-sentinel-text lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold text-sentinel-text sm:text-base">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="relative hidden max-w-sm flex-1 md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sentinel-subtle" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search services, incidents, containers..."
                aria-label="Global search"
                className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg/80 py-1.5 pl-8 pr-3 text-xs text-sentinel-text placeholder:text-sentinel-subtle focus:border-cyan-500/60 focus:outline-none"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="sentinel-panel-elevated absolute left-0 right-0 top-full z-40 mt-1.5 max-h-72 overflow-y-auto p-1.5">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.route}-${idx}`}
                      type="button"
                      onMouseDown={() => {
                        setGlobalSearch('');
                        navigate(res.route);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-sentinel-elevated"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-sentinel-text">{res.label}</p>
                        <p className="truncate text-[11px] text-sentinel-muted">{res.sub}</p>
                      </div>
                      <span className="shrink-0 rounded border border-sentinel-border px-1.5 py-0.5 text-[10px] text-cyan-300">
                        {res.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                title="Configure backend & WebSocket connection"
                className="hidden items-center gap-1.5 rounded-lg border border-sentinel-border bg-sentinel-elevated/70 px-2.5 py-1.5 text-xs text-sentinel-muted transition hover:border-sentinel-borderStrong hover:text-sentinel-text sm:flex"
              >
                {backendState === 'connected' ? (
                  <>
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Backend Live</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-red-400" />
                    <span className="text-red-300">
                      {backendState === 'connecting' ? 'Connecting...' : 'Backend Offline'}
                    </span>
                  </>
                )}
              </button>

              <StatusBadge variant={healthToVariant(systemHealth)} className="hidden sm:inline-flex">
                <Activity className="h-3 w-3" />
                <span className="uppercase">{systemHealth}</span>
              </StatusBadge>

              <button
                type="button"
                onClick={handleRefresh}
                aria-label="Refresh telemetry"
                title="Refresh telemetry"
                className="rounded-lg border border-sentinel-border bg-sentinel-elevated/70 p-1.5 text-sentinel-muted transition hover:border-cyan-500/40 hover:text-cyan-300"
              >
                <RefreshCw className="h-4 w-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Toggle notification centre"
                  className="relative rounded-lg border border-sentinel-border bg-sentinel-elevated/70 p-1.5 text-sentinel-muted transition hover:border-sentinel-borderStrong hover:text-sentinel-text"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyan-500 px-1 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="sentinel-panel-elevated absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden">
                    <div className="flex items-center justify-between border-b border-sentinel-border px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-sentinel-text">
                        Notification Centre
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          title="Mark all read"
                          className="rounded p-1 text-sentinel-muted hover:bg-sentinel-elevated hover:text-sentinel-text"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={clearNotifications}
                          title="Clear notifications"
                          className="rounded p-1 text-sentinel-muted hover:bg-sentinel-elevated hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="max-h-72 divide-y divide-sentinel-border/60 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-sentinel-muted">
                          No WebSocket notifications received yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.route) navigate(n.route);
                            }}
                            className={`flex w-full flex-col gap-1 px-3.5 py-2.5 text-left transition hover:bg-sentinel-elevated/60 ${
                              !n.read ? 'bg-cyan-500/5' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-sentinel-text">
                                {n.title}
                              </span>
                              <span className="text-[10px] text-sentinel-subtle">
                                {formatRelativeTime(n.timestamp)}
                              </span>
                            </div>
                            <p className="text-[11px] text-sentinel-muted">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="sentinel-grid-bg flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-[1600px] space-y-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
