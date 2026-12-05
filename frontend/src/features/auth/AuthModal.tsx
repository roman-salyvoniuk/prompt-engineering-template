import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
    login,
    register,
    isLoginLoading,
    isRegisterLoading,
  } = useAuth();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      if (authModalMode === "login") {
        const res = await login({ email, password });
        toast.success(`Signed in as ${res.user.username}`);
      } else {
        const res = await register({ username, email, password });
        toast.success(`Account created for ${res.user.username}`);
      }
      setUsername("");
      setEmail("");
      setPassword("");
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string } };
      setErrorMessage(errorObj.data?.detail || "Could not complete authentication. Try again.");
    }
  };

  const handleTabSwitch = (newMode: "login" | "register") => {
    setAuthModalMode(newMode);
    setErrorMessage(null);
  };

  const handleClose = () => {
    closeAuthModal();
    setErrorMessage(null);
  };

  const isLoading = isLoginLoading || isRegisterLoading;

  return (
    <Dialog open={isAuthModalOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {authModalMode === "login" ? "Sign in to GameLibrary" : "Create your account"}
          </DialogTitle>
          <DialogDescription>
            {authModalMode === "login"
              ? "Access your saved games, personal ratings, and playthrough notes."
              : "Start tracking the games you want to play, are playing, or have finished."}
          </DialogDescription>
        </DialogHeader>

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 rounded-lg border border-border bg-muted p-1 text-sm font-medium"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authModalMode === "login"}
            className={`pressable rounded-md py-2 text-sm transition-[background-color,color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              authModalMode === "login"
                ? "bg-card text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => handleTabSwitch("login")}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authModalMode === "register"}
            className={`pressable rounded-md py-2 text-sm transition-[background-color,color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              authModalMode === "register"
                ? "bg-card text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => handleTabSwitch("register")}
          >
            Create account
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {authModalMode === "register" && (
            <div className="space-y-1.5">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Choose a username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                disabled={isLoading}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={authModalMode === "login" ? "current-password" : "new-password"}
              enterKeyHint="done"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              disabled={isLoading}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading
                ? "Submitting..."
                : authModalMode === "login"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
