import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { User, Search, CalendarPlus, Stethoscope } from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import DoctorReviewsDialog from "@/components/reviews/DoctorReviewsDialog";
import SmoothImage from "@/components/ui/SmoothImage";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { motion } from "framer-motion";
import BackButton from "@/components/ui/BackButton";
import ClearableSearch from "@/components/ui/ClearableSearch";

const formatDoctorName = (name) => {
  if (!name) return "Specialist Doctor";
  return /^dr\.?\s+/i.test(name.trim()) ? name.trim() : `Dr. ${name.trim()}`;
};

export default function AllDoctors() {
  const [search, setSearch] = useState("");
  const [reviewDoctor, setReviewDoctor] = useState(null);
  const { role } = useAuth();
  const navigate = useNavigate();

  const { data: doctors, isLoading } = useQuery({
    queryKey: ["all-doctors-public"],
    queryFn: async () => {
      const response = await api.get("/appointments/doctors");
      return response.data || [];
    },
  });

  const filteredDoctors = doctors?.filter((d) =>
    d.userId?.fullName?.toLowerCase().includes(search.toLowerCase()) ||
    d.specialization?.toLowerCase().includes(search.toLowerCase())
  ) || [];

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedDoctors,
  } = usePagination(filteredDoctors, 10);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="bg-muted/40 border-b border-border py-12 md:py-16">
        <div className="container mx-auto px-4">
          <BackButton label="Back to Home" className="mb-6" />
          <div className="max-w-2xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-3">
              Medical Directory
            </span>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-3">
              Find Your Specialist
            </h1>
            <p className="text-muted-foreground text-base leading-relaxed">
              Browse Carenova Hospital&apos;s multi-specialty medical faculty by name or clinical department and schedule your consultation online.
            </p>
          </div>

          <div className="mt-7 max-w-xl bg-card p-1.5 rounded-xl shadow-sm border border-border focus-within:border-primary/40 transition-colors">
            <ClearableSearch
              value={search}
              onChange={setSearch}
              placeholder="Search doctor name or specialty (e.g. Cardiology)..."
              leftIcon={Search}
              className="w-full"
              inputClassName="h-11 bg-transparent border-none focus:bg-transparent shadow-none text-sm font-medium text-foreground"
            />
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-12 flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-[420px] sm:h-96 lg:h-80 bg-muted rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {paginatedDoctors.map((d, i) => (
              <motion.div
                key={d._id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.25) }}
                className="group bg-card rounded-2xl shadow-xs hover:shadow-md hover:border-primary/30 border border-border/80 overflow-hidden flex flex-col transition-all duration-200"
              >
                <div className="h-80 sm:h-72 lg:h-64 relative bg-muted overflow-hidden">
                  {d.profileImage ? (
                    <SmoothImage
                      src={d.profileImage}
                      alt={d.userId?.fullName}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <User className="w-16 h-16 text-muted-foreground/40" />
                    </div>
                  )}
                  {role !== "doctor" && role !== "admin" && (
                    <div className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex justify-center z-10 max-md:opacity-100 opacity-0 translate-y-2 max-md:translate-y-0 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/patient/book?doctor_id=${d._id}`);
                        }}
                        className="w-full rounded-xl h-9 text-xs font-semibold gap-1.5 shadow-lg bg-primary hover:bg-primary/90 text-white"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" /> Book Appointment
                      </Button>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base sm:text-[17px] font-bold text-foreground leading-snug break-words min-w-0">
                        {formatDoctorName(d.userId?.fullName)}
                      </h3>
                      {Number(d.experience) > 0 && (
                        <span className="inline-flex items-center px-1.5 py-[2px] rounded-full bg-primary/10 text-primary border border-primary/15 text-[10px] leading-tight font-semibold whitespace-nowrap shrink-0 mt-0.5">
                          {d.experience} {Number(d.experience) === 1 ? "Yr Exp" : "Yrs Exp"}
                        </span>
                      )}
                    </div>
                    <p className="text-primary font-semibold text-xs mt-1 inline-flex items-center gap-1 truncate max-w-full">
                      <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{d.specialization}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border text-xs text-muted-foreground gap-2">
                    {d.ratingCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setReviewDoctor(d)}
                        title="Read patient reviews"
                        className="inline-flex cursor-pointer hover:opacity-80 transition-opacity"
                      >
                        <StarRatingDisplay rating={d.averageRating} count={d.ratingCount} size="sm" />
                      </button>
                    ) : (
                      <StarRatingDisplay rating={d.averageRating} count={d.ratingCount} size="sm" />
                    )}
                    {d.consultationFee ? (
                      <span className="font-bold text-primary whitespace-nowrap">Fee: Rs. {d.consultationFee}</span>
                    ) : null}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {!isLoading && filteredDoctors.length > 0 && (
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="specialists"
            className="mt-8 rounded-2xl border border-border bg-card"
          />
        )}

        {!isLoading && filteredDoctors?.length === 0 && (
          <div className="text-center py-24 bg-card rounded-2xl border border-border">
            <Search className="w-12 h-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-base font-bold text-foreground">No Matching Specialists Found</p>
            <p className="text-sm text-muted-foreground mt-1">Try searching with another doctor name or medical specialty.</p>
          </div>
        )}
      </main>
      <Footer />

      <DoctorReviewsDialog
        open={Boolean(reviewDoctor)}
        onOpenChange={(val) => !val && setReviewDoctor(null)}
        doctor={reviewDoctor}
      />
    </div>
  );
}
