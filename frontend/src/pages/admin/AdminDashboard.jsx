import { useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import {
  Users,
  Stethoscope,
  Calendar,
  CreditCard,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import SmoothImage from "@/components/ui/SmoothImage";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import {
  ModernKpiCard,
  DualTrendChartCard,
  StatusDonutCard,
  PairedPillBarCard,
} from "@/components/dashboard/ModernDashboardWidgets";
import { useTheme } from "@/contexts/ThemeContext";
import { buildDashboardSeries } from "@/utils/dateUtils";

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const { isDarkMode } = useTheme();
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [historyRange, setHistoryRange] = useState("daily");

  const { data: health, refetch: refetchHealth } = useQuery({
    queryKey: ["system-health"],
    queryFn: async () => {
      const start = performance.now();
      const response = await api.get("/health");
      const latencyMs = Math.max(1, Math.round(performance.now() - start));
      return { ...response.data, latencyMs };
    },
    retry: false,
  });

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    try {
      await Promise.all([
        refetchHealth(),
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-all-appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-recent-appointments"] }),
      ]);
    } finally {
      setCheckingHealth(false);
    }
  };

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const response = await api.get("/appointments/admin/stats");
      return (
        response.data || {
          summary: { patients: 0, doctors: 0, activeDoctors: 0, appointments: 0, todayAppointments: 0, pendingLeaves: 0, totalRevenue: 0, ratios: {} },
          statusDistribution: [],
          appointmentTrends: [],
          dailyHistory: [],
          monthlyHistory: [],
          weeklyActivity: [],
          doctorPerformance: [],
        }
      );
    },
  });

  const { data: allAppointments = [], isLoading: apptsLoading } = useQuery({
    queryKey: ["admin-all-appointments"],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
  });

  const { dailyHistory, monthlyHistory, weeklyActivity } = useMemo(
    () => buildDashboardSeries(allAppointments),
    [allAppointments]
  );

  const summary = stats?.summary || {};
  const ratios = summary.ratios || {};
  const primaryBlue = isDarkMode ? "#60a5fa" : "#1d4ed8";

  const metrics = [
    {
      label: "Total Patients",
      value: (summary.patients ?? 0).toLocaleString("en-IN"),
      subtitle: `${ratios.patients || 0}% active in last 30d`,
      icon: <Users className="h-5 w-5" />,
      iconBoxClassName: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Available Doctors",
      value: summary.activeDoctors ?? summary.doctors ?? 0,
      subtitle: `${summary.doctors ?? 0} total specialists`,
      icon: <Stethoscope className="h-5 w-5" />,
      iconBoxClassName: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Today's Visits",
      value: summary.todayAppointments ?? 0,
      subtitle: `${summary.appointments ?? 0} total consultations`,
      icon: <Calendar className="h-5 w-5" />,
      iconBoxClassName: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
    {
      label: "Total Revenue",
      value: `Rs. ${(summary.totalRevenue || 0).toLocaleString("en-IN")}`,
      subtitle: `${ratios.revenue || 0}% collection ratio`,
      icon: <CreditCard className="h-5 w-5" />,
      iconBoxClassName: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
  ];

  const historyData = historyRange === "month" ? monthlyHistory : dailyHistory;

  const statusDonutData = useMemo(() => {
    const raw = new Map(
      (stats?.statusDistribution || []).map((s) => [String(s.name || "").toLowerCase(), Number(s.value) || 0])
    );
    return [
      { key: "completed", label: "Completed", value: raw.get("completed") || 0, color: "#22c55e" },
      { key: "approved", label: "Approved", value: raw.get("approved") || 0, color: "#3b82f6" },
      { key: "pending", label: "Pending", value: (raw.get("pending") || 0) + (raw.get("pending_reschedule") || 0), color: "#f59e0b" },
      { key: "closed", label: "Cancelled/Rejected", value: (raw.get("rejected") || 0) + (raw.get("cancelled") || 0), color: "#f43f5e" },
    ];
  }, [stats]);

  const topDoctors = (stats?.doctorPerformance || []).slice(0, 5);

  if (statsLoading || apptsLoading) {
    return (
      <DashboardLayout role="admin">
        <div className="flex items-center justify-center min-h-[60vh]">
          <HeartbeatLoader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 pb-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Welcome, Carenova Hospital
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">
              Real-time hospital operations, specialist performance, and consultation analytics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {summary.pendingLeaves > 0 && (
              <Link to="/admin/leaves">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 px-3 rounded-xl border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-500/15"
                >
                  {summary.pendingLeaves} Pending Leave{summary.pendingLeaves === 1 ? "" : "s"}
                </Button>
              </Link>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
              className="h-9 px-3 rounded-xl text-xs font-semibold gap-1.5"
            >
              {health?.dbConnected ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span>{health?.dbConnected ? "System Healthy" : "Checking..."}</span>
              {health?.latencyMs !== undefined && (
                <span className="text-[11px] text-muted-foreground">({health.latencyMs}ms)</span>
              )}
              <RefreshCw className={`w-3 h-3 ml-0.5 ${checkingHealth ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </header>

        {/* Row 1: 4 KPI Cards (2 per row on mobile) */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {metrics.map((m, idx) => (
            <ModernKpiCard key={m.label} {...m} index={idx} />
          ))}
        </div>

        {/* Row 2: Dual Curve History + Status Breakdown Donut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <DualTrendChartCard
            className="lg:col-span-8"
            title="Appointment History"
            subtitle={
              historyRange === "month"
                ? "Monthly booked (Scheduled) vs completed visits (past 3 months)"
                : "Daily booked (Scheduled) vs completed visits by activity date"
            }
            data={historyData}
            xKey="label"
            seriesA={{ key: "completed", label: "Completed", color: "#22c55e" }}
            seriesB={{ key: "scheduled", label: "Scheduled", color: primaryBlue }}
            rightControl={
              <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-0.5">
                {[
                  { key: "daily", label: "Daily" },
                  { key: "month", label: "Month" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setHistoryRange(opt.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      historyRange === opt.key
                        ? "bg-card text-foreground shadow-xs border border-border/60"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            }
          />

          <StatusDonutCard
            className="lg:col-span-4"
            title="Appointment Status"
            subtitle="Live breakdown across hospital visits"
            centerLabel="Total Visits"
            centerValue={summary.appointments ?? 0}
            data={statusDonutData}
          />
        </div>

        {/* Row 3: Slim Pill Bars + Top Doctors */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <PairedPillBarCard
            className="lg:col-span-7"
            title="Consultations Per Day"
            subtitle="This week's booked (Scheduled) vs completed visits by activity date (Mon–Sun)"
            data={weeklyActivity}
            xKey="day"
            barA={{ key: "scheduled", label: "Scheduled", color: primaryBlue }}
            barB={{ key: "completed", label: "Completed", color: "#22c55e" }}
          />

          <Card className="lg:col-span-5 border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col">
            <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base sm:text-lg font-bold text-foreground">Top Doctors</CardTitle>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">By Total Consultations</p>
              </div>
              <Link to="/admin/doctors" className="shrink-0">
                <Button variant="ghost" size="sm" className="h-8 px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/5 gap-1">
                  View All <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>

            <CardContent className="p-5 pt-1 flex-1 flex flex-col justify-between">
              {topDoctors.length === 0 ? (
                <div className="h-[220px] flex items-center justify-center text-xs font-semibold text-muted-foreground bg-muted/20 rounded-xl border border-dashed border-border">
                  No consultation records yet.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {topDoctors.map((doc) => {
                    const displayName = doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name || "Doctor"}`;
                    const cleanAvatar = doc.profileImage
                      ? doc.profileImage.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1):\d+/i, "")
                      : "";
                    return (
                      <div key={doc._id} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {cleanAvatar ? (
                            <SmoothImage
                              src={cleanAvatar}
                              alt={displayName}
                              wrapperClassName="w-10 h-10 rounded-full border border-border shrink-0"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <InitialsAvatar name={doc.name || "DR"} size="sm" className="!w-10 !h-10 !rounded-full shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-foreground truncate">{displayName}</p>
                            <p className="text-xs text-muted-foreground font-medium truncate">
                              {doc.specialization || "Medical Specialist"}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-foreground whitespace-nowrap shrink-0">
                          {doc.count} {doc.count === 1 ? "Patient" : "Patients"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
