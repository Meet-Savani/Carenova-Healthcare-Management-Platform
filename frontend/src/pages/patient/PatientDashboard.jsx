import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Clock,
  ArrowUpRight,
  Activity,
  Heart,
  Thermometer,
  Droplets,
  Plus,
} from "lucide-react";
import { Link } from "react-router-dom";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { useTheme } from "@/contexts/ThemeContext";
import { formatDate, buildDashboardSeries } from "@/utils/dateUtils";
import {
  ModernKpiCard,
  DualTrendChartCard,
  StatusDonutCard,
  PairedPillBarCard,
} from "@/components/dashboard/ModernDashboardWidgets";

export default function PatientDashboard() {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const primaryBlue = isDarkMode ? "#60a5fa" : "#1d4ed8";

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ["me", user?._id],
    queryFn: async () => {
      const response = await api.get("/auth/me");
      return response.data;
    },
    enabled: !!user,
  });

  const activeMetrics = meData?.healthMetrics || user?.healthMetrics;

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["patient-recent-appointments", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
    enabled: !!user,
  });

  const upcoming = useMemo(
    () =>
      appointments.filter((a) =>
        ["pending", "approved", "pending_reschedule"].includes(a.status)
      ),
    [appointments]
  );

  const [historyRange, setHistoryRange] = useState("daily");

  const { dailyHistory, weeklyActivity, monthlyHistory } = useMemo(
    () => buildDashboardSeries(appointments),
    [appointments]
  );

  const statusDonutData = useMemo(() => {
    const completed = appointments.filter((a) => a.status === "completed").length;
    const approved = appointments.filter((a) => a.status === "approved").length;
    const pending = appointments.filter((a) =>
      ["pending", "pending_reschedule"].includes(a.status)
    ).length;
    const closed = appointments.filter((a) =>
      ["rejected", "cancelled"].includes(a.status)
    ).length;

    return [
      { key: "completed", label: "Completed", value: completed, color: "#22c55e" },
      { key: "approved", label: "Approved", value: approved, color: "#3b82f6" },
      { key: "pending", label: "Pending", value: pending, color: "#f59e0b" },
      { key: "closed", label: "Cancelled/Rejected", value: closed, color: "#f43f5e" },
    ];
  }, [appointments]);

  const calculateTrend = (actual, baseline) => {
    const num = Number(actual);
    if (!num || Number.isNaN(num) || num <= 0 || !baseline) return null;
    const ratio = (1 - Math.abs(num - baseline) / baseline) * 100;
    return `${Math.min(100, Math.max(0, Math.round(ratio)))}% normal`;
  };

  const calculateBpTrend = (bp) => {
    if (!bp || typeof bp !== "string") return null;
    const match = bp.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/);
    if (!match) return null;
    const sys = Number(match[1]);
    const dia = Number(match[2]);
    if (!sys || !dia) return null;
    const sysScore = 1 - Math.abs(sys - 120) / 120;
    const diaScore = 1 - Math.abs(dia - 80) / 80;
    const avg = ((sysScore + diaScore) / 2) * 100;
    return `${Math.min(100, Math.max(0, Math.round(avg)))}% normal`;
  };

  const getBPValue = (bp) => {
    if (!bp || bp === "NaN/NaN" || bp === "0/0") return "--";
    return bp;
  };

  const stats = [
    {
      label: "Blood Pressure",
      value: getBPValue(activeMetrics?.bloodPressure),
      subtitle:
        calculateBpTrend(activeMetrics?.bloodPressure) ||
        (getBPValue(activeMetrics?.bloodPressure) !== "--" ? "Recorded" : "Pending consult"),
      icon: <Activity className="w-5 h-5" />,
      iconBoxClassName: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Glucose Level",
      value: activeMetrics?.glucose ? `${activeMetrics.glucose} mg/dL` : "--",
      subtitle: calculateTrend(activeMetrics?.glucose, 90) || "Pending consult",
      icon: <Droplets className="w-5 h-5" />,
      iconBoxClassName: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
    },
    {
      label: "Heart Rate",
      value: activeMetrics?.heartRate ? `${activeMetrics.heartRate} bpm` : "--",
      subtitle: calculateTrend(activeMetrics?.heartRate, 72) || "Pending consult",
      icon: <Heart className="w-5 h-5" />,
      iconBoxClassName: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Body Temp",
      value: activeMetrics?.temperature ? `${activeMetrics.temperature} °C` : "--",
      subtitle: calculateTrend(activeMetrics?.temperature, 36.6) || "Pending consult",
      icon: <Thermometer className="w-5 h-5" />,
      iconBoxClassName: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
  ];

  const firstName = user?.fullName?.split(" ")[0] || "Patient";
  const formattedFirst =
    firstName.charAt(0).toUpperCase() + firstName.slice(1);

  if (!user || meLoading || isLoading) {
    return (
      <DashboardLayout role="patient">
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <HeartbeatLoader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="patient">
      <div className="space-y-6 pb-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Welcome, {formattedFirst}
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">
              Monitor your recorded vitals, consultation history, and upcoming visits.
            </p>
          </div>
          <Link to="/patient/book" className="shrink-0">
            <Button
              size="sm"
              className="rounded-xl bg-primary hover:bg-primary/90 px-4 h-9 font-semibold text-xs gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Book Appointment
            </Button>
          </Link>
        </header>

        {/* Row 1: Health Metric Cards (2 per row on mobile, 4 on desktop) */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((stat, i) => (
            <ModernKpiCard key={stat.label} {...stat} index={i} />
          ))}
        </div>

        {/* Row 2: Dual Curve History + Visit Summary Donut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <DualTrendChartCard
            className="lg:col-span-8"
            title="Consultation History"
            subtitle={
              historyRange === "month"
                ? "Monthly booked (Scheduled) vs completed consultations (past 3 months)"
                : "Daily booked (Scheduled) vs completed consultations by activity date"
            }
            data={historyRange === "month" ? monthlyHistory : dailyHistory}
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
            title="Visit Summary"
            subtitle="Breakdown of your appointments"
            centerLabel="Total Visits"
            centerValue={appointments.length}
            data={statusDonutData}
          />
        </div>

        {/* Row 3: Slim Pill Bars + Upcoming Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <PairedPillBarCard
            className="lg:col-span-7"
            title="Visits Per Day"
            subtitle="This week's booked (Scheduled) vs completed visits by activity date (Mon–Sun)"
            data={weeklyActivity}
            xKey="day"
            barA={{ key: "scheduled", label: "Scheduled", color: primaryBlue }}
            barB={{ key: "completed", label: "Completed", color: "#22c55e" }}
          />

          <Card className="lg:col-span-5 border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col">
            <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                  Upcoming Schedule
                </CardTitle>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">
                  Your next specialist consultations
                </p>
              </div>
              <Link to="/patient/appointments" className="shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/5 gap-1"
                >
                  All <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>

            <CardContent className="p-5 pt-1 flex-1 flex flex-col justify-between">
              {isLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-14 bg-muted animate-pulse rounded-xl" />
                  ))}
                </div>
              ) : upcoming.length === 0 ? (
                <div className="h-[220px] flex flex-col items-center justify-center text-center bg-muted/20 rounded-xl border border-dashed border-border px-4">
                  <Calendar className="w-7 h-7 text-muted-foreground mb-2" />
                  <p className="text-xs font-semibold text-foreground">No upcoming visits</p>
                  <Link to="/patient/book">
                    <Button variant="link" className="text-primary font-semibold text-xs h-7 mt-1">
                      Book a specialist
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border/60 max-h-[245px] overflow-y-auto pr-1 custom-scrollbar">
                  {upcoming.slice(0, 5).map((appt) => {
                    const docName = appt.doctorId?.userId?.fullName || "Specialist";
                    const displayDoc = docName.startsWith("Dr.") ? docName : `Dr. ${docName}`;
                    return (
                      <div
                        key={appt._id}
                        className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                            {docName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-foreground truncate">
                              {displayDoc}
                            </p>
                            <p className="text-xs text-muted-foreground font-medium truncate">
                              {formatDate(appt.date)} · {appt.time}
                            </p>
                          </div>
                        </div>

                        {appt.status === "approved" ? (
                          <Link to={`/chats/${appt._id}`} className="shrink-0">
                            <Button
                              size="sm"
                              className="h-7 px-3 rounded-lg bg-primary text-white hover:bg-primary/90 text-[11px] font-semibold whitespace-nowrap"
                            >
                              Consult
                            </Button>
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                            <Clock className="w-3 h-3 shrink-0" /> Pending
                          </span>
                        )}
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
