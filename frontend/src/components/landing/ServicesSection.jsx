import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { ArrowRight, Activity, Ambulance, Microscope, Pill, BedSingle, Stethoscope, HeartPulse, Brain, Bone, Baby } from "lucide-react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AnimatedSectionHeader, StaggerContainer, cardVariants } from "./AnimatedSection";

const iconMap = {
  emergency: <Activity className="h-6 w-6" />,
  ambulance: <Ambulance className="h-6 w-6" />,
  lab: <Microscope className="h-6 w-6" />,
  pharmacy: <Pill className="h-6 w-6" />,
  room: <BedSingle className="h-6 w-6" />,
  stethoscope: <Stethoscope className="h-6 w-6" />,
  heartpulse: <HeartPulse className="h-6 w-6" />,
  brain: <Brain className="h-6 w-6" />,
  bone: <Bone className="h-6 w-6" />,
  baby: <Baby className="h-6 w-6" />,
};

export const getServiceIcon = (iconName) => {
  if (!iconName) return <Stethoscope className="h-6 w-6" />;
  if (iconName.length <= 2) {
    return <span className="text-2xl leading-none">{iconName}</span>;
  }
  return iconMap[iconName.toLowerCase()] || <Stethoscope className="h-6 w-6" />;
};

const getVisibleCount = (width) => {
  if (width < 768) return 3; // Mobile: 3 stacked cards
  if (width < 1024) return 4; // Tablet: 2x2 grid
  return 6; // Desktop: 3x2 grid
};

export default function ServicesSection() {
  const navigate = useNavigate();
  const [visibleCount, setVisibleCount] = useState(() =>
    typeof window !== "undefined" ? getVisibleCount(window.innerWidth) : 6
  );

  useEffect(() => {
    const handleResize = () => setVisibleCount(getVisibleCount(window.innerWidth));
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const { data: services } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      try {
        const response = await api.get("/content/services");
        return response.data && response.data.length > 0 ? response.data : [];
      } catch (e) {
        console.error("Failed to fetch services:", e);
        return [];
      }
    },
  });

  const items = services || [];
  const visibleItems = items.slice(0, visibleCount);

  return (
    <section id="services" className="py-16 md:py-24 bg-muted/40 border-y border-border">
      <div className="container mx-auto px-4">
        <AnimatedSectionHeader
          badge="Centers of Excellence"
          title="Clinical Departments &amp; Specialties"
          description="Comprehensive medical and surgical care delivered by board-certified specialists using evidence-based protocols."
        />

        <StaggerContainer className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" stagger={0.07}>
          {visibleItems.map((s, i) => (
            <motion.div
              key={s.id || s._id || i}
              variants={cardVariants.fadeUp}
              className="p-6 md:p-7 rounded-2xl bg-card border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all duration-200 flex flex-col group"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:bg-primary group-hover:text-white transition-colors duration-200">
                {getServiceIcon(s.icon)}
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2 group-hover:text-primary transition-colors">
                {s.title}
              </h3>
              <p className="text-muted-foreground mb-5 leading-relaxed text-sm flex-1">
                {s.description}
              </p>
              <Link
                to={`/services/${s.id || s._id || i}`}
                className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm hover:gap-2.5 transition-all"
              >
                Explore Department <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          ))}
        </StaggerContainer>

        {items.length > visibleCount && (
          <div className="mt-10 text-center">
            <Button
              onClick={() => navigate("/services")}
              variant="outline"
              className="rounded-xl px-6 h-10 font-semibold border-primary/35 text-primary hover:bg-primary/8 hover:text-primary hover:border-primary/50 gap-2"
            >
              View All Departments <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
