import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  Calendar,
  Users,
  Clock,
  ArrowRight,
  UserCircle,
  Bell,
} from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate } from "@/utils/dateUtils";

export default function DoctorQuickAccess() {
  const { user } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["doctor-quick-stats", user?._id],
    queryFn: async () => {
      const res = await api.get("/appointments/appointments");
      const appts = res.data || [];
      const today = formatDate(new Date());

      return {
        todayCount: appts.filter((a) => formatDate(a.date) === today).length,
        pendingCount: appts.filter((a) => a.status === "pending").length,
        totalPatients: new Set(appts.map((a) => a.patientId?._id).filter(Boolean)).size,
      };
    },
    enabled: !!user,
  });

  return (
    <section className="py-10 bg-background relative z-20 -mt-10">
      <div className="container mx-auto px-4">
        <div className="bg-card border border-border rounded-2xl shadow-xl p-6 md:p-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Clinician Workspace</span>
              <h2 className="text-2xl font-bold text-foreground mt-0.5">Today&apos;s Clinical Overview</h2>
            </div>
            <Link to="/doctor">
              <button className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors">
                Open Doctor Portal <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <QuickStatCard
              icon={<Calendar className="w-5 h-5" />}
              label="Today's Appointments"
              value={stats?.todayCount || 0}
              color="bg-primary"
              link="/doctor/appointments"
            />
            <QuickStatCard
              icon={<Clock className="w-5 h-5" />}
              label="Pending Requests"
              value={stats?.pendingCount || 0}
              color="bg-amber-500"
              link="/doctor/appointments"
            />
            <QuickStatCard
              icon={<Users className="w-5 h-5" />}
              label="Active Patients"
              value={stats?.totalPatients || 0}
              color="bg-emerald-500"
              link="/doctor/history"
            />
            <div className="grid grid-cols-2 gap-3">
              <ActionButton icon={<UserCircle className="w-5 h-5" />} label="Profile" link="/doctor/profile" />
              <ActionButton icon={<Bell className="w-5 h-5" />} label="Alerts" link="/doctor/notifications" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickStatCard({ icon, label, value, color, link }) {
  return (
    <Link to={link} className="block group">
      <div className="bg-muted/40 hover:bg-primary/5 hover:border-primary/30 hover:shadow-sm p-3.5 sm:p-5 rounded-xl border border-border transition-all duration-200 h-full">
        <div className={`w-9 h-9 sm:w-10 sm:h-10 ${color} rounded-lg flex items-center justify-center text-white mb-2.5 sm:mb-3`}>
          {icon}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-foreground">{value}</div>
        <div className="text-[11px] sm:text-xs font-semibold text-muted-foreground mt-0.5 group-hover:text-primary transition-colors">
          {label}
        </div>
      </div>
    </Link>
  );
}

function ActionButton({ icon, label, link }) {
  return (
    <Link to={link} className="block h-full group">
      <div className="bg-muted/40 hover:bg-primary/8 hover:text-primary hover:border-primary/30 hover:shadow-sm p-3 sm:p-4 rounded-xl border border-border transition-all duration-200 flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-center h-full text-foreground">
        {icon}
        <span className="text-[11px] sm:text-xs font-semibold">{label}</span>
      </div>
    </Link>
  );
}
