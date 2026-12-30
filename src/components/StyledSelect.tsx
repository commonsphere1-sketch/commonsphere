import * as SelectPrimitive from "@radix-ui/react-select";
import { CaretDown, CaretUp, Check } from "@phosphor-icons/react";

export interface StyledSelectOption {
  value: string;
  label: string;
  /** An icon before the label, in the list and on the closed control. */
  icon?: React.ReactNode;
  /** How many there are of it, small after the label, as the site's chips have it. */
  count?: number;
  /** Shown, but not to be picked. */
  disabled?: boolean;
}

/** A heading and the options under it, as a native <optgroup> gives them. */
export interface StyledSelectGroup {
  label: string;
  options: StyledSelectOption[];
}

/**
 * A select whose dropdown matches the site rather than the operating system.
 *
 * A native <select> can be styled at rest, but the list it opens is drawn by
 * the OS and takes no CSS at all — so on this site the closed control looked
 * right and the open list did not. Radix renders the list as ordinary
 * elements, which is what makes the panel styleable, and keeps the keyboard
 * behaviour and screen-reader semantics the native control gave for free -
 * typing a name jumps to it, as it did.
 *
 * Two shapes. "inline" (the default) is a word and a caret, for a filter in a
 * line of text. "field" is a form's box, as the date picker's is (DatePick):
 * the caller's field classes, the choice at the left, the caret at the right,
 * and a list as wide as the box. Options may come in groups, each under its
 * heading, after any options of their own.
 */
export function StyledSelect({
  value,
  onValueChange,
  options = [],
  groups = [],
  ariaLabel,
  triggerClassName = "",
  variant = "inline",
  placeholder,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options?: StyledSelectOption[];
  groups?: StyledSelectGroup[];
  ariaLabel?: string;
  triggerClassName?: string;
  variant?: "inline" | "field";
  /** Shown while nothing is chosen (value ""), as a form's empty field shows its hint. */
  placeholder?: string;
}) {
  const field = variant === "field";
  const item = (o: StyledSelectOption) => (
    <SelectPrimitive.Item
      key={o.value}
      value={o.value}
      disabled={o.disabled}
      className="data-[disabled]:opacity-40 data-[disabled]:cursor-default relative flex items-center gap-2 pl-7 pr-3 py-1.5 rounded-lg text-xs font-sans text-foreground cursor-pointer select-none outline-none data-[highlighted]:bg-secondary/20 data-[highlighted]:text-foreground data-[state=checked]:text-secondary transition-colors"
    >
      <SelectPrimitive.ItemIndicator className="absolute left-2 flex items-center">
        <Check size={11} weight="bold" />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText>
        {o.icon || o.count !== undefined ? (
          <span className="inline-flex items-center gap-1.5">
            {o.icon}
            {o.label}
            {o.count !== undefined && <span className="font-mono text-[10px] opacity-75">{o.count}</span>}
          </span>
        ) : (
          o.label
        )}
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={
          field
            ? `flex items-center justify-between gap-2 text-left cursor-pointer ${triggerClassName}`
            : `flex items-center gap-1 bg-transparent text-xs font-sans text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 rounded cursor-pointer shrink-0 transition-colors ${triggerClassName}`
        }
      >
        {field ? (
          <span className="min-w-0 truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
        ) : (
          <SelectPrimitive.Value placeholder={placeholder} />
        )}
        <SelectPrimitive.Icon asChild>
          {field ? (
            <CaretDown size={15} className="text-muted-foreground shrink-0" />
          ) : (
            <CaretDown size={10} weight="bold" className="opacity-70" />
          )}
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        {/* No taller than the room above or below its control: on a short window its first options ran off the screen. */}
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className={`dropdown-glass z-50 overflow-hidden rounded-xl border animate-fade-in ${
            field ? "w-[var(--radix-select-trigger-width)] max-h-[min(20rem,var(--radix-select-content-available-height))]" : "min-w-[12rem] max-h-[min(18rem,var(--radix-select-content-available-height))]"
          }`}
        >
          <SelectPrimitive.ScrollUpButton className="flex items-center justify-center py-1 text-muted-foreground">
            <CaretUp size={10} weight="bold" />
          </SelectPrimitive.ScrollUpButton>

          <SelectPrimitive.Viewport className="p-1">
            {options.map(item)}
            {groups.map((g, i) => (
              <SelectPrimitive.Group key={g.label}>
                {(i > 0 || options.length > 0) && <SelectPrimitive.Separator className="h-px my-1 mx-2 bg-border" />}
                {/* The heading in the side menu's own small capitals; opacity, not a "/50" colour, which the theme's
                    colours do not take. */}
                <SelectPrimitive.Label className="px-3 pt-2 pb-1 text-[9px] font-semibold uppercase tracking-[0.16em] font-sans text-muted-foreground opacity-80">
                  {g.label}
                </SelectPrimitive.Label>
                {g.options.map(item)}
              </SelectPrimitive.Group>
            ))}
          </SelectPrimitive.Viewport>

          <SelectPrimitive.ScrollDownButton className="flex items-center justify-center py-1 text-muted-foreground">
            <CaretDown size={10} weight="bold" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
