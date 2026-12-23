import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const RATING_LABELS = {
  1: "Poor",
  1.5: "Needs Improvement",
  2: "Fair",
  2.5: "Average",
  3: "Good",
  3.5: "Very Good",
  4: "Great",
  4.5: "Excellent",
  5: "Outstanding",
};

export function getRatingLabel(value) {
  const rounded = Math.round(Number(value || 0) * 2) / 2;
  return RATING_LABELS[rounded] || "";
}

function StarGlyph({ fillPercent = 0, sizeClass = "w-4 h-4" }) {
  const clamped = Math.max(0, Math.min(100, fillPercent));
  return (
    <span className={cn("relative inline-flex items-center justify-center shrink-0", sizeClass)}>
      <Star className={cn("shrink-0 text-slate-300 dark:text-slate-600", sizeClass)} />
      {clamped > 0 && (
        <span
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - clamped}% 0 0)` }}
        >
          <Star className={cn("shrink-0 fill-amber-400 text-amber-400", sizeClass)} />
        </span>
      )}
    </span>
  );
}

export function StarRatingDisplay({
  rating = 0,
  count = 0,
  variant = "stars",
  size = "sm",
  showLabel = true,
  className,
}) {
  const numRating = Number(rating || 0);
  const hasRatings = count > 0 && numRating > 0;
  const starSize = size === "md" ? "w-4 h-4" : size === "lg" ? "w-5 h-5" : "w-3.5 h-3.5";

  if (variant === "badge") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold whitespace-nowrap shadow-2xs",
          className
        )}
      >
        <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
        <span>{Number.isInteger(numRating) ? numRating : numRating.toFixed(1)}/5</span>
      </span>
    );
  }

  if (!hasRatings) {
    return (
      <span className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground font-medium whitespace-nowrap", className)}>
        <Star className={cn(starSize, "text-muted-foreground/40 shrink-0")} />
        <span>No ratings yet</span>
      </span>
    );
  }

  const displayScore = numRating.toFixed(1);

  return (
    <div
      className={cn("inline-flex items-center gap-1 whitespace-nowrap", className)}
      aria-label={`Average rating ${displayScore} out of 5`}
    >
      <Star className={cn(starSize, "fill-amber-400 text-amber-400 shrink-0")} />
      <span className="text-xs font-bold text-foreground">{displayScore}</span>
      {showLabel && (
        <span className="text-[11px] font-medium text-muted-foreground">
          ({count})
        </span>
      )}
    </div>
  );
}

export function InteractiveStarRating({ value = 5, onChange }) {
  const [hoverValue, setHoverValue] = useState(null);
  const activeValue = hoverValue ?? value;

  const computeStarValue = (starIndex, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const clientX = event.touches?.[0]?.clientX ?? event.clientX;
    const offsetX = clientX - rect.left;
    const isLeftHalf = offsetX < rect.width / 2;
    if (isLeftHalf) {
      return starIndex === 1 ? 1 : starIndex - 0.5;
    }
    return starIndex;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-muted/35 border border-border"
        onMouseLeave={() => setHoverValue(null)}
      >
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const diff = activeValue - (starIndex - 1);
          const fillPct = diff >= 1 ? 100 : diff >= 0.5 ? 50 : 0;
          return (
            <button
              key={starIndex}
              type="button"
              onMouseMove={(e) => setHoverValue(computeStarValue(starIndex, e))}
              onClick={(e) => onChange(computeStarValue(starIndex, e))}
              className="p-1 rounded-xl hover:scale-110 active:scale-95 transition-transform focus:outline-none"
              aria-label={`Rate ${starIndex} stars`}
            >
              <StarGlyph fillPercent={fillPct} sizeClass="w-9 h-9" />
            </button>
          );
        })}
      </div>

      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-500/25">
        {Number.isInteger(activeValue) ? `${activeValue}.0` : activeValue.toFixed(1)} / 5
        <span className="opacity-50">•</span>
        {getRatingLabel(activeValue)}
      </span>
    </div>
  );
}
