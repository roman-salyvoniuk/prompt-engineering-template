import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Heart, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLibrary } from "@/hooks/useLibrary";
import { closeStatusDialog } from "@/store/slices/appSlice";
import type { AppDispatch, RootState } from "@/store/store";
import type { LibraryEntry, PlayStatus } from "@/types";

interface DialogFormProps {
  entry: LibraryEntry;
  onClose: () => void;
}

function StatusRatingDialogForm({ entry, onClose }: DialogFormProps) {
  const { updateEntry, removeEntry, isMutating } = useLibrary();
  const [status, setStatus] = useState<PlayStatus>(entry.status);
  const [rating, setRating] = useState<number | null>(entry.rating);
  const [notes, setNotes] = useState<string>(entry.notes ?? "");
  const [isFavorite, setIsFavorite] = useState<boolean>(entry.is_favorite ?? false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const gameTitle = entry.game?.title ?? "Game";

  const handleSave = async () => {
    try {
      await updateEntry(entry.id, {
        status,
        rating,
        notes,
        is_favorite: isFavorite,
      });
      toast.success(`Updated ${gameTitle}`);
      onClose();
    } catch {
      toast.error(`Could not save changes for ${gameTitle}.`);
    }
  };

  const handleConfirmedRemove = async () => {
    try {
      await removeEntry(entry.id);
      toast.success(`Removed ${gameTitle} from your collection`);
      onClose();
    } catch {
      toast.error(`Could not remove ${gameTitle}.`);
    }
  };

  return (
    <>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {gameTitle}</DialogTitle>
          <DialogDescription>
            Update your play status, rating, favorite mark, and personal notes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-3.5 py-2.5">
            <span className="text-sm font-medium text-foreground">Favorite</span>
            <Button
              type="button"
              size="sm"
              variant={isFavorite ? "default" : "outline"}
              aria-pressed={isFavorite}
              onClick={() => setIsFavorite((prev) => !prev)}
              className="h-8 text-xs"
            >
              <Heart className={`h-3.5 w-3.5 ${isFavorite ? "fill-current" : ""}`} />
              {isFavorite ? "Favorited" : "Mark favorite"}
            </Button>
          </div>

          <div className="space-y-2">
            <Label>Play status</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "want_to_play", label: "Want to play" },
                  { id: "playing", label: "Playing" },
                  { id: "completed", label: "Completed" },
                ] as const
              ).map((item) => {
                const active = status === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(item.id)}
                    className={`pressable rounded-lg border px-2 py-2.5 text-center text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "border-foreground bg-foreground text-background font-semibold"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Rating (1–10)</Label>
              {rating !== null && (
                <button
                  type="button"
                  onClick={() => setRating(null)}
                  className="text-xs text-muted-foreground hover:text-destructive underline cursor-pointer"
                >
                  Clear rating
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                const isSelected = rating === score;
                const isInRange = rating !== null && score < rating;
                return (
                  <button
                    key={score}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setRating(isSelected ? null : score)}
                    aria-label={`Rate ${score} out of 10`}
                    className={`pressable flex h-9 items-center justify-center rounded-lg border font-mono tabular-nums text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : isInRange
                          ? "border-primary/35 bg-primary/12 text-foreground"
                          : "border-border bg-background text-foreground hover:border-foreground/30"
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
            {rating !== null && (
              <p className="flex items-center gap-1 font-mono tabular-nums text-xs text-amber-600 dark:text-amber-400 font-medium pt-0.5">
                <Star className="h-3.5 w-3.5 fill-current" />
                Rated {rating} / 10
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="dialog-notes">Notes</Label>
              <span className="font-mono tabular-nums text-xs text-muted-foreground">
                {notes.length} / 1000
              </span>
            </div>
            <Textarea
              id="dialog-notes"
              maxLength={1000}
              rows={3}
              placeholder="Write your thoughts, checkpoints, or short review..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => setConfirmOpen(true)}
              disabled={isMutating}
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </Button>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isMutating}>
                Cancel
              </Button>
              <Button type="button" onClick={handleSave} disabled={isMutating}>
                {isMutating ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove from collection?"
        description={`Remove "${gameTitle}" from your personal collection? The catalog entry will not be affected.`}
        confirmLabel="Remove game"
        isLoading={isMutating}
        onConfirm={handleConfirmedRemove}
      />
    </>
  );
}

export function StatusRatingDialog() {
  const dispatch = useDispatch<AppDispatch>();
  const { isStatusDialogOpen, statusDialogEntry } = useSelector((state: RootState) => state.app);

  const handleClose = () => {
    dispatch(closeStatusDialog());
  };

  if (!statusDialogEntry) return null;

  return (
    <Dialog open={isStatusDialogOpen} onOpenChange={(open) => !open && handleClose()}>
      <StatusRatingDialogForm
        key={statusDialogEntry.id}
        entry={statusDialogEntry}
        onClose={handleClose}
      />
    </Dialog>
  );
}
