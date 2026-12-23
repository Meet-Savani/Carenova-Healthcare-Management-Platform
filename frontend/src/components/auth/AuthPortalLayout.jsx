import { Link } from "react-router-dom";
import { ShieldCheck, CalendarCheck, FileText, PhoneCall, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import BrandLogo from "../layout/BrandLogo";

export default function AuthPortalLayout({ title, subtitle, footerLink, footerLabel, children }) {
  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4 md:p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-5xl bg-card border border-border rounded-2xl shadow-xl overflow-hidden grid lg:grid-cols-12"
      >
        {/* Left Clinical Trust & Hospital Portal Panel */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#0B2545] text-white p-8 xl:p-10 flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <Link to="/" className="inline-block mb-8">
              <BrandLogo onDark className="h-10 w-auto" />
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-semibold border border-white/10 mb-5">
              <ShieldCheck className="h-3.5 w-3.5" />
              NABH-Standard Digital Health Portal
            </span>

            <h1 className="text-2xl xl:text-3xl font-bold leading-snug mb-3">
              Connected Care for Patients &amp; Clinicians
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-8">
              Access your appointments, lab &amp; consultation records, digital prescriptions, and direct physician messaging securely.
            </p>

            <div className="space-y-4">
              {[
                {
                  icon: <CalendarCheck className="h-4 w-4 text-sky-300" />,
                  title: "Verified OPD Slot Booking",
                  desc: "Real-time hospital timing & specialist availability.",
                },
                {
                  icon: <FileText className="h-4 w-4 text-emerald-300" />,
                  title: "Digital Prescriptions & Vitals",
                  desc: "Instant downloadable consultation summaries & bills.",
                },
                {
                  icon: <PhoneCall className="h-4 w-4 text-rose-300" />,
                  title: "24/7 Emergency Helpline",
                  desc: "Immediate trauma assistance at 108 / +91 98765 43210.",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    {item.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="text-xs text-slate-300">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 pt-6 border-t border-white/15 flex items-center justify-between text-xs text-slate-300">
            <span>Ring Road, Majura Gate, Surat</span>
            <span className="font-semibold text-white">ISO 9001:2015</span>
          </div>
        </div>

        {/* Right Form Surface */}
        <div className="lg:col-span-7 p-6 sm:p-8 md:p-10 flex flex-col justify-center">
          <div className="lg:hidden text-center mb-6">
            <Link to="/" className="inline-block mb-2">
              <BrandLogo className="h-10 w-auto mx-auto" />
            </Link>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Patient &amp; Clinician Portal
            </p>
          </div>

          <div className="max-w-md w-full mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-foreground tracking-tight">{title}</h2>
              {subtitle && (
                <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
              )}
            </div>

            {children}

            <div className="mt-6 pt-4 border-t border-border flex items-center justify-between text-xs">
              <Link
                to={footerLink || "/"}
                className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground hover:text-primary transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {footerLabel || "Back to Hospital Home"}
              </Link>
              <span className="text-muted-foreground">24/7 Helpline: 108</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
