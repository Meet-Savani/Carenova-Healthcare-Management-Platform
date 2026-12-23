import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import api from "@/services/api";
import { User, CalendarPlus, ArrowRight, Stethoscope } from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import DoctorReviewsDialog from "@/components/reviews/DoctorReviewsDialog";
import SmoothImage from "@/components/ui/SmoothImage";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { AnimatedSectionHeader } from "./AnimatedSection";
import { cn } from "@/lib/utils";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import React from "react";

const formatDoctorName = (name) => {
  if (!name) return "Specialist Doctor";
  return /^dr\.?\s+/i.test(name.trim()) ? name.trim() : `Dr. ${name.trim()}`;
};

export default function DoctorsSection() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const { data: doctors } = useQuery({
    queryKey: ["doctors-public"],
    queryFn: async () => {
      try {
        const response = await api.get("/appointments/doctors");
        return response.data && response.data.length > 0 ? response.data : [];
      } catch (e) {
        console.error("Failed to fetch doctors:", e);
        return [];
      }
    },
  });

  const items = (doctors || []).slice(0, 12);
  const [carouselApi, setCarouselApi] = React.useState(null);
  const [reviewDoctor, setReviewDoctor] = React.useState(null);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [snapCount, setSnapCount] = React.useState(0);
  const [isCardHovered, setIsCardHovered] = React.useState(false);
  const isPausedRef = React.useRef(false);
  const autoTimerRef = React.useRef(null);

  React.useEffect(() => {
    isPausedRef.current = isCardHovered || Boolean(reviewDoctor);
  }, [isCardHovered, reviewDoctor]);

  React.useEffect(() => {
    if (!carouselApi) return;
    carouselApi.reInit();
  }, [carouselApi, items.length]);

  React.useEffect(() => {
    if (!carouselApi) return;

    const shouldPause = isCardHovered || Boolean(reviewDoctor);

    const syncSelected = () => {
      setSelectedIndex(carouselApi.selectedScrollSnap());
      setSnapCount(carouselApi.scrollSnapList().length);
    };

    const resetTimer = () => {
      if (autoTimerRef.current) {
        clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      if (!shouldPause && items.length > 1) {
        autoTimerRef.current = setInterval(() => {
          if (!isPausedRef.current) {
            carouselApi.scrollNext();
          }
        }, 4500);
      }
    };

    syncSelected();
    resetTimer();

    const handleSelect = () => {
      syncSelected();
      resetTimer();
    };

    carouselApi.on("select", handleSelect);
    carouselApi.on("reInit", handleSelect);

    return () => {
      if (autoTimerRef.current) {
        clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      carouselApi.off("select", handleSelect);
      carouselApi.off("reInit", handleSelect);
    };
  }, [carouselApi, isCardHovered, reviewDoctor, items.length]);

  return (
    <section id="doctors" className="py-16 md:py-24 bg-background">
      <div className="container mx-auto px-4">
        <AnimatedSectionHeader
          badge="Medical Team"
          title="Meet Our Specialists"
          description="Our senior consultants combine clinical expertise with compassionate, patient-centered care."
        />

        <div className="relative md:px-12">
          <Carousel
            setApi={setCarouselApi}
            opts={{
              align: "start",
              loop: items.length > 1,
              slidesToScroll: 1,
              duration: 40,
            }}
            className="w-full"
          >
            <CarouselContent className="will-change-transform">
              {items.map((d, i) => (
                <CarouselItem key={d._id || i} className="sm:basis-1/2 lg:basis-1/4 py-2">
                  <div
                    onMouseEnter={() => setIsCardHovered(true)}
                    onMouseLeave={() => setIsCardHovered(false)}
                    className="group bg-card rounded-2xl shadow-xs hover:shadow-md hover:border-primary/30 overflow-hidden border border-border/80 flex flex-col h-full mx-1.5 transition-all duration-200"
                  >
                    <div className="relative h-80 sm:h-72 lg:h-64 bg-muted overflow-hidden">
                      {d.profileImage ? (
                        <SmoothImage
                          src={d.profileImage}
                          alt={d.userId?.fullName || "Specialist Doctor"}
                          loading="eager"
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                        />
                      ) : (
                        <div className="w-full h-full bg-muted flex items-center justify-center">
                          <User className="h-16 w-16 text-muted-foreground/40" />
                        </div>
                      )}
                      {d.specialization && (
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-card/95 backdrop-blur-sm text-[11px] font-semibold text-primary border border-border shadow-xs z-10">
                          <Stethoscope className="h-3 w-3 shrink-0" />
                          {d.specialization}
                        </span>
                      )}
                      {(!role || (role !== "doctor" && role !== "admin")) && (
                        <div className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex justify-center z-10 max-md:opacity-100 opacity-0 translate-y-2 max-md:translate-y-0 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/patient/book?doctor_id=${d._id}`);
                            }}
                            className="w-full rounded-xl h-9 text-xs font-semibold gap-1.5 shadow-lg bg-primary hover:bg-primary/90 text-white"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            Book Appointment
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base sm:text-[17px] font-bold text-foreground group-hover:text-primary transition-colors leading-snug break-words min-w-0">
                            {formatDoctorName(d.userId?.fullName)}
                          </h3>
                          {Number(d.experience) > 0 && (
                            <span className="inline-flex items-center px-1.5 py-[2px] rounded-full bg-primary/10 text-primary border border-primary/15 text-[10px] leading-tight font-semibold whitespace-nowrap shrink-0 mt-0.5">
                              {d.experience} {Number(d.experience) === 1 ? "Yr Exp" : "Yrs Exp"}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-muted-foreground mt-1 truncate">
                          {d.qualification || d.specialization || "Senior Consultant"}
                        </p>
                      </div>

                      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2 text-xs text-muted-foreground">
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
                          <span className="font-bold text-primary whitespace-nowrap">
                            Rs. {d.consultationFee}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>

            {items.length > 1 && (
              <>
                <CarouselPrevious
                  className="absolute left-3 md:-left-11 top-40 sm:top-36 lg:top-32 -translate-y-1/2 z-20 flex h-9 w-9 md:h-10 md:w-10 rounded-full bg-card/95 backdrop-blur-md text-foreground border border-border/90 hover:bg-primary/10 hover:text-primary hover:border-primary/40 shadow-md transition-all duration-200 active:scale-95"
                  variant="outline"
                />
                <CarouselNext
                  className="absolute right-3 md:-right-11 top-40 sm:top-36 lg:top-32 -translate-y-1/2 z-20 flex h-9 w-9 md:h-10 md:w-10 rounded-full bg-card/95 backdrop-blur-md text-foreground border border-border/90 hover:bg-primary/10 hover:text-primary hover:border-primary/40 shadow-md transition-all duration-200 active:scale-95"
                  variant="outline"
                />
              </>
            )}
          </Carousel>

          {snapCount > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-5">
              {Array.from({ length: snapCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`View specialist slide ${idx + 1}`}
                  onClick={() => carouselApi?.scrollTo(idx)}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    selectedIndex === idx
                      ? "w-6 bg-primary"
                      : "w-2 bg-muted-foreground/30 hover:bg-primary/50"
                  )}
                />
              ))}
            </div>
          )}
        </div>

        <div className="mt-10 text-center">
          <Button
            onClick={() => navigate("/doctors")}
            variant="outline"
            className="rounded-xl px-6 h-10 font-semibold border-primary/35 text-primary hover:bg-primary/8 hover:text-primary hover:border-primary/50 gap-2"
          >
            View All Specialists <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <DoctorReviewsDialog
        open={Boolean(reviewDoctor)}
        onOpenChange={(val) => !val && setReviewDoctor(null)}
        doctor={reviewDoctor}
      />
    </section>
  );
}
