import { useState } from "react";
import { CheckCircle2, Clock, Gamepad2, Heart, Save, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { LibraryEntry, PlayStatus } from "@/types";

interface TrackingNotesEditorProps {
  initialNotes: string;
  isMutating: boolean;
  onNotesSave: (notes: string) => Promise<void>;
}

function TrackingNotesEditor({ initialNotes, isMutating, onNotesSave }: TrackingNotesEditorProps) {
  const [notesDraft, setNotesDraft] = useState(initialNotes);

  const handleSaveNotes = async () => {
    await onNotesSave(notesDraft);
  };

  return (
    <div className="space-y-2.5 border-t border-border pt-5">
      <div className="flex items-center justify-between">
        <Label htmlFor="tracking-notes" className="text-sm font-medium text-foreground">
          Notes
        </Label>
        <span className="font-mono tabular-nums text-xs text-muted-foreground">
          {notesDraft.length} / 1000
        </span>
      </div>
      <Textarea
        id="tracking-notes"
        maxLength={1000}
        rows={3}
        placeholder="Write progress checkpoints, build notes, or thoughts..."
        value={notesDraft}
        onChange={(e) => setNotesDraft(e.target.value)}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={isMutating || notesDraft.trim() === initialNotes.trim()}
          onClick={handleSaveNotes}
        >
          <Save className="h-3.5 w-3.5" />
          Save notes
        </Button>
      </div>
    </div>
  );
}

interface GameTrackingCardProps {
  isAuthenticated: boolean;
  inLibrary: boolean;
  entry?: LibraryEntry;
  isMutating: boolean;
  onStatusChange: (newStatus: PlayStatus) => Promise<void>;
  onRatingChange: (newRating: number | null) => Promise<void>;
  onFavoriteToggle: () => Promise<void>;
  onNotesSave: (notes: string) => Promise<void>;
  onRequestRemove: () => void;
}

const STATUS_OPTIONS = [
  { id: "want_to_play", label: "Want to play", icon: Clock },
  { id: "playing", label: "Currently playing", icon: Gamepad2 },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
] as const;

export function GameTrackingCard({
  isAuthenticated,
  inLibrary,
  entry,
  isMutating,
  onStatusChange,
  onRatingChange,
  onFavoriteToggle,
  onNotesSave,
  onRequestRemove,
}: GameTrackingCardProps) {
  if (isAuthenticated && inLibrary && entry) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-lg tracking-tight text-foreground">
            Your log
          </h2>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant={entry.is_favorite ? "default" : "outline"}
              size="icon"
              aria-pressed={entry.is_favorite}
              aria-label={entry.is_favorite ? "Remove from favorites" : "Mark as favorite"}
              onClick={onFavoriteToggle}
              disabled={isMutating}
              className="h-8 w-8"
            >
              <Heart className={`h-3.5 w-3.5 ${entry.is_favorite ? "fill-current" : ""}`} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRequestRemove}
              className="text-xs text-destructive hover:bg-destructive/10 h-8 px-2.5"
              disabled={isMutating}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium text-foreground">Status</span>
          <div className="grid grid-cols-1 gap-1.5">
            {STATUS_OPTIONS.map((s) => {
              const Icon = s.icon;
              const active = entry.status === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={isMutating}
                  aria-pressed={active}
                  onClick={() => onStatusChange(s.id)}
                  className={`pressable flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/25"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">Rating</span>
            {entry.rating !== null ? (
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-medium text-amber-600 dark:text-amber-400">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {entry.rating} / 10
                </span>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => onRatingChange(null)}
                  className="text-xs text-muted-foreground hover:text-destructive underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Unrated</span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
              const isSelected = entry.rating === score;
              const isInRange = entry.rating !== null && score < entry.rating;
              return (
                <button
                  key={score}
                  type="button"
                  disabled={isMutating}
                  aria-pressed={isSelected}
                  onClick={() => onRatingChange(isSelected ? null : score)}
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
        </div>

        <TrackingNotesEditor
          key={`${entry.id}:${entry.notes ?? ""}`}
          initialNotes={entry.notes ?? ""}
          isMutating={isMutating}
          onNotesSave={onNotesSave}
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
      <h2 className="font-display font-semibold text-lg tracking-tight text-foreground">
        Track this title
      </h2>
      <ul className="space-y-2.5 text-sm text-muted-foreground leading-relaxed">
        <li>Assign a play status to keep your active queue organized.</li>
        <li>Save a 1–10 personal score, favorite mark, and playthrough notes.</li>
        <li>Export your full collection anytime in JSON or CSV format.</li>
      </ul>
    </div>
  );
}
