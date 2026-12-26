import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, Calendar, Users, Stethoscope, FileText,
  MessageSquare, Bot, Settings,
  BarChart3, Pill, LogOut, User, HelpCircle, Clock, CalendarOff,
  Bell, Menu, X, CreditCard, ExternalLink, ShieldCheck, BookOpen
} from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeToggle from "./ThemeToggle";
import BrandLogo from "./BrandLogo";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useCallback } from "react";
import api from "@/services/api";

const patientNav = [
  { label: "Dashboard", path: "/patient", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Book Appointment", path: "/patient/book", icon: <Calendar className="h-4 w-4" /> },
  { label: "My Appointments", path: "/patient/appointments", icon: <Calendar className="h-4 w-4" /> },
  { label: "Prescriptions", path: "/patient/prescriptions", icon: <Pill className="h-4 w-4" /> },
  { label: "Billing", path: "/patient/billing", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Messages", path: "/chats", icon: <MessageSquare className="h-4 w-4" />, chatNotify: true },
  { label: "Notifications", path: "/patient/notifications", icon: <Bell className="h-4 w-4" />, notify: true },
  { label: "Smart Help", path: "/patient/chat", icon: <Bot className="h-4 w-4" /> },
  { label: "Profile", path: "/patient/profile", icon: <User className="h-4 w-4" /> },
];

const doctorNav = [
  { label: "Dashboard", path: "/doctor", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Appointments", path: "/doctor/appointments", icon: <Calendar className="h-4 w-4" /> },
  { label: "Prescriptions", path: "/doctor/prescriptions", icon: <Pill className="h-4 w-4" /> },
  { label: "Patient History", path: "/doctor/history", icon: <FileText className="h-4 w-4" /> },
  { label: "Messages", path: "/chats", icon: <MessageSquare className="h-4 w-4" />, chatNotify: true },
  { label: "Medical Blogs", path: "/doctor/blogs", icon: <BookOpen className="h-4 w-4" /> },
  { label: "Notifications", path: "/doctor/notifications", icon: <Bell className="h-4 w-4" />, notify: true },
  { label: "Billing", path: "/doctor/billing", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Unavailable", path: "/doctor/unavailability", icon: <Clock className="h-4 w-4" /> },
  { label: "Profile", path: "/doctor/profile", icon: <User className="h-4 w-4" /> },
];

const adminNav = [
  { label: "Dashboard", path: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Appointments", path: "/admin/appointments", icon: <Calendar className="h-4 w-4" /> },
  { label: "Doctors", path: "/admin/doctors", icon: <Stethoscope className="h-4 w-4" /> },
  { label: "Patients", path: "/admin/patients", icon: <Users className="h-4 w-4" /> },
  { label: "Revenue", path: "/admin/billing", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Analytics", path: "/admin/analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { label: "Hospital Hours", path: "/admin/timings", icon: <Clock className="h-4 w-4" /> },
  { label: "Leave Requests", path: "/admin/leaves", icon: <CalendarOff className="h-4 w-4" /> },
  { label: "Services", path: "/admin/services", icon: <Settings className="h-4 w-4" /> },
  { label: "Chats", path: "/admin/chats", icon: <MessageSquare className="h-4 w-4" />, chatNotify: true },
  { label: "Blogs", path: "/admin/blogs", icon: <FileText className="h-4 w-4" /> },
  { label: "FAQ", path: "/admin/faq", icon: <HelpCircle className="h-4 w-4" /> },
];

function SidebarContent({ navItems, user, role, unreadCount, unreadChatCount, onClose, collapsed }) {
  const location = useLocation();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const navRef = useRef(null);

  useEffect(() => {
    const saved = sessionStorage.getItem('sidebar-scroll');
    if (saved && navRef.current) {
      navRef.current.scrollTop = parseInt(saved, 10);
    }
  }, []);

  const scrollTimerRef = useRef(null);

  const handleNavScroll = useCallback(() => {
    if (scrollTimerRef.current) return;
    scrollTimerRef.current = setTimeout(() => {
      scrollTimerRef.current = null;
      if (navRef.current) {
        try {
          sessionStorage.setItem('sidebar-scroll', String(navRef.current.scrollTop));
        } catch {}
      }
    }, 120);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className={cn(
        "p-3 border-b border-border flex items-center justify-between transition-all duration-300",
        collapsed && "px-2 justify-center"
      )}>
        <Link to="/" className={cn(
          "flex group px-1 w-full text-center min-w-0",
          collapsed ? "items-center justify-center" : "flex-col items-center justify-center gap-1"
        )} onClick={onClose}>
          <BrandLogo
            iconOnly={collapsed}
            className={cn(
              "transition-all duration-300 flex-shrink-0",
              collapsed ? "h-8 w-8" : "h-8 w-auto max-w-[164px]"
            )}
          />
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col mt-0.5 w-full min-w-0"
            >
              <p className="text-[10px] font-bold uppercase text-primary tracking-wider leading-none drop-shadow-sm truncate">{role} Portal</p>
            </motion.div>
          )}
        </Link>
        {!collapsed && onClose && (
          <button onClick={onClose} className="md:hidden p-1 rounded-lg text-muted-foreground hover:text-foreground shrink-0">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav ref={navRef} onScroll={handleNavScroll} className="flex-1 p-2.5 space-y-1 overflow-y-auto scrollbar-hide">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const showNotify = (item.notify && unreadCount > 0) || (item.chatNotify && unreadChatCount > 0);
          const count = item.notify ? unreadCount : (item.chatNotify ? unreadChatCount : 0);

          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onClose}
              title={collapsed ? item.label : ""}
              className={cn(
                "flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] font-semibold transition-colors duration-150 relative group",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                collapsed && "px-0 justify-center"
              )}
            >
              <div className={cn("p-1 rounded-md transition-colors relative z-10 shrink-0", isActive ? "bg-white/15" : "bg-transparent")}>
                {item.icon}
              </div>

              {!collapsed && <span className="flex-1 min-w-0 relative z-10 truncate">{item.label}</span>}

              {showNotify && (
                <span className={cn(
                  "bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 transition-all z-10 shrink-0",
                  collapsed ? "absolute top-1 right-1" : "ml-auto relative"
                )}>
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className={cn("p-2.5 border-t border-border mt-auto space-y-1.5", collapsed && "px-2")}>
        <div className={cn(
          "flex items-center justify-between gap-2 p-2 rounded-lg bg-muted/60 border border-border transition-all",
          collapsed && "p-1.5 justify-center"
        )}>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.fullName} className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs flex-shrink-0">
                {user?.fullName?.charAt(0)}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate leading-tight">
                  {user?.fullName}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground capitalize truncate">
                  {role}
                </p>
              </div>
            )}
          </div>
          {!collapsed && <div className="md:hidden shrink-0"><ThemeToggle /></div>}
        </div>

        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start gap-2 px-2.5 h-8 rounded-lg text-[13px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all font-semibold",
            collapsed && "px-0 justify-center"
          )}
          onClick={() => { signOut(); navigate("/"); }}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">Sign Out</span>}
        </Button>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children, role }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true'; } catch { return false; }
  });
  const toggleCollapsed = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('sidebar-collapsed', String(next)); } catch {}
      return next;
    });
  };
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const location = useLocation();
  const mainRef = useRef(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  useEffect(() => {
    const fetchUnreadChats = async () => {
      if (!user) return;
      try {
        const response = await api.get("/chat/my-chats");
        const chats = response.data || [];
        const count = chats.filter(c => c.unreadCount > 0).length;
        setUnreadChatCount(count);
      } catch (err) {
        console.error("Failed to fetch unread chats", err);
      }
    };

    const handleUnreadEvent = (e) => {
      if (typeof e?.detail?.count === "number") {
        setUnreadChatCount(e.detail.count);
        return;
      }
      fetchUnreadChats();
    };
    fetchUnreadChats();
    const interval = setInterval(fetchUnreadChats, 30000);
    window.addEventListener('carenova:refresh-unread-chats', handleUnreadEvent);
    return () => {
      clearInterval(interval);
      window.removeEventListener('carenova:refresh-unread-chats', handleUnreadEvent);
    };
  }, [user]);

  let unreadCount = 0;
  try {
    const notifCtx = useNotifications();
    unreadCount = notifCtx.unreadCount;
  } catch (e) {
  }

  const navItems = role === "admin" ? adminNav : role === "doctor" ? doctorNav : patientNav;

  return (
    <div className="flex h-screen bg-background text-foreground transition-colors duration-300 overflow-hidden font-medium">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={cn(
        "fixed md:static inset-y-0 left-0 z-50 bg-card border-r border-border flex flex-col transition-all duration-300 shadow-xl md:shadow-none",
        isCollapsed ? "w-16 md:w-16" : "w-[76%] max-w-[240px] md:w-[216px]",
        sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <button
          onClick={toggleCollapsed}
          className="hidden md:flex absolute -right-3.5 top-5 w-7 h-7 rounded-full bg-card border border-border items-center justify-center shadow-md hover:bg-primary hover:text-white transition-all z-50"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <SidebarContent
          navItems={navItems}
          user={user}
          role={role}
          unreadCount={unreadCount}
          unreadChatCount={unreadChatCount}
          onClose={() => setSidebarOpen(false)}
          collapsed={isCollapsed}
        />
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Desktop Clinical Portal Top Bar */}
        <header className="hidden md:flex items-center justify-between gap-4 px-6 py-2.5 bg-card border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-bold uppercase tracking-wider shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              {role} Portal
            </span>
            <span className="text-border">/</span>
            <span className="text-sm font-semibold text-foreground truncate">
              {navItems.find((item) => item.path === location.pathname)?.label || "Clinical Workspace"}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Hospital Website
            </Link>
            <ThemeToggle />
          </div>
        </header>

        {/* Mobile Top Bar */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-card border-b border-border flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl bg-muted text-foreground hover:bg-primary hover:text-white transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <BrandLogo className="h-8 w-auto" />
          </div>
          <ThemeToggle />
        </div>

        <main ref={mainRef} className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-7 space-y-6 custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
