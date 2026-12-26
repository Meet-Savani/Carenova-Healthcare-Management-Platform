import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import {
  CalendarPlus,
  ShieldCheck,
  Star,
  Users,
  LayoutDashboard,
  CalendarCheck,
  PhoneCall,
  Stethoscope,
  Building2,
  Ambulance,
  ArrowRight,
  Clock,
} from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import SmoothImage from "@/components/ui/SmoothImage";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { useLiveHospitalSchedule } from "@/hooks/useLiveHospitalSchedule";

export default function HeroSection({ id }) {
  const navigate = useNavigate();
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const { user, role } = useAuth();
  const { opdStatus, styleMeta } = useLiveHospitalSchedule();

  const { data: dbStats } = useQuery({
    queryKey: ["public-stats"],
    queryFn: async () => {
      try {
        const response = await api.get("/content/stats");
        return response.data;
      } catch (e) {
        return null;
      }
    },
  });

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      const y = el.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  return (
    <section id={id} className="relative overflow-hidden bg-[#071B34]">
      {/* Background Photography with Authoritative Clinical Navy Scrim */}
      <div className="absolute inset-0">
        <SmoothImage
          src="https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=2000&q=80"
          alt="Carenova Multi-Specialty Hospital"
          className="w-full h-full object-cover object-[center_70%]"
          placeholderClassName="bg-[#0B2545]"
          loading="eager"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071B34]/95 via-[#0B2545]/82 to-[#0B2545]/45" />
      </div>

      <div className="container mx-auto px-4 relative z-10 pt-8 pb-16 md:pt-12 md:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          {/* Primary Clinical Hero Copy */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="flex flex-wrap items-center gap-2 mb-6">
                <div className="inline-flex items-center gap-2 py-1.5 px-3.5 rounded-full bg-white/10 text-sky-200 text-xs font-semibold backdrop-blur-sm border border-white/15">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>
                    {role === "doctor"
                      ? `Clinical Portal • Welcome Dr. ${user?.fullName?.split(" ").slice(1).join(" ") || user?.fullName || "Specialist"}`
                      : dbStats && dbStats.patients > 0
                      ? `Multi-Specialty Clinical Care • ${dbStats.patients.toLocaleString()} Registered Patient${dbStats.patients === 1 ? "" : "s"}`
                      : "Multi-Specialty Clinical Care • Digital Patient Portal"}
                  </span>
                </div>
                <div className="md:hidden inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full bg-white/10 text-white text-xs font-semibold backdrop-blur-sm border border-white/15">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styleMeta.dotClass}`} />
                  <span>{opdStatus.label}</span>
                  <span className="text-slate-300">• {opdStatus.hoursText}</span>
                </div>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-bold text-white leading-[1.12] mb-5 tracking-tight">
                {role === "doctor" ? (
                  <>
                    Modern Clinical Practice,{" "}
                    <span className="text-sky-300">Streamlined Care</span>
                  </>
                ) : (
                  <>
                    Trusted Healthcare.{" "}
                    <span className="text-sky-300">Compassionate Specialists.</span>
                  </>
                )}
              </h1>

              <p className="text-base sm:text-lg text-slate-200/90 mb-8 max-w-2xl leading-relaxed">
                {role === "doctor"
                  ? "Access your clinical workspace, review scheduled OPD appointments, update patient vitals, and issue digital prescriptions seamlessly."
                  : "Carenova Hospital delivers world-class multi-specialty medicine across Cardiology, Neurology, Orthopedics, Pediatrics, ENT, and Critical Care — backed by 24/7 emergency support."}
              </p>

              {/* CTA Row */}
              <div className="flex flex-col sm:flex-row flex-wrap gap-3.5 mb-10">
                {role === "doctor" ? (
                  <>
                    <Button
                      size="lg"
                      className="bg-white text-[#0B2545] hover:bg-slate-100 px-7 h-12 rounded-xl text-sm font-bold shadow-lg"
                      onClick={() => navigate("/doctor")}
                    >
                      <LayoutDashboard className="mr-2 h-4 w-4" /> Provider Dashboard
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      className="bg-white/10 text-white hover:bg-white/20 border-white/25 px-7 h-12 rounded-xl text-sm font-semibold backdrop-blur-sm"
                      onClick={() => navigate("/doctor/appointments")}
                    >
                      <CalendarCheck className="mr-2 h-4 w-4" /> Manage Appointments
                    </Button>
                  </>
                ) : role === "admin" ? (
                  <Button
                    size="lg"
                    className="bg-white text-[#0B2545] hover:bg-slate-100 px-7 h-12 rounded-xl text-sm font-bold shadow-lg"
                    onClick={() => navigate("/admin")}
                  >
                    <LayoutDashboard className="mr-2 h-4 w-4" /> Administration Panel
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    className="bg-white text-[#0B2545] hover:bg-slate-100 px-7 h-12 rounded-xl text-sm font-bold shadow-lg"
                    onClick={() => navigate("/patient/book")}
                  >
                    <CalendarPlus className="mr-2 h-4 w-4 text-primary" /> Book an Appointment
                  </Button>
                )}

                {role !== "doctor" && (
                  <Button
                    size="lg"
                    className="bg-red-600 hover:bg-red-700 text-white px-7 h-12 rounded-xl text-sm font-bold shadow-lg border border-red-500/40"
                    onClick={() => setEmergencyOpen(true)}
                  >
                    <PhoneCall className="mr-2 h-4 w-4" /> 24/7 Emergency &amp; Ambulance
                  </Button>
                )}
              </div>

              {/* Trust Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-7 border-t border-white/15">
                {[
                  {
                    icon: <Building2 className="h-4 w-4 text-emerald-400" />,
                    value: dbStats ? String(dbStats.services ?? 0) : "—",
                    label: dbStats?.services === 1 ? "Medical Department" : "Medical Departments",
                  },
                  {
                    icon: <Star className="h-4 w-4 text-amber-400" />,
                    value: dbStats?.ratingCount > 0 ? `${Number(dbStats.averageRating || 0).toFixed(1)} / 5` : "No ratings yet",
                    label: dbStats?.ratingCount > 0 ? `${dbStats.ratingCount} Patient Review${dbStats.ratingCount === 1 ? "" : "s"}` : "Patient Rating",
                  },
                  {
                    icon: <Users className="h-4 w-4 text-sky-300" />,
                    value: dbStats ? String(dbStats.doctors ?? 0) : "—",
                    label: dbStats?.doctors === 1 ? "Senior Doctor" : "Senior Doctors",
                  },
                  { icon: <Clock className="h-4 w-4 text-rose-300" />, value: "24/7 Open", label: "Emergency & ICU" },
                ].map((stat, i) => (
                  <div key={i} className="text-white">
                    <div className="flex items-center gap-2 mb-0.5">
                      {stat.icon}
                      <span className="font-bold text-base sm:text-lg">{stat.value}</span>
                    </div>
                    <p className="text-xs text-slate-300">{stat.label}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          {/* Right Quick Hospital Action Card (for Patients & Visitors) */}
          {role !== "doctor" && role !== "admin" && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.15 }}
              className="lg:col-span-5 hidden md:block"
            >
              <div className="bg-card/95 backdrop-blur-md rounded-2xl border border-border/80 shadow-2xl p-6 text-foreground">
                <div className="flex items-center justify-between border-b border-border pb-3.5 mb-3.5 gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">Patient Quick Access</p>
                    <h2 className="text-lg font-bold text-foreground mt-0.5">How can we help you today?</h2>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 ${styleMeta.pillClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${styleMeta.dotClass}`} />
                    {opdStatus.label}
                  </span>
                </div>

                <div className="mb-3.5 px-3 py-2 rounded-xl bg-muted/50 border border-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                    Today: {opdStatus.hoursText}
                  </span>
                  {opdStatus.breakText && (
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      {opdStatus.breakText}
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      icon: <CalendarPlus className="h-5 w-5 text-primary" />,
                      title: "Book Outpatient Consultation",
                      desc: "Choose your department, specialist, and preferred slot",
                      action: () => navigate("/patient/book"),
                    },
                    {
                      icon: <Stethoscope className="h-5 w-5 text-secondary" />,
                      title: "Find a Specialist Doctor",
                      desc: "Browse profiles, experience, and consultation fees",
                      action: () => navigate("/doctors"),
                    },
                    {
                      icon: <Building2 className="h-5 w-5 text-sky-600" />,
                      title: "Explore Clinical Departments",
                      desc: "Cardiology, Neurology, Orthopedics, Pediatrics & more",
                      action: () => scrollToSection("services"),
                    },
                    {
                      icon: <Ambulance className="h-5 w-5 text-red-600" />,
                      title: "24/7 Trauma & Emergency Desk",
                      desc: "Immediate ambulance dispatch & emergency helpline",
                      action: () => setEmergencyOpen(true),
                    },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.action}
                      className="w-full flex items-center gap-3.5 p-3.5 rounded-xl border border-border bg-muted/40 hover:bg-accent hover:border-primary/30 transition-all text-left group"
                    >
                      <div className="w-10 h-10 rounded-lg bg-background border border-border flex items-center justify-center shrink-0 shadow-xs">
                        {item.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{item.desc}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Clean Emergency Contacts Modal */}
      <Dialog open={emergencyOpen} onOpenChange={setEmergencyOpen}>
        <DialogContent className="sm:max-w-md border border-border p-0 overflow-hidden rounded-2xl">
          <div className="bg-red-700 px-6 py-5 text-white">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3 text-white text-xl font-bold">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <PhoneCall className="h-5 w-5" />
                </div>
                <span>24/7 Emergency &amp; Trauma Desk</span>
              </DialogTitle>
              <p className="text-red-100 text-xs mt-1">
                Immediate medical response &amp; cardiac ambulance dispatch
              </p>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-4 bg-card">
            <div className="bg-red-50 dark:bg-red-950/30 p-4 rounded-xl border border-red-200 dark:border-red-800/60">
              <h3 className="font-bold text-red-700 dark:text-red-400 text-sm mb-2">
                Carenova Emergency &amp; Ambulance (24/7)
              </h3>
              <div className="space-y-2">
                <a
                  href="tel:108"
                  className="flex items-center gap-2.5 text-2xl font-extrabold tracking-wide text-red-600 hover:text-red-700 transition-colors"
                >
                  <Ambulance className="h-6 w-6" /> Dial 108
                </a>
                <a
                  href="tel:+919876543210"
                  className="flex items-center gap-2.5 text-base font-bold text-red-700 dark:text-red-400 hover:underline"
                >
                  <PhoneCall className="h-4 w-4" /> +91 98765 43210 (Direct Trauma Line)
                </a>
              </div>
            </div>

            <div className="bg-muted/50 p-4 rounded-xl border border-border">
              <h4 className="font-bold text-foreground text-sm mb-1">Hospital Reception &amp; General Desk</h4>
              <a href="tel:+919876543210" className="text-base font-bold text-primary hover:underline">
                +91 98765 43210
              </a>
              <p className="text-xs text-muted-foreground mt-1">
                Ring Road, Near Majura Gate, Surat - 395002
              </p>
            </div>

            <p className="text-xs text-muted-foreground text-center leading-relaxed">
              For life-threatening emergencies, proceed directly to the Emergency Casualty Entrance or call 108 immediately.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
