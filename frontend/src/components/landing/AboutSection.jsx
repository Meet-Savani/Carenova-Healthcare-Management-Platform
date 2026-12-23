import { Building2, Clock, Award, Users, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import SmoothImage from "@/components/ui/SmoothImage";
import { StaggerContainer, cardVariants } from "./AnimatedSection";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";

export default function AboutSection() {
  const { data: dbStats } = useQuery({
    queryKey: ["public-stats"],
    queryFn: async () => {
      try {
        const response = await api.get("/content/stats");
        return response.data;
      } catch (e) {
        console.error("Failed to fetch stats:", e);
        return null;
      }
    },
  });

  const displayStats = [
    {
      icon: <Users className="h-6 w-6 text-primary" />,
      value: dbStats ? (dbStats.patients ?? 0).toLocaleString() : "—",
      label: "Registered Patients",
      accent: "border-t-primary",
    },
    {
      icon: <Award className="h-6 w-6 text-emerald-600" />,
      value: dbStats ? String(dbStats.doctors ?? 0) : "—",
      label: "Senior Specialists",
      accent: "border-t-emerald-500",
    },
    {
      icon: <Building2 className="h-6 w-6 text-rose-600" />,
      value: dbStats ? String(dbStats.services ?? 0) : "—",
      label: "Clinical Departments",
      accent: "border-t-rose-500",
    },
    {
      icon: <Clock className="h-6 w-6 text-amber-600" />,
      value: dbStats ? (dbStats.completedAppointments ?? 0).toLocaleString() : "—",
      label: "Completed Visits",
      accent: "border-t-amber-500",
    },
  ];

  return (
    <section id="about" className="py-16 md:py-24 bg-background overflow-hidden">
      <div className="container mx-auto px-4">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center mb-16">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-4">
              About Carenova Hospital
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-5 leading-tight tracking-tight">
              A Legacy of Healthcare{" "}
              <span className="text-primary">Excellence &amp; Patient Trust</span>
            </h2>
            <p className="text-muted-foreground text-base md:text-lg mb-7 leading-relaxed">
              At Carenova Hospital, healthcare goes beyond treating illness—it centers on ethical medicine, accurate diagnosis, and compassionate care. Established as one of Surat&apos;s trusted multi-specialty medical centers, we bring together senior consultants, modular surgical suites, and 24/7 critical care under one roof.
            </p>

            <ul className="grid sm:grid-cols-2 gap-3.5">
              {[
                "Evidence-based clinical safety protocols",
                "Verified multi-specialty consultants",
                "24/7 emergency, trauma & critical care",
                "Digital prescriptions & transparent billing",
              ].map((item, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm font-medium text-foreground/85 bg-muted/40 p-3 rounded-xl border border-border/70"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative"
          >
            <div className="aspect-[4/3] rounded-2xl bg-muted overflow-hidden shadow-xl border border-border">
              <SmoothImage
                src="https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=1000"
                alt="Carenova Hospital Clinical Wing"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="mt-4 md:mt-0 md:absolute md:-bottom-6 md:left-6 bg-card px-5 py-4 rounded-xl shadow-lg border border-border flex items-center gap-3.5">
              <div className="w-11 h-11 bg-primary/10 text-primary rounded-lg flex items-center justify-center shrink-0">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-base font-bold text-foreground">Regional Center of Excellence</p>
                <p className="text-xs text-muted-foreground font-medium">Multi-Specialty Care • Surat, Gujarat</p>
              </div>
            </div>
          </motion.div>
        </div>

        <StaggerContainer className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 pt-4" stagger={0.08}>
          {displayStats.map((s) => (
            <motion.div
              key={s.label}
              variants={cardVariants.fadeUp}
              className={`p-6 rounded-xl bg-card border border-border border-t-4 ${s.accent} shadow-sm hover:shadow-md transition-shadow`}
            >
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-muted/60 mb-4">
                {s.icon}
              </div>
              <div className="text-2xl md:text-3xl font-bold text-foreground mb-1">{s.value}</div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{s.label}</div>
            </motion.div>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}
