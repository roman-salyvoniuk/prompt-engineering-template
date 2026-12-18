interface ToggleOption<T extends string> {
  value: T;
  label: string;
}

interface AiSegmentedToggleProps<T extends string> {
  label: string;
  value: T;
  options: readonly ToggleOption<T>[];
  disabled?: boolean;
  mono?: boolean;
  onChange: (value: T) => void;
}

export function AiSegmentedToggle<T extends string>({
  label,
  value,
  options,
  disabled = false,
  mono = false,
  onChange,
}: AiSegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-9 items-center rounded-lg border border-input bg-background p-0.5"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`pressable h-8 rounded-md px-2.5 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${
              mono ? "font-mono" : ""
            } ${
              active
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
