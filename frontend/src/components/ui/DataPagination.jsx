import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Clean, responsive pagination bar shared across tables, grids, and review dialogs.
 */
export default function DataPagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemLabel = "records",
  compact = false,
  className = "",
}) {
  if (!totalItems || totalItems <= 0) return null;
  if (totalPages <= 1 && !onPageSizeChange) return null;

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = new Set([1, totalPages, page, page - 1, page + 1]);
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20 text-xs ${className}`}
    >
      <div className="flex items-center gap-3 text-muted-foreground font-medium">
        <span>
          Showing <span className="font-bold text-foreground">{startItem}–{endItem}</span> of{" "}
          <span className="font-bold text-foreground">{totalItems.toLocaleString("en-IN")}</span> {itemLabel}
        </span>

        {!compact && onPageSizeChange && (
          <div
            role="group"
            aria-label="Rows per page"
            className="inline-flex items-center gap-1"
          >
            {pageSizeOptions.map((opt) => {
              const active = opt === pageSize;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onPageSizeChange(opt)}
                  aria-pressed={active}
                  className={`h-8 min-w-[40px] px-3 rounded-full text-xs transition-colors cursor-pointer ${
                    active
                      ? "bg-muted text-foreground font-bold dark:bg-zinc-800 dark:text-white shadow-sm"
                      : "text-muted-foreground font-medium hover:text-primary hover:bg-primary/8"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {!compact && <span className="hidden sm:inline">Prev</span>}
          </Button>

          {pageNumbers.map((num, idx) => {
            const prev = pageNumbers[idx - 1];
            const showEllipsis = prev && num - prev > 1;
            return (
              <span key={num} className="inline-flex items-center gap-1">
                {showEllipsis && <span className="px-1 text-muted-foreground">…</span>}
                <Button
                  type="button"
                  variant={num === page ? "default" : "ghost"}
                  size="sm"
                  onClick={() => onPageChange(num)}
                  className={`h-8 min-w-8 px-2 rounded-lg text-xs font-semibold ${
                    num === page ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80"
                  }`}
                >
                  {num}
                </Button>
              </span>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1"
          >
            {!compact && <span className="hidden sm:inline">Next</span>}
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
