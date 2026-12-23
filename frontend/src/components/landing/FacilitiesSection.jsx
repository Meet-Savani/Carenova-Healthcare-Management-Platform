import { Wifi, ShieldCheck, Microscope, Ambulance, Clock, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { AnimatedSectionHeader, StaggerContainer, cardVariants } from "./AnimatedSection";

const facilities = [
  {
    icon: <Microscope className="h-6 w-6" />,
    title: "NABL-Grade Diagnostic Lab",
    desc: "Automated pathology, imaging, and radiology with fast digital reporting directly to your portal.",
    accent: "text-primary bg-primary/10",
  },
  {
    icon: <Ambulance className="h-6 w-6" />,
    title: "24/7 Trauma & Mobile ICU",
    desc: "Cardiac life-support ambulances and dedicated emergency triage team ready round the clock.",
    accent: "text-rose-600 bg-rose-500/10",
  },
  {
    icon: <ShieldCheck className="h-6 w-6" />,
    title: "Modular OTs & Critical Care",
    desc: "HEPA-filtered operation theatres and specialized ICUs with continuous central patient monitoring.",
    accent: "text-emerald-600 bg-emerald-500/10",
  },
  {
    icon: <Wifi className="h-6 w-6" />,
    title: "Digital EHR & Telehealth",
    desc: "Instant appointment booking, digital prescriptions, vitals tracking, and doctor consultation chats.",
    accent: "text-sky-600 bg-sky-500/10",
  },
];

export default function FacilitiesSection() {
  return (
    <section className="py-16 md:py-24 bg-muted/40 border-y border-border">
      <div className="container mx-auto px-4">
        <AnimatedSectionHeader
          badge="Clinical Infrastructure"
          title="Equipped for Modern Medical Care"
          description="Purpose-built facilities designed for patient safety, diagnostic precision, and seamless recovery."
        />

        <StaggerContainer className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6" stagger={0.08}>
          {facilities.map((f) => (
            <motion.div
              key={f.title}
              variants={cardVariants.fadeUp}
              className="p-4 sm:p-6 rounded-2xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow"
            >
              <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center mb-3 sm:mb-5 ${f.accent}`}>
                {f.icon}
              </div>
              <h3 className="text-sm sm:text-lg font-bold mb-1.5 sm:mb-2 text-foreground leading-snug">{f.title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </StaggerContainer>

        {/* Hospital OPD & Emergency Hours Strip */}
        <div className="mt-10 rounded-2xl bg-card border border-border p-6 shadow-sm">
          <div className="grid md:grid-cols-4 gap-6 items-center">
            <div className="md:col-span-1 flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-primary">Hospital Hours</p>
                <h4 className="text-base font-bold text-foreground">Visiting &amp; OPD Desk</h4>
              </div>
            </div>

            <div className="flex items-center gap-3 md:border-l md:border-border md:pl-6">
              <Calendar className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Weekdays (Mon – Fri)</p>
                <p className="text-sm font-bold text-foreground">OPD Consultations Active</p>
              </div>
            </div>

            <div className="flex items-center gap-3 md:border-l md:border-border md:pl-6">
              <Calendar className="h-4 w-4 text-secondary shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Weekend (Saturday)</p>
                <p className="text-sm font-bold text-foreground">Saturday OPD Schedule</p>
              </div>
            </div>

            <div className="flex items-center gap-3 md:border-l md:border-border md:pl-6">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Sundays &amp; Night Hours</p>
                <p className="text-sm font-bold text-rose-600 dark:text-rose-400">24/7 Emergency &amp; Trauma Open</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
