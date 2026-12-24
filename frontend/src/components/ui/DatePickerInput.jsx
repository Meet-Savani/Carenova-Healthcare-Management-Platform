import { useMemo, useState } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/dateUtils";

const parseYyyyMmDd = (value) => {
  if (!value || typeof value !== "string") return undefined;
  const datePart = value.split("T")[0];
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

const toYyyyMmDd = (dateObj) => {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default function DatePickerInput({
  value = "",
  onChange,
  min,
  max,
  isDateDisabled: customIsDateDisabled,
  placeholder = "Select date",
  portal = true,
  disabled = false,
  className,
}) {
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseYyyyMmDd(value), [value]);
  const minDate = useMemo(() => parseYyyyMmDd(min), [min]);
  const maxDate = useMemo(() => parseYyyyMmDd(max), [max]);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const isDateDisabled = (day) => {
    if (minDate && day < minDate) return true;
    if (maxDate && day > maxDate) return true;
    if (customIsDateDisabled?.(day)) return true;
    return false;
  };

  const canSelectToday = !isDateDisabled(today);

  const handleSelect = (day) => {
    if (!day) return;
    onChange?.(toYyyyMmDd(day));
    setOpen(false);
  };

  const displayLabel = selectedDate ? formatDate(selectedDate) : placeholder;

  const contentNode = (
    <PopoverPrimitive.Content
      align="start"
      side="bottom"
      sideOffset={6}
      collisionPadding={12}
      avoidCollisions
      sticky="always"
      className="z-[60] pointer-events-auto w-auto max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] overflow-y-auto rounded-2xl border border-border bg-card p-2.5 text-card-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
    >
      <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1 border-b border-border/60">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
          <CalendarIcon className="w-3.5 h-3.5 text-primary" />
          {selectedDate ? formatDate(selectedDate) : "Pick a date"}
        </span>
        {canSelectToday && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleSelect(today)}
            className="h-6 px-2 rounded-lg text-[11px] font-bold text-primary hover:bg-primary/10"
          >
            Today
          </Button>
        )}
      </div>

      <Calendar
        mode="single"
        selected={selectedDate}
        defaultMonth={selectedDate || minDate || today}
        onSelect={handleSelect}
        disabled={isDateDisabled}
        initialFocus
        className="p-0.5"
        classNames={{
          months: "flex flex-col",
          month: "space-y-2",
          caption: "flex justify-center pt-0.5 relative items-center",
          caption_label: "text-sm font-bold text-foreground tracking-tight",
          nav_button:
            "h-7 w-7 rounded-lg border border-border bg-muted/40 p-0 text-foreground/80 hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-colors inline-flex items-center justify-center",
          table: "w-full border-collapse",
          head_row: "flex",
          head_cell:
            "text-muted-foreground rounded-md w-8 font-bold text-[10px] uppercase tracking-wider text-center",
          row: "flex w-full mt-1",
          cell: "h-8 w-8 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
          day: "h-8 w-8 p-0 font-semibold text-xs rounded-lg hover:bg-primary/10 hover:text-primary transition-colors inline-flex items-center justify-center aria-selected:opacity-100",
          day_selected:
            "bg-primary text-white hover:bg-primary hover:text-white focus:bg-primary focus:text-white font-bold shadow-sm",
          day_today:
            "bg-primary/10 text-primary ring-1 ring-primary/30 font-bold",
          day_outside: "text-muted-foreground/40 opacity-50",
          day_disabled:
            "text-muted-foreground/35 opacity-40 cursor-not-allowed hover:bg-transparent hover:text-muted-foreground/35",
        }}
      />
    </PopoverPrimitive.Content>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "h-11 w-full rounded-xl border border-border bg-muted/40 px-3.5 flex items-center justify-between text-sm font-semibold transition-all shadow-sm",
            "hover:border-primary/60 hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/20",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            selectedDate ? "text-foreground" : "text-muted-foreground",
            className
          )}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <CalendarIcon className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">{displayLabel}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 ml-2" />
        </button>
      </PopoverTrigger>
      {portal ? <PopoverPrimitive.Portal>{contentNode}</PopoverPrimitive.Portal> : contentNode}
    </Popover>
  );
}
