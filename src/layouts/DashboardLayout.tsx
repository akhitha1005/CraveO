import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function DashboardLayout({
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  headerAction,
  children,
}: DashboardLayoutProps) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FFF9F3] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#17243A] text-white p-5 flex flex-col justify-between">
        <div>
          <div className="pb-5 mb-5 border-b border-white/10">
            <p className="text-xs font-medium text-[#FFE7D5]/80">{subtitle}</p>
            <h1 className="mt-1 text-lg font-bold font-display text-white">{title}</h1>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#F47738] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F47738] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {headerAction && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#17243A]/10">
            <h2 className="text-xl font-bold text-[#17243A] font-display">
              {navItems.find((n) => n.id === activeTab)?.label ?? title}
            </h2>
            <div>{headerAction}</div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
