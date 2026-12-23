import { useState } from "react";
import { Clock, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatHHMMTo12h, parseHHMMToMinutes } from "@/utils/hospitalTiming";

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 15, 20, 30, 40, 45];

export default function TimePickerInput({
  value = "09:00",
  onChange,
  accentClass = "text-primary",
  className,
}) {
  const [open, setOpen] = useState(false);

  const totalMins = parseHHMMToMinutes(value) ?? 540;
  const hour24 = Math.floor(totalMins / 60);
  const minute = totalMins % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const emitChange = (nextHour12, nextMinute, nextPeriod) => {
    let h24 = nextHour12 % 12;
    if (nextPeriod === "PM") h24 += 12;
    const formatted = `${String(h24).padStart(2, "0")}:${String(nextMinute).padStart(2, "0")}`;
    onChange?.(formatted);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "h-11 w-full rounded-xl border border-border bg-muted/40 px-3.5 flex items-center justify-between text-sm font-semibold text-foreground hover:border-primary/60 hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm",
            className
          )}
        >
          <span className="inline-flex items-center gap-2">
            <Clock className={cn("w-4 h-4 shrink-0", accentClass)} />
            <span>{formatHHMMTo12h(value)}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 rounded-2xl border border-border bg-card p-3.5 shadow-xl space-y-3"
      >
        <div className="flex items-center justify-between pb-2 border-b border-border/60">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Clock className={cn("w-3.5 h-3.5", accentClass)} />
            <span>{formatHHMMTo12h(value)}</span>
          </div>
          <div className="inline-flex rounded-lg bg-muted p-0.5 border border-border">
            {["AM", "PM"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => emitChange(hour12, minute, p)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-bold transition-all",
                  period === p
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Hour
          </p>
          <div className="grid grid-cols-6 gap-1.5">
            {HOURS_12.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => emitChange(h, minute, period)}
                className={cn(
                  "h-8 rounded-lg text-xs font-bold transition-all border",
                  hour12 === h
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-muted/40 text-foreground border-border/60 hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                {String(h).padStart(2, "0")}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Minute
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => emitChange(hour12, m, period)}
                className={cn(
                  "h-8 rounded-lg text-xs font-bold transition-all border",
                  minute === m
                    ? "bg-primary text-white border-primary shadow-sm"
                    : "bg-muted/40 text-foreground border-border/60 hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                :{String(m).padStart(2, "0")}
              </button>
            ))}
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => setOpen(false)}
          className="w-full h-8 rounded-xl text-xs font-bold"
        >
          Done
        </Button>
      </PopoverContent>
    </Popover>
  );
}
