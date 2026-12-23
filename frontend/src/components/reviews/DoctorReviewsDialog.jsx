import { useState, useEffect } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import api from "@/services/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import DataPagination from "@/components/ui/DataPagination";
import { formatDate } from "@/utils/dateUtils";
import { Star, MessageSquare, User, Search, X } from "lucide-react";

export default function DoctorReviewsDialog({ open, onOpenChange, doctor }) {
  const doctorId = doctor?._id;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [ratingFilter, setRatingFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (open) {
      setPage(1);
      setRatingFilter("all");
      setSortBy("newest");
      setSearchInput("");
      setDebouncedSearch("");
    }
  }, [open, doctorId]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["doctor-reviews", doctorId, page, pageSize, ratingFilter, sortBy, debouncedSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        paginated: "true",
        page: String(page),
        limit: String(pageSize),
        rating: ratingFilter,
        sort: sortBy,
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const response = await api.get(`/appointments/doctor/${doctorId}/reviews?${params.toString()}`);
      return response.data;
    },
    enabled: Boolean(open && doctorId),
    placeholderData: keepPreviousData,
  });

  if (!doctor) return null;

  const reviews = data?.items || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const summary = data?.summary || {
    averageRating: doctor.averageRating || 0,
    totalCount: doctor.ratingCount || 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  };

  const docName = (doctor.userId?.fullName || "Specialist").replace(/^Dr\.?\s+/i, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[88vh] flex flex-col rounded-2xl p-5 sm:p-6">
        <DialogHeader className="space-y-2.5">
          <DialogTitle className="text-lg font-bold inline-flex items-center gap-2">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400 shrink-0" />
            Patient Reviews — Dr. {docName}
          </DialogTitle>
          <div className="flex items-center justify-between pt-1 border-b border-border/60 pb-2.5 text-xs">
            <span className="text-muted-foreground font-medium">
              {doctor.specialization || "Medical Specialist"}
            </span>
            <StarRatingDisplay
              rating={summary.averageRating || doctor.averageRating}
              count={summary.totalCount ?? doctor.ratingCount}
              size="sm"
            />
          </div>

          {summary.totalCount > 0 && (
            <div className="space-y-2.5 pt-1 text-left">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRatingFilter("all");
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    ratingFilter === "all"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:bg-primary/8 hover:text-primary hover:border-primary/30"
                  }`}
                >
                  All ({summary.totalCount.toLocaleString("en-IN")})
                </button>
                {[5, 4, 3, 2, 1].map((star) => {
                  const bucketCount = summary.breakdown?.[star] || 0;
                  const active = ratingFilter === String(star);
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => {
                        setRatingFilter(active ? "all" : String(star));
                        setPage(1);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-card text-muted-foreground border-border hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/35"
                      }`}
                    >
                      <Star className={`w-3 h-3 ${active ? "fill-white text-white" : "fill-amber-400 text-amber-400"}`} />
                      {star} ({bucketCount.toLocaleString("en-IN")})
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search patient or feedback..."
                    className="h-8 pl-8 pr-8 rounded-lg text-xs bg-muted/40 border-border"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-border bg-muted/40 px-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                >
                  <option value="newest">Newest First</option>
                  <option value="highest">Highest Rating</option>
                  <option value="lowest">Lowest Rating</option>
                </select>
              </div>
            </div>
          )}
        </DialogHeader>

        <div className="overflow-y-auto pr-1 space-y-3 py-2 flex-1 min-h-[180px]">
          {isLoading ? (
            <p className="text-center text-xs text-muted-foreground py-8">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="text-center py-8 bg-muted/30 rounded-xl border border-border">
              <MessageSquare className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-semibold text-foreground">
                {summary.totalCount > 0 ? "No Matching Reviews" : "No Reviews Yet"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {summary.totalCount > 0
                  ? "Try clearing your search or rating filter."
                  : "Reviews appear after patients rate completed consultations."}
              </p>
            </div>
          ) : (
            <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-60" : "opacity-100"}`}>
              {reviews.map((r) => (
                <div
                  key={r._id}
                  className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                        {r.patientId?.fullName?.charAt(0) || <User className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {r.patientId?.fullName || "Verified Patient"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatDate(r.updatedAt || r.createdAt)}
                        </p>
                      </div>
                    </div>
                    <StarRatingDisplay rating={r.rating} count={1} variant="badge" />
                  </div>

                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {r.review?.trim() ? r.review : "No written feedback provided."}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <DataPagination
          page={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          itemLabel="reviews"
          className="rounded-b-xl -mx-1"
        />
      </DialogContent>
    </Dialog>
  );
}
