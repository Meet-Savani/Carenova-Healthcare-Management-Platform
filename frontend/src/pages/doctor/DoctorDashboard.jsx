import { useMemo, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { canDoctorCompleteAppointment } from "@/utils/appointmentTiming";
import api from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  MessageSquare,
  DollarSign,
  Clock,
  UserCheck,
  CheckCircle2,
  Pill,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { useTheme } from "@/contexts/ThemeContext";
import { buildDashboardSeries } from "@/utils/dateUtils";
import {
  ModernKpiCard,
  DualTrendChartCard,
  StatusDonutCard,
  PairedPillBarCard,
} from "@/components/dashboard/ModernDashboardWidgets";

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { isDarkMode } = useTheme();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [trendMode, setTrendMode] = useState("consultations");

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const handleCompleteAppointment = async (id) => {
    try {
      await api.put(`/appointments/appointments/${id}/status`, { status: "completed" });
      queryClient.invalidateQueries({ queryKey: ["doctor-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      toast({ title: "Appointment Completed" });
    } catch (err) {
      toast({
        title: "Cannot Complete Yet",
        description: err.response?.data?.message || "Failed to complete appointment",
        variant: "destructive",
      });
    }
  };

  const { data: doctor, isLoading: doctorLoading } = useQuery({
    queryKey: ["doctor-self", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/doctor/me");
      return response.data;
    },
    enabled: !!user,
  });

  const { data: appointments = [], isLoading: apptsLoading } = useQuery({
    queryKey: ["doctor-all-appointments", doctor?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
    enabled: !!doctor,
  });

  const { data: payments = [], isLoading: paymentsLoading } = useQuery({
    queryKey: ["doctor-payments", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/payments/doctor");
      return response.data || [];
    },
    enabled: !!user,
  });

  const todayIso = new Date().toISOString().split("T")[0];
  const { data: effectiveTiming } = useQuery({
    queryKey: ["hospital-timing-effective", todayIso],
    queryFn: async () => {
      const response = await api.get(`/admin/hospital-timing/effective?date=${todayIso}`);
      return response.data;
    },
  });

  const defaultFee = Number(doctor?.consultationFee) || 0;
  const slotDuration = Number(effectiveTiming?.intervalMinutes) || 30;
  const primaryBlue = isDarkMode ? "#60a5fa" : "#1d4ed8";

  const pendingCount = appointments.filter(
    (a) => a.status === "pending" || a.status === "pending_reschedule"
  ).length;
  const approvedCount = appointments.filter((a) => a.status === "approved").length;
  const totalCompleted = appointments.filter((a) => a.status === "completed").length;
  const closedCount = appointments.filter(
    (a) => a.status === "rejected" || a.status === "cancelled"
  ).length;

  const actualPaidEarnings = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const activeAppointments = appointments.filter((a) =>
    ["pending", "approved", "pending_reschedule", "completed"].includes(a.status)
  );
  const unpaidScheduledProjection = activeAppointments
    .filter((a) => !a.isPaid)
    .reduce((sum, a) => sum + (Number(a.chargeAmount) || defaultFee), 0);

  const todayAppointmentsList = useMemo(() => {
    const tDate = new Date().toDateString();
    return appointments.filter(
      (a) => a.status === "approved" && new Date(a.date).toDateString() === tDate
    );
  }, [appointments]);

  const { dailyHistory, weeklyActivity: weeklyBarData, monthlyHistory } = useMemo(
    () => buildDashboardSeries(appointments, payments),
    [appointments, payments]
  );

  const statusDonutData = [
    { key: "completed", label: "Completed", value: totalCompleted, color: "#22c55e" },
    { key: "approved", label: "Approved", value: approvedCount, color: "#3b82f6" },
    { key: "pending", label: "Pending", value: pendingCount, color: "#f59e0b" },
    { key: "closed", label: "Cancelled/Rejected", value: closedCount, color: "#f43f5e" },
  ];

  const metrics = [
    {
      label: "Pending Requests",
      value: pendingCount,
      subtitle: "Awaiting confirmation",
      icon: <Clock className="h-5 w-5" />,
      iconBoxClassName: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Approved Sessions",
      value: approvedCount,
      subtitle: `${todayAppointmentsList.length} scheduled today`,
      icon: <UserCheck className="h-5 w-5" />,
      iconBoxClassName: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Completed Cases",
      value: totalCompleted,
      subtitle: "Total finished consultations",
      icon: <CheckCircle2 className="h-5 w-5" />,
      iconBoxClassName: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Paid Earnings",
      value: `Rs. ${actualPaidEarnings.toLocaleString("en-IN")}`,
      subtitle: `Rs. ${unpaidScheduledProjection.toLocaleString("en-IN")} pending dues`,
      icon: <DollarSign className="h-5 w-5" />,
      iconBoxClassName: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
  ];

  const doctorName = user?.fullName?.startsWith("Dr.")
    ? user.fullName
    : `Dr. ${user?.fullName || "Specialist"}`;

  if (!user || doctorLoading || (doctor && apptsLoading) || paymentsLoading) {
    return (
      <DashboardLayout role="doctor">
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <HeartbeatLoader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="doctor">
      <div className="space-y-6 pb-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Welcome, {doctorName}
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">
              Your consultation activity, daily schedule, and earnings overview.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/doctor/prescriptions">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-primary/25 text-primary hover:bg-primary/5 px-3.5 font-semibold h-9 text-xs gap-1.5 whitespace-nowrap"
              >
                <Pill className="w-3.5 h-3.5 shrink-0" /> Prescriptions
              </Button>
            </Link>
            <Link to="/doctor/appointments">
              <Button
                size="sm"
                className="rounded-xl bg-primary hover:bg-primary/90 px-4 font-semibold h-9 text-xs gap-1.5 whitespace-nowrap shadow-xs"
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" /> Appointments
              </Button>
            </Link>
          </div>
        </header>

        {/* Row 1: 4 KPI Cards (2 per row on mobile) */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {metrics.map((m, idx) => (
            <ModernKpiCard key={m.label} {...m} index={idx} />
          ))}
        </div>

        {/* Row 2: Dual Curve Trend + Case Status Donut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <DualTrendChartCard
            className="lg:col-span-8"
            title="Practice History"
            subtitle={
              trendMode === "consultations"
                ? "Daily booked (Scheduled) vs completed sessions by activity date"
                : trendMode === "month"
                  ? "Monthly booked (Scheduled) vs completed sessions (past 3 months)"
                  : "Recent daily collected consultation earnings"
            }
            data={trendMode === "month" ? monthlyHistory : dailyHistory}
            xKey="label"
            valuePrefix={trendMode === "revenue" ? "Rs. " : ""}
            seriesA={
              trendMode === "revenue"
                ? { key: "revenue", label: "Collected Earnings", color: "#22c55e" }
                : { key: "completed", label: "Completed", color: "#22c55e" }
            }
            seriesB={
              trendMode === "revenue"
                ? null
                : { key: "scheduled", label: "Scheduled", color: primaryBlue }
            }
            rightControl={
              <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-0.5">
                {[
                  { key: "consultations", label: "Daily" },
                  { key: "month", label: "Month" },
                  { key: "revenue", label: "Revenue" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTrendMode(opt.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      trendMode === opt.key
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
            title="Case Status Overview"
            subtitle="Distribution of your appointments"
            centerLabel="Total Cases"
            centerValue={appointments.length}
            data={statusDonutData}
          />
        </div>

        {/* Row 3: Slim Pill Bars + Today's Patient Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <PairedPillBarCard
            className="lg:col-span-7"
            title="Consultations Per Day"
            subtitle="This week's booked (Scheduled) vs completed sessions by activity date (Mon–Sun)"
            data={weeklyBarData}
            xKey="day"
            barA={{ key: "scheduled", label: "Scheduled", color: primaryBlue }}
            barB={{ key: "completed", label: "Completed", color: "#22c55e" }}
          />

          <Card className="lg:col-span-5 border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col">
            <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                  Today&apos;s Queue
                </CardTitle>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">
                  Active {slotDuration}-minute consultation schedule
                </p>
              </div>
              <Link to="/doctor/appointments" className="shrink-0">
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
              {todayAppointmentsList.length === 0 ? (
                <div className="h-[220px] flex flex-col items-center justify-center text-center bg-muted/20 rounded-xl border border-dashed border-border px-4">
                  <UserCheck className="w-7 h-7 text-muted-foreground mb-2" />
                  <p className="text-xs font-semibold text-foreground">Queue is Clear</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    No approved sessions remaining for today.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/60 max-h-[245px] overflow-y-auto pr-1 custom-scrollbar">
                  {todayAppointmentsList.map((appt, idx) => (
                    <div
                      key={appt._id}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                          {appt.patientId?.fullName?.charAt(0) || "P"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-foreground truncate">
                            {appt.patientId?.fullName || "Patient"}
                          </p>
                          <p className="text-xs text-muted-foreground font-medium">
                            {appt.time} · Wait ~{idx * slotDuration}m
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canDoctorCompleteAppointment(appt, now) && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleCompleteAppointment(appt._id)}
                            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-600 text-white whitespace-nowrap"
                          >
                            Complete
                          </Button>
                        )}
                        <Link to={`/chats/${appt._id}`}>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 whitespace-nowrap"
                          >
                            <MessageSquare className="w-3 h-3 shrink-0" /> Chat
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
