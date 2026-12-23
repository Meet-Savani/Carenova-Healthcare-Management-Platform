import ClearableSearch from "@/components/ui/ClearableSearch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Search, SlidersHorizontal } from "lucide-react";

export function sortBlogs(list = [], sortBy = "newest") {
  return [...list].sort((a, b) => {
    if (sortBy === "oldest") {
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    }
    if (sortBy === "most_liked") {
      return (b.likesCount || 0) - (a.likesCount || 0);
    }
    if (sortBy === "most_commented") {
      return (b.commentsCount || 0) - (a.commentsCount || 0);
    }
    return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
  });
}

export default function BlogFilterBar({
  tabs = [],
  activeTab,
  onTabChange,
  counts = {},
  search,
  onSearchChange,
  searchPlaceholder = "Search articles...",
  sourceFilter,
  onSourceFilterChange,
  sortBy,
  onSortChange,
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-3.5 shadow-xs space-y-3">
      {/* Row 1: Search & Secondary Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex-1 min-w-0">
          <ClearableSearch
            value={search}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
            leftIcon={Search}
            inputClassName="h-10 rounded-xl bg-muted/40 border-border/70 text-sm font-medium focus:bg-background"
          />
        </div>

        {(onSourceFilterChange || onSortChange) && (
          <div className="flex items-center gap-2 shrink-0">
            {onSourceFilterChange && (
              <Select value={sourceFilter} onValueChange={onSourceFilterChange}>
                <SelectTrigger className="h-10 w-full sm:w-[155px] rounded-xl bg-muted/40 border-border/70 text-xs font-semibold">
                  <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="All Sources" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Authors</SelectItem>
                  <SelectItem value="doctor">Doctor Articles</SelectItem>
                  <SelectItem value="admin">Admin Editorial</SelectItem>
                </SelectContent>
              </Select>
            )}

            {onSortChange && (
              <Select value={sortBy} onValueChange={onSortChange}>
                <SelectTrigger className="h-10 w-full sm:w-[145px] rounded-xl bg-muted/40 border-border/70 text-xs font-semibold">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="most_liked">Most Liked</SelectItem>
                  <SelectItem value="most_commented">Most Discussed</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        )}
      </div>

      {/* Row 2: Status / Collection Filter Tabs */}
      {tabs.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide border-t border-border/60 pt-3">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange(tab.key)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 border",
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card text-muted-foreground border-border hover:bg-primary/8 hover:text-primary hover:border-primary/30"
                )}
              >
                {tab.dotClass && (
                  <span
                    className={cn(
                      "w-1.5 h-1.5 rounded-full shrink-0",
                      active ? "bg-white" : tab.dotClass
                    )}
                  />
                )}
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-background text-foreground/75 border border-border/60"
                  )}
                >
                  {counts[tab.key] || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
