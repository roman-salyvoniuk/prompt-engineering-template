import { useDispatch, useSelector } from "react-redux";
import { BarChart3, Compass, Library, Lock, LogOut, Search } from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useLibrary } from "@/hooks/useLibrary";
import { setCurrentView, type AppView } from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";

export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-foreground" />
      <rect
        x="6.5"
        y="7.5"
        width="19"
        height="17"
        rx="3.5"
        className="stroke-background"
        strokeWidth="2"
      />
      <path
        d="M11.25 16h4.5M13.5 13.75v4.5"
        className="stroke-background"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="20.75" cy="14.5" r="1.65" className="fill-primary" />
      <circle cx="18.75" cy="17.9" r="1.35" className="fill-background" />
    </svg>
  );
}

interface NavbarProps {
  onOpenCommandSearch: () => void;
}

export function Navbar({ onOpenCommandSearch }: NavbarProps) {
  const dispatch = useDispatch<AppDispatch>();
  const currentView = useSelector((state: RootState) => state.app.currentView);
  const { user, isAuthenticated, logout, openLoginModal, openRegisterModal } = useAuth();
  const { stats } = useLibrary();

  const handleNav = (view: AppView) => {
    dispatch(setCurrentView(view));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleLogout = () => {
    logout();
    toast.success("Signed out");
  };

  const navItems: {
    id: AppView;
    label: string;
    active: boolean;
    icon: typeof Compass;
    badge?: number;
    locked?: boolean;
  }[] = [
    {
      id: "catalog",
      label: "Catalog",
      active: currentView === "catalog" || currentView === "details",
      icon: Compass,
    },
    {
      id: "library",
      label: "Collection",
      active: currentView === "library",
      icon: Library,
      badge: isAuthenticated && stats && stats.total_games > 0 ? stats.total_games : undefined,
      locked: !isAuthenticated,
    },
    {
      id: "profile",
      label: "Stats",
      active: currentView === "profile",
      icon: BarChart3,
      locked: !isAuthenticated,
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background">
        <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 h-14 md:h-16 flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-2 sm:gap-4">
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>

          <div className="flex items-center min-w-0 shrink">
            <button
              type="button"
              onClick={() => handleNav("catalog")}
              className="pressable flex items-center gap-2 sm:gap-2.5 text-left rounded-lg min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <BrandMark className="h-6 w-6 sm:h-7 sm:w-7" />
              <span className="font-display text-[15px] sm:text-[17px] font-semibold tracking-[-0.03em] text-foreground truncate">
                GameLibrary
              </span>
            </button>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center justify-center h-16 gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={item.active ? "page" : undefined}
                className={`relative flex h-full items-center gap-2 px-4 text-[15px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  item.active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium text-foreground">
                    {item.badge}
                  </span>
                )}
                {item.locked && <Lock className="h-3.5 w-3.5 text-muted-foreground/70" />}
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-0.5 bg-primary"
                  />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandSearch}
              aria-label="Quick search (Ctrl+K)"
              className="pressable inline-flex h-8 sm:h-9 items-center gap-2 rounded-lg border border-border bg-card px-2 sm:px-3 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden lg:inline-flex items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[10px] font-medium leading-none text-muted-foreground">
                <span>Ctrl</span>
                <span>K</span>
              </kbd>
            </button>

            <ThemeToggle className="h-8 w-8 sm:h-9 sm:w-9" />

            {isAuthenticated && user ? (
              <div className="flex items-center gap-1 pl-0.5">
                <button
                  type="button"
                  onClick={() => handleNav("profile")}
                  className="pressable flex items-center gap-2 rounded-lg border border-border bg-card px-2 sm:px-2.5 py-1.5 text-left hover:border-foreground/25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground font-display text-xs font-semibold">
                    {user.username.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden xl:inline max-w-[100px] truncate text-sm font-medium text-foreground">
                    {user.username}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="h-8 w-8 sm:h-9 sm:w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={openLoginModal}
                  className="h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm font-medium"
                >
                  Sign in
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={openRegisterModal}
                  className="h-8 sm:h-9 px-2.5 sm:px-3.5 text-xs sm:text-sm font-medium"
                >
                  <span className="sm:hidden">Join</span>
                  <span className="hidden sm:inline">Create account</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-stretch justify-around border-t border-border bg-background/96 backdrop-blur-sm pb-[env(safe-area-inset-bottom,0px)]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={item.active ? "page" : undefined}
              className={`pressable relative flex flex-1 min-h-[52px] flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                item.active ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {item.active && (
                <span aria-hidden="true" className="absolute inset-x-5 top-0 h-0.5 bg-primary" />
              )}
              <span className="relative flex items-center justify-center">
                <Icon className="h-4 w-4" />
                {item.locked && (
                  <Lock className="h-2.5 w-2.5 absolute -top-1 -right-2.5 text-muted-foreground" />
                )}
              </span>
              <span className="flex items-center gap-1 leading-none">
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="font-mono tabular-nums text-[10px] text-primary-text">
                    {item.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
