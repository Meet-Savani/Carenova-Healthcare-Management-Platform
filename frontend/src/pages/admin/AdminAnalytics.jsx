import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import {
  CheckCircle2,
  Clock,
  TrendingUp,
  Stethoscope,
  PieChart as PieChartIcon,
  CalendarCheck2,
  RefreshCw,
  XCircle,
  Ban,
} from "lucide-react";
import AdminStatCard, { toPercentLabel } from "@/components/admin/AdminStatCard";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  LabelList,
} from "recharts";
import { useTheme } from "@/contexts/ThemeContext";
import { formatDate } from "@/utils/dateUtils";

const CASELOAD_STATUS_META = [
  { key: "completed", label: "Completed", color: "#10b981" },
  { key: "approved", label: "Approved", color: "#3b82f6" },
  { key: "pending", label: "Pending", color: "#f59e0b" },
  { key: "rejected", label: "Rejected", color: "#ef4444" },
];

const ALL_STATUS_META = [
  { key: "completed", label: "Completed", color: "#10b981", icon: CheckCircle2 },
  { key: "approved", label: "Approved", color: "#3b82f6", icon: CalendarCheck2 },
  { key: "pending", label: "Pending", color: "#f59e0b", icon: Clock },
  { key: "pending_reschedule", label: "Pending Reschedule", color: "#8b5cf6", icon: RefreshCw },
  { key: "rejected", label: "Rejected", color: "#ef4444", icon: XCircle },
  { key: "cancelled", label: "Cancelled", color: "#f43f5e", icon: Ban },
];

const formatTrendDate = (dateStr = "") => {
  return formatDate(dateStr);
};

function AnalyticsTooltip({ active, payload, label, valueSuffix = "", totalCount, hidden = false }) {
  if (!active || hidden || !payload?.length) return null;
  if (totalCount !== undefined && !totalCount) return null;

  const entry = payload[0];
  const color = entry.payload?.color || entry.color || entry.payload?.fill || "#3b82f6";
  const pct =
    totalCount && totalCount > 0
      ? Math.round(((Number(entry.value) || 0) / totalCount) * 100)
      : null;

  return (
    <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs">
      {label && (
        <p className="font-semibold text-muted-foreground mb-1">{label}</p>
      )}
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="font-semibold text-foreground">{entry.name}:</span>
        <span className="font-bold text-primary">
          {entry.value}
          {valueSuffix}
          {pct !== null ? ` (${pct}%)` : ""}
        </span>
      </div>
    </div>
  );
}

function DoctorCaseloadTooltip({ active, payload, label, hidden = false }) {
  if (!active || hidden || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs min-w-[165px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-border/60">
        <span className="font-bold text-foreground">{label}</span>
        <span className="font-bold text-primary">{row.count}</span>
      </div>
      <div className="space-y-1">
        {CASELOAD_STATUS_META.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </span>
            <span className="font-bold text-foreground">{row[item.key] || 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminAnalytics() {
  const { isDarkMode } = useTheme();
  const [activeStatusIndex, setActiveStatusIndex] = useState(null);
  const [activeDoctorIndex, setActiveDoctorIndex] = useState(null);
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-detailed-stats"],
    queryFn: async () => {
      const response = await api.get("/appointments/admin/stats");
      return response.data;
    },
  });

  if (isLoading) {
    return (
      <DashboardLayout role="admin">
        <div className="flex items-center justify-center min-h-[60vh]">
          <HeartbeatLoader />
        </div>
      </DashboardLayout>
    );
  }

  const gridColor = isDarkMode ? "rgba(148, 163, 184, 0.14)" : "#e2e8f0";
  const labelColor = isDarkMode ? "#94a3b8" : "#64748b";
  const barTrackColor = isDarkMode ? "rgba(255, 255, 255, 0.04)" : "#f1f5f9";

  const trendData = (stats?.appointmentTrends || []).map((item) => ({
    ...item,
    displayDate: formatTrendDate(item.date),
  }));

  const rawStatusMap = new Map(
    (stats?.statusDistribution || []).map((entry) => [
      String(entry.name || "").toLowerCase(),
      Number(entry.value) || 0,
    ])
  );

  const statusData = ALL_STATUS_META.map((meta) => ({
    ...meta,
    displayName: meta.label,
    value: rawStatusMap.get(meta.key) || 0,
  }));

  const totalStatusCount = statusData.reduce((sum, item) => sum + item.value, 0);
  const pieChartData =
    totalStatusCount > 0
      ? statusData
      : [{ key: "empty", displayName: "No Appointments", value: 1, color: gridColor }];

  const doctorData = (stats?.doctorPerformance || []).map((doc) => ({
    ...doc,
    displayName: doc.name?.startsWith("Dr.") ? doc.name : `Dr. ${doc.name || "Doctor"}`,
  }));
  const maxDoctorNameLength = Math.max(
    0,
    ...doctorData.map((d) => (d.displayName || "").length)
  );
  const doctorAxisWidth = Math.min(
    180,
    Math.max(84, Math.ceil(maxDoctorNameLength * 6.5) + 12)
  );
  const caseloadChartHeight = Math.max(155, doctorData.length * 34 + 38);

  const getStatusCount = (keys) =>
    statusData
      .filter((item) => keys.includes(item.key))
      .reduce((sum, item) => sum + item.value, 0);

  const completedCount = getStatusCount(["completed"]);
  const approvedCount = getStatusCount(["approved"]);
  const pendingAllCount = getStatusCount(["pending", "pending_reschedule"]);
  const closedNegativeCount = getStatusCount(["rejected", "cancelled"]);
  const totalAppointments = totalStatusCount || stats?.summary?.appointments || 0;
  const shareOfTotal = (count) =>
    totalAppointments > 0 ? Math.round((count / totalAppointments) * 100) : 0;

  const analyticsMetrics = [
    {
      label: "Completed Cases",
      value: completedCount,
      icon: <CheckCircle2 className="h-6 w-6" />,
      color: "bg-emerald-500",
      trend: toPercentLabel(shareOfTotal(completedCount)),
      positive: completedCount > 0,
    },
    {
      label: "Approved Cases",
      value: approvedCount,
      icon: <CalendarCheck2 className="h-6 w-6" />,
      color: "bg-blue-500",
      trend: toPercentLabel(shareOfTotal(approvedCount)),
      positive: approvedCount > 0,
    },
    {
      label: "Pending Cases",
      value: pendingAllCount,
      icon: <Clock className="h-6 w-6" />,
      color: "bg-amber-500",
      trend: toPercentLabel(shareOfTotal(pendingAllCount)),
      positive: pendingAllCount === 0,
    },
    {
      label: "Rejected Cases",
      value: closedNegativeCount,
      icon: <XCircle className="h-6 w-6" />,
      color: "bg-rose-500",
      trend: toPercentLabel(shareOfTotal(closedNegativeCount)),
      positive: closedNegativeCount === 0,
    },
  ];

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 pb-6">
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Reports & Analytics
          </h1>
          <p className="text-sm text-muted-foreground font-medium mt-1">
            Platform-wide appointment trends, case statuses, and specialist activity.
          </p>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {analyticsMetrics.map((item, i) => (
            <AdminStatCard key={item.label} {...item} index={i} />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Appointment Trends */}
          <Card className="border border-blue-500/35 hover:border-blue-500/60 shadow-sm hover:shadow-md transition-all rounded-2xl bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4.5 h-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                    Appointment Trends
                  </CardTitle>
                  <p className="text-muted-foreground text-xs font-medium mt-0.5">
                    Daily booking volume over the last 3 months
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="h-[340px] p-5 pt-4">
              {trendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs font-semibold text-muted-foreground bg-muted/20 rounded-xl border border-dashed border-border">
                  No appointment activity recorded in the last 3 months.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="apptTrendGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                    <XAxis
                      dataKey="displayDate"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                      dy={8}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                    />
                    <Tooltip
                      content={<AnalyticsTooltip valueSuffix=" sessions" />}
                      cursor={{ stroke: "#3b82f6", strokeWidth: 1, strokeDasharray: "4 4" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Appointments"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#apptTrendGradient)"
                      dot={{
                        fill: "#3b82f6",
                        r: 3.5,
                        strokeWidth: 2,
                        stroke: isDarkMode ? "#0f172a" : "#ffffff",
                      }}
                      activeDot={{ r: 6, strokeWidth: 2, stroke: "#ffffff" }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Status Distribution */}
          <Card className="border border-violet-500/35 hover:border-violet-500/60 shadow-sm hover:shadow-md transition-all rounded-2xl bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-500 flex items-center justify-center shrink-0">
                  <PieChartIcon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                    Appointment Status Breakdown
                  </CardTitle>
                  <p className="text-muted-foreground text-xs font-medium mt-0.5">
                    Live breakdown across all appointment stages
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-4 flex flex-col justify-between min-h-[340px]">
              <div
                className="relative w-full h-[220px]"
                onMouseLeave={() => setActiveStatusIndex(null)}
              >
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Total Cases
                  </span>
                  <span className="text-xl font-extrabold text-foreground leading-tight">
                    {totalStatusCount}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart onMouseLeave={() => setActiveStatusIndex(null)}>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={66}
                      outerRadius={86}
                      paddingAngle={0}
                      stroke="none"
                      strokeWidth={0}
                      dataKey="value"
                      nameKey="displayName"
                      onMouseEnter={(_, index) => {
                        if (totalStatusCount > 0) setActiveStatusIndex(index);
                      }}
                      onMouseLeave={() => setActiveStatusIndex(null)}
                    >
                      {pieChartData.map((entry, index) => {
                        const isDimmed =
                          totalStatusCount > 0 &&
                          activeStatusIndex !== null &&
                          activeStatusIndex !== index;
                        return (
                          <Cell
                            key={entry.key || index}
                            fill={entry.color}
                            fillOpacity={isDimmed ? 0.35 : 1}
                            stroke="none"
                            strokeWidth={0}
                            cornerRadius={0}
                            style={{
                              cursor: totalStatusCount > 0 ? "pointer" : "default",
                              outline: "none",
                              transition: "fill-opacity 150ms ease",
                            }}
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip content={<AnalyticsTooltip valueSuffix=" cases" totalCount={totalStatusCount} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-3 border-t border-border/50"
                onMouseLeave={() => setActiveStatusIndex(null)}
              >
                {statusData.map((item, idx) => {
                  const StatusIcon = item.icon;
                  return (
                    <div
                      key={item.key}
                      onMouseEnter={() => {
                        if (totalStatusCount > 0) setActiveStatusIndex(idx);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap"
                    >
                      <StatusIcon
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: item.color }}
                      />
                      <span className="font-semibold text-foreground/85 text-[11px]">
                        {item.displayName}
                      </span>
                      <span
                        className="font-bold text-[11px]"
                        style={{ color: item.color }}
                      >
                        {item.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Top Doctors */}
          <Card className="lg:col-span-2 border border-emerald-500/35 hover:border-emerald-500/60 shadow-sm hover:shadow-md transition-all rounded-2xl bg-card overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                      Specialist Caseload
                    </CardTitle>
                    <p className="text-muted-foreground text-xs font-medium mt-0.5">
                      Consultations per doctor broken down by status
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Completed</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />Approved</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />Pending</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" />Rejected</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-3 flex flex-col gap-2">
              {doctorData.length === 0 ? (
                <div className="h-[200px] flex items-center justify-center text-xs font-semibold text-muted-foreground bg-muted/20 rounded-xl border border-dashed border-border">
                  No specialist caseload data recorded yet.
                </div>
              ) : (
                <div className="w-full" style={{ height: `${caseloadChartHeight}px` }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={doctorData}
                      layout="vertical"
                      barCategoryGap="16%"
                      margin={{ top: 2, right: 24, left: 0, bottom: 2 }}
                      onMouseLeave={() => setActiveDoctorIndex(null)}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                      />
                      <YAxis
                        dataKey="displayName"
                        type="category"
                        axisLine={false}
                        tickLine={false}
                        width={doctorAxisWidth}
                        tick={({ x, y, payload }) => (
                          <text
                            x={x - 6}
                            y={y}
                            dy={4}
                            textAnchor="end"
                            fill={labelColor}
                            fontSize={11.5}
                            fontWeight={600}
                          >
                            {payload.value}
                          </text>
                        )}
                      />
                      <Tooltip
                        cursor={false}
                        content={
                          <DoctorCaseloadTooltip hidden={activeDoctorIndex === null} />
                        }
                      />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        stackId="caseload"
                        barSize={18}
                        maxBarSize={18}
                        fill="#10b981"
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setActiveDoctorIndex(index)}
                        onMouseLeave={() => setActiveDoctorIndex(null)}
                      />
                      <Bar
                        dataKey="approved"
                        name="Approved"
                        stackId="caseload"
                        barSize={18}
                        maxBarSize={18}
                        fill="#3b82f6"
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setActiveDoctorIndex(index)}
                        onMouseLeave={() => setActiveDoctorIndex(null)}
                      />
                      <Bar
                        dataKey="pending"
                        name="Pending"
                        stackId="caseload"
                        barSize={18}
                        maxBarSize={18}
                        fill="#f59e0b"
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setActiveDoctorIndex(index)}
                        onMouseLeave={() => setActiveDoctorIndex(null)}
                      />
                      <Bar
                        dataKey="rejected"
                        name="Rejected"
                        stackId="caseload"
                        barSize={18}
                        maxBarSize={18}
                        fill="#ef4444"
                        radius={[0, 6, 6, 0]}
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setActiveDoctorIndex(index)}
                        onMouseLeave={() => setActiveDoctorIndex(null)}
                      >
                        <LabelList
                          dataKey="count"
                          position="right"
                          style={{
                            fill: labelColor,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
