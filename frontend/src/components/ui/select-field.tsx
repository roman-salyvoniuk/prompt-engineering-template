import type * as React from "react";
import { ChevronDown } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  active?: boolean;
}

export function SelectField({
  id,
  label,
  active = false,
  className,
  children,
  ...props
}: SelectFieldProps) {
  return (
    <div className="relative">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <select
        id={id}
        aria-label={label}
        className={cn(
          "custom-select h-10 appearance-none rounded-lg border pl-3.5 pr-9 py-1.5 text-sm font-medium leading-snug transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          active
            ? "border-primary/70 bg-primary/8 text-foreground"
            : "border-input bg-card text-foreground hover:border-foreground/25",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
