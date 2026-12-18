import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Lock } from "lucide-react";
import { Toaster } from "sonner";
import { CommandSearchDialog } from "@/components/CommandSearchDialog";
import { BrandMark, Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { AiLabPage } from "@/features/ai/AiLabPage";
import { AuthModal } from "@/features/auth/AuthModal";
import { CatalogPage } from "@/features/games/CatalogPage";
import { GameDetailsPage } from "@/features/games/GameDetailsPage";
import { MyLibraryPage } from "@/features/games/MyLibraryPage";
import { ProfilePage } from "@/features/games/ProfilePage";
import { StatusRatingDialog } from "@/features/games/StatusRatingDialog";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { setCurrentView } from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";

function GuestProtectedView() {
  const dispatch = useDispatch<AppDispatch>();
  const { openLoginModal, openRegisterModal } = useAuth();

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-16">
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center space-y-5">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
          <Lock className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Sign in to view your collection
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create an account or sign in to organize your backlog board, record 1–10 ratings, write
            playthrough notes, and view genre stats.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Button type="button" onClick={openLoginModal}>
            Sign in
          </Button>
          <Button type="button" variant="outline" onClick={openRegisterModal}>
            Create account
          </Button>
          <Button type="button" variant="ghost" onClick={() => dispatch(setCurrentView("catalog"))}>
            Back to catalog
          </Button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const currentView = useSelector((state: RootState) => state.app.currentView);
  const { isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const [commandOpen, setCommandOpen] = useState(false);

  const renderMainView = () => {
    if (currentView === "details") return <GameDetailsPage />;
    if (currentView === "ai_lab") return <AiLabPage />;
    if (currentView === "library") {
      return isAuthenticated ? <MyLibraryPage /> : <GuestProtectedView />;
    }
    if (currentView === "profile") {
      return isAuthenticated ? <ProfilePage /> : <GuestProtectedView />;
    }
    return <CatalogPage />;
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col">
      <Navbar onOpenCommandSearch={() => setCommandOpen(true)} />

      <main
        id="main-content"
        className="flex-1 w-full pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-16"
      >
        {renderMainView()}
      </main>

      <footer className="border-t border-border bg-background pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-5 w-5" />
            <span className="font-display font-semibold text-foreground tracking-[-0.02em]">
              GameLibrary
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm">
            <button
              type="button"
              onClick={() => dispatch(setCurrentView("catalog"))}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => dispatch(setCurrentView("ai_lab"))}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              AI Lab
            </button>
            <button
              type="button"
              onClick={() => dispatch(setCurrentView("library"))}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => dispatch(setCurrentView("profile"))}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Stats
            </button>
          </div>

          <span className="font-mono tabular-nums text-xs text-muted-foreground">
            2,279 titles indexed
          </span>
        </div>
      </footer>

      <CommandSearchDialog open={commandOpen} onOpenChange={setCommandOpen} />
      <AuthModal />
      <StatusRatingDialog />
      <Toaster
        theme={theme}
        position="bottom-right"
        offset={20}
        mobileOffset={{ bottom: 72, left: 16, right: 16 }}
        toastOptions={{
          style: {
            background: "var(--card)",
            color: "var(--card-foreground)",
            border: "1px solid var(--border)",
            fontFamily: "var(--font-sans)",
          },
        }}
      />
    </div>
  );
}

export default App;
