import { PhoneCall, Mail, MapPin, ShieldCheck, Clock, Award } from "lucide-react";
import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";

export default function Footer() {
  return (
    <footer className="bg-[#0B2545] text-slate-200 border-t border-slate-800 mt-auto">
      <div className="container mx-auto px-4 py-10 sm:py-14">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-7 sm:gap-8 lg:gap-10">
          {/* Hospital Brand & Accreditation */}
          <div className="col-span-2 lg:col-span-1 flex flex-col items-center text-center lg:items-start lg:text-left space-y-3.5 pb-6 border-b border-white/10 lg:border-none lg:pb-0">
            <Link to="/" className="inline-flex justify-center lg:justify-start">
              <BrandLogo onDark className="h-9 sm:h-10 w-auto" />
            </Link>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md">
              A multi-specialty private hospital delivering evidence-based clinical care, 24/7 emergency trauma support, and digital patient services in Surat.
            </p>
            <div className="flex flex-wrap justify-center lg:justify-start gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 text-[11px] font-semibold text-emerald-300 border border-white/10">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified Care
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 text-[11px] font-semibold text-sky-300 border border-white/10">
                <Award className="h-3.5 w-3.5" /> Multi-Specialty
              </span>
            </div>
          </div>

          {/* Patient Care & Quick Links */}
          <div className="col-span-1 min-w-0">
            <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white mb-3 sm:mb-4">
              Patient Care
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm text-slate-300">
              <li>
                <Link to="/#about" className="hover:text-white transition-colors block">About Carenova</Link>
              </li>
              <li>
                <Link to="/#services" className="hover:text-white transition-colors block">Centers of Excellence</Link>
              </li>
              <li>
                <Link to="/doctors" className="hover:text-white transition-colors block">Find a Specialist</Link>
              </li>
              <li>
                <Link to="/patient/book" className="hover:text-white transition-colors block">Book Appointment</Link>
              </li>
              <li>
                <Link to="/blogs" className="hover:text-white transition-colors block">Health Library</Link>
              </li>
            </ul>
          </div>

          {/* Clinical Departments & Services */}
          <div className="col-span-1 min-w-0">
            <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white mb-3 sm:mb-4">
              Hospital Facilities
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm text-slate-300">
              <li>
                <Link to="/#services" className="hover:text-white transition-colors block">24/7 Emergency</Link>
              </li>
              <li>
                <Link to="/#services" className="hover:text-white transition-colors block">ICU &amp; Critical Care</Link>
              </li>
              <li>
                <Link to="/#services" className="hover:text-white transition-colors block">Diagnostic Lab</Link>
              </li>
              <li>
                <Link to="/#services" className="hover:text-white transition-colors block">Ambulance &amp; Pharmacy</Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors block">Patient &amp; Doctor Portal</Link>
              </li>
            </ul>
          </div>

          {/* Campus & Emergency Contact */}
          <div className="col-span-2 lg:col-span-1 bg-white/[0.04] lg:bg-transparent p-4 lg:p-0 rounded-2xl lg:rounded-none border border-white/10 lg:border-none">
            <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white mb-3 sm:mb-4">
              Hospital Campus
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 text-xs sm:text-sm text-slate-300">
              <a href="tel:+919876543210" className="flex items-start gap-2.5 hover:text-white transition-colors">
                <PhoneCall className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="block font-semibold text-white">+91 98765 43210</span>
                  <span className="text-[11px] text-slate-400">24/7 Emergency &amp; Ambulance (108)</span>
                </div>
              </a>
              <a href="mailto:support@carenova.com" className="flex items-start gap-2.5 hover:text-white transition-colors min-w-0">
                <Mail className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                <span className="break-all">support@carenova.com</span>
              </a>
              <a
                href="https://maps.google.com/?q=Ring+Road,+Near+Majura+Gate,+Surat,+Gujarat+395002"
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-2.5 hover:text-white transition-colors"
              >
                <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Ring Road, Near Majura Gate, Surat, Gujarat - 395002</span>
              </a>
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <Clock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>OPD: Mon–Fri 9AM–8PM • Sat 9AM–1PM • 24/7 Emergency</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 mt-8 sm:mt-10 pt-5 sm:pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-[11px] sm:text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Carenova Multi-Specialty Hospital. All rights reserved.</p>
          <p>24/7 Emergency &amp; Trauma Services • Patient-First Clinical Care</p>
        </div>
      </div>
    </footer>
  );
}
