import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Menu, X, PhoneCall, MapPin, ShieldCheck, CalendarPlus, Clock } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import BrandLogo from "./BrandLogo";
import { motion, AnimatePresence } from "framer-motion";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();

  const dashboardPath = role === "admin" ? "/admin" : role === "doctor" ? "/doctor" : "/patient";
  const { pathname } = useLocation();

  const handleNavClick = (e, targetId) => {
    e.preventDefault();
    setOpen(false);

    const scrollToSection = () => {
      if (targetId === "hero") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const element = document.getElementById(targetId);
        if (element) {
          const yOffset = -80;
          const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
          window.scrollTo({ top: y, behavior: "smooth" });
        }
      }
    };

    if (pathname !== "/") {
      navigate(targetId === "hero" ? "/" : `/#${targetId}`);
    } else {
      scrollToSection();
    }
  };

  const navLinks = [
    { label: "Home", id: "hero", href: "/" },
    { label: "About", id: "about", href: "/#about" },
    { label: "Departments", id: "services", href: "/#services" },
    { label: "Specialists", id: "doctors", href: "/#doctors" },
    { label: "Health Library", id: "blog", href: "/#blog" },
  ];

  return (
    <>
      {/* Top Clinical Utility Bar */}
      <div className="hidden md:block bg-[#0B2545] text-slate-200 border-b border-white/10 text-xs">
        <div className="container mx-auto px-4 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold whitespace-nowrap">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              NABH &amp; ISO 9001:2015 Accredited
            </span>
            <span className="text-white/25">|</span>
            <a
              href="tel:+919876543210"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <PhoneCall className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span>24/7 Emergency: <strong className="text-white font-semibold">108</strong> / +91 98765 43210</span>
            </a>
            <span className="hidden lg:inline text-white/25">|</span>
            <span className="hidden lg:inline-flex items-center gap-1.5 text-slate-300 truncate">
              <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              Ring Road, Majura Gate, Surat
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 text-slate-300">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              OPD: Mon–Fri 9AM–8PM • Sat 9AM–1PM
            </span>
            <Link to="/doctors" className="hover:text-white font-medium transition-colors whitespace-nowrap">
              Find a Doctor
            </Link>
            <Link to="/blogs" className="hover:text-white font-medium transition-colors whitespace-nowrap">
              Patient Guide
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border shadow-sm">
        <div className="container mx-auto px-4 flex items-center justify-between h-16 md:h-[72px] gap-4">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, "hero")}
            title="Carenova Hospital Home"
            className="flex items-center gap-2 group shrink-0"
          >
            <BrandLogo className="h-9 md:h-10 w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
          </a>

          <nav className="hidden md:flex items-center gap-6 lg:gap-8">
            {navLinks.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.id)}
                className="text-sm font-semibold text-foreground/80 hover:text-primary transition-colors relative py-1 whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
            {role !== "doctor" && (
              <a
                href="/#contact"
                onClick={(e) => handleNavClick(e, "contact")}
                className="text-sm font-semibold text-foreground/80 hover:text-primary transition-colors relative py-1 whitespace-nowrap"
              >
                Contact
              </a>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            <div className="h-6 w-[1px] bg-border mx-1" />
            {user ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  className="rounded-lg font-semibold px-4 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                  onClick={() => navigate(dashboardPath)}
                >
                  Dashboard
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg font-semibold"
                  onClick={signOut}
                >
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-lg font-semibold text-foreground/80 hover:text-primary"
                  onClick={() => navigate("/login")}
                >
                  Login
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg font-semibold border-primary/35 text-primary hover:bg-primary/8 hover:text-primary hover:border-primary/50"
                  onClick={() => navigate("/register")}
                >
                  Register
                </Button>
                <Button
                  size="sm"
                  className="rounded-lg px-4 font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm gap-1.5"
                  onClick={() => navigate("/patient/book")}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Book Appointment
                </Button>
              </div>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              aria-label="Toggle Menu"
              className="p-2 rounded-lg bg-muted text-foreground hover:bg-muted/80 transition-colors"
              onClick={() => setOpen(!open)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 z-[60] backdrop-blur-sm md:hidden"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, x: "-100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "-100%" }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 w-[85%] max-w-sm bg-card shadow-2xl z-[70] overflow-hidden flex flex-col md:hidden border-r border-border"
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-muted/40">
                <BrandLogo className="h-8 w-auto" />
                <button
                  aria-label="Close Menu"
                  className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  onClick={() => setOpen(false)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="px-4 py-5 space-y-2 flex-1 overflow-y-auto">
                {navLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.id)}
                    className="block w-full px-4 py-3 rounded-xl bg-muted/40 hover:bg-primary/10 hover:text-primary border border-transparent hover:border-primary/20 text-sm font-semibold text-foreground transition-colors"
                  >
                    {link.label}
                  </a>
                ))}
                {role !== "doctor" && (
                  <a
                    href="/#contact"
                    onClick={(e) => handleNavClick(e, "contact")}
                    className="block w-full px-4 py-3 rounded-xl bg-muted/40 hover:bg-primary/10 hover:text-primary border border-transparent hover:border-primary/20 text-sm font-semibold text-foreground transition-colors"
                  >
                    Contact &amp; Location
                  </a>
                )}

                <div className="pt-4 mt-4 border-t border-border flex flex-col gap-2.5">
                  {user ? (
                    <>
                      <Button
                        className="w-full h-11 rounded-xl font-semibold"
                        onClick={() => { navigate(dashboardPath); setOpen(false); }}
                      >
                        Go to Dashboard
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full h-11 rounded-xl font-semibold"
                        onClick={signOut}
                      >
                        Logout
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        className="w-full h-11 rounded-xl font-semibold gap-2"
                        onClick={() => { navigate("/patient/book"); setOpen(false); }}
                      >
                        <CalendarPlus className="h-4 w-4" />
                        Book Appointment
                      </Button>
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          variant="outline"
                          className="h-10 rounded-xl font-semibold"
                          onClick={() => { navigate("/login"); setOpen(false); }}
                        >
                          Login
                        </Button>
                        <Button
                          variant="secondary"
                          className="h-10 rounded-xl font-semibold text-white"
                          onClick={() => { navigate("/register"); setOpen(false); }}
                        >
                          Register
                        </Button>
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    24/7 Emergency Helpline
                  </p>
                  <a href="tel:108" className="mt-1 inline-flex items-center gap-2 text-base font-bold text-foreground">
                    <PhoneCall className="h-4 w-4 text-rose-600" /> 108 / +91 98765 43210
                  </a>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
