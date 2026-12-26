import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import ClearableSearch from "@/components/ui/ClearableSearch";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import { getLeaveStatusMeta } from "@/utils/statusStyles";
import { useToast } from "@/hooks/use-toast";
import { Search, Clock, CheckCircle2, XCircle, CalendarOff, BarChart3, TrendingUp, X, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { useTheme } from "@/contexts/ThemeContext";

const STATUS_TABS = [
  { key: "all", label: "All Requests" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const LEAVE_STATUS_META = [
  { key: "approved", daysKey: "approvedDays", label: "Approved", color: "#10b981" },
  { key: "pending", daysKey: "pendingDays", label: "Pending", color: "#f59e0b" },
  { key: "rejected", daysKey: "rejectedDays", label: "Rejected", color: "#ef4444" },
];

const getDoctorChartLayout = (width) => {
  if (width < 640) {
    return { perPage: 3, barSize: 14, barGap: 2, labelMaxLen: 10, fontSize: 10 };
  }
  if (width < 1024) {
    return { perPage: 4, barSize: 20, barGap: 2, labelMaxLen: 13, fontSize: 11 };
  }
  return { perPage: 6, barSize: 24, barGap: 3, labelMaxLen: 16, fontSize: 11 };
};

const formatLeaveDays = (days) => Number((Number(days) || 0).toFixed(1));

const calcLeaveDays = (leave) => {
  if (!leave?.startDate) return 0;
  const startKey = String(leave.startDate).split("T")[0];
  const endKey = String(leave.endDate || leave.startDate).split("T")[0];
  const isFullDayRange = leave.startTime === "00:00" && leave.endTime === "23:59";
  const isSingleDay = leave.type !== "Multiple Days" && startKey === endKey;

  if (isSingleDay && !isFullDayRange) {
    return 0.5;
  }

  const start = new Date(`${startKey}T00:00:00`);
  const end = new Date(`${endKey}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
};

function DoctorShareTooltip({ active, payload, hidden = false }) {
  if (!active || hidden || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs min-w-[185px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-border/60">
        <span className="font-bold text-foreground">{row.displayName}</span>
        <span className="font-bold text-primary">
          {row.total} {row.total === 1 ? "req" : "reqs"} · {row.totalDays}d
        </span>
      </div>
      <div className="space-y-1">
        {LEAVE_STATUS_META.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
            <span className="font-bold text-foreground">
              {row[item.key] || 0} ({row[item.daysKey] || 0}d)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthlyTrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs min-w-[165px]">
      <p className="font-bold text-foreground pb-1.5 mb-1.5 border-b border-border/60">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
            Total Requests
          </span>
          <span className="font-bold text-foreground">{row.requests}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            Approved
          </span>
          <span className="font-bold text-foreground">{row.approved}</span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-border/50">
          <span className="text-muted-foreground font-medium">Days Covered</span>
          <span className="font-bold text-primary">{row.days}d</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminLeaves() {
  const { toast } = useToast();
  const { isDarkMode } = useTheme();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [doctorChartSearch, setDoctorChartSearch] = useState("");
  const [doctorChartSort, setDoctorChartSort] = useState("total");
  const [trendMonthShift, setTrendMonthShift] = useState(0);
  const [hoveredBar, setHoveredBar] = useState(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  const [search, setSearch] = useState("");
  const [viewTarget, setViewTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const chartLayout = useMemo(() => getDoctorChartLayout(viewportWidth), [viewportWidth]);

  const { data: leaves = [], isLoading } = useQuery({
    queryKey: ["admin-leaves"],
    queryFn: async () => {
      const response = await api.get("/admin/leaves");
      return response.data || [];
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, reason }) => {
      await api.patch(`/admin/leaves/${id}/status`, {
        status,
        rejectionReason: reason || "",
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-unavailability"] });
      queryClient.invalidateQueries({ queryKey: ["booked-slots"] });
      setRejectTarget(null);
      setRejectionReason("");
      toast({
        title: vars.status === "approved" ? "Leave Approved" : "Leave Rejected",
        description:
          vars.status === "approved"
            ? "Doctor unavailability confirmed and active for patient slot blocking."
            : "Leave request has been marked as rejected.",
      });
    },
    onError: (err) => {
      toast({
        title: "Action Failed",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const counts = useMemo(() => {
    return leaves.reduce(
      (acc, l) => {
        const s = l.status || "approved";
        acc.all += 1;
        acc[s] = (acc[s] || 0) + 1;
        return acc;
      },
      { all: 0, pending: 0, approved: 0, rejected: 0 }
    );
  }, [leaves]);

  const doctorLeaveStats = useMemo(() => {
    const map = new Map();
    for (const leave of leaves) {
      const docId = leave.doctorId?._id || "unknown";
      const rawName = leave.doctorId?.userId?.fullName || "Doctor";
      const displayName = rawName.startsWith("Dr.") ? rawName : `Dr. ${rawName}`;
      const status = leave.status || "approved";
      const days = calcLeaveDays(leave);

      if (!map.has(docId)) {
        map.set(docId, {
          doctorId: docId,
          displayName,
          specialization: leave.doctorId?.specialization || "",
          total: 0,
          approved: 0,
          pending: 0,
          rejected: 0,
          totalDays: 0,
          approvedDays: 0,
          pendingDays: 0,
          rejectedDays: 0,
        });
      }
      const entry = map.get(docId);
      entry.total += 1;
      entry[status] = (entry[status] || 0) + 1;
      const daysKey = `${status}Days`;
      entry[daysKey] = formatLeaveDays((entry[daysKey] || 0) + days);
      if (status === "approved") {
        entry.totalDays = formatLeaveDays(entry.totalDays + days);
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.total - a.total || b.totalDays - a.totalDays || a.displayName.localeCompare(b.displayName)
    );
  }, [leaves]);

  const filteredDoctorStats = useMemo(() => {
    const q = doctorChartSearch.trim().toLowerCase();
    const list = q
      ? doctorLeaveStats.filter(
          (doc) =>
            doc.displayName.toLowerCase().includes(q) ||
            doc.specialization.toLowerCase().includes(q)
        )
      : [...doctorLeaveStats];

    list.sort((a, b) => {
      if (doctorChartSort === "name") return a.displayName.localeCompare(b.displayName);
      if (doctorChartSort === "totalDays") {
        return b.totalDays - a.totalDays || b.total - a.total || a.displayName.localeCompare(b.displayName);
      }
      return b.total - a.total || b.totalDays - a.totalDays || a.displayName.localeCompare(b.displayName);
    });
    return list;
  }, [doctorLeaveStats, doctorChartSearch, doctorChartSort]);

  const {
    page: docPage,
    setPage: setDocPage,
    pageSize: docPageSize,
    setPageSize: setDocPageSize,
    totalItems: docTotalItems,
    totalPages: docTotalPages,
    paginatedItems: paginatedDoctorStats,
    resetPage: resetDocPage,
  } = usePagination(filteredDoctorStats, chartLayout.perPage);

  useEffect(() => {
    if (docPageSize !== chartLayout.perPage) {
      setDocPageSize(chartLayout.perPage);
    }
  }, [chartLayout.perPage, docPageSize, setDocPageSize]);

  const monthlyLeaveTrend = useMemo(() => {
    const monthBuckets = new Map();
    const now = new Date();
    // Rolling 3-month window ending current month (shifts by 3 months on < / >)
    for (let offset = -2 + trendMonthShift; offset <= 0 + trendMonthShift; offset += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      monthBuckets.set(key, { key, label, requests: 0, approved: 0, days: 0 });
    }

    for (const leave of leaves) {
      if (!leave?.startDate) continue;
      const d = new Date(`${String(leave.startDate).split("T")[0]}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!monthBuckets.has(key)) continue;
      const bucket = monthBuckets.get(key);
      const st = leave.status || "approved";
      bucket.requests += 1;
      if (st === "approved") {
        bucket.approved += 1;
        bucket.days = formatLeaveDays(bucket.days + calcLeaveDays(leave));
      }
    }

    return Array.from(monthBuckets.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [leaves, trendMonthShift]);

  const trendRangeLabel = useMemo(() => {
    if (!monthlyLeaveTrend.length) return "";
    if (monthlyLeaveTrend.length === 1) return monthlyLeaveTrend[0].label;
    return `${monthlyLeaveTrend[0].label} – ${monthlyLeaveTrend[monthlyLeaveTrend.length - 1].label}`;
  }, [monthlyLeaveTrend]);

  const hasOlderLeaves = useMemo(() => {
    if (!monthlyLeaveTrend.length) return false;
    const earliestDisplayedKey = monthlyLeaveTrend[0].key;
    return leaves.some((leave) => {
      if (!leave?.startDate) return false;
      const key = String(leave.startDate).slice(0, 7);
      return key < earliestDisplayedKey;
    });
  }, [leaves, monthlyLeaveTrend]);

  const gridColor = isDarkMode ? "rgba(148, 163, 184, 0.14)" : "#e2e8f0";
  const labelColor = isDarkMode ? "#94a3b8" : "#64748b";
  const docStartIndex = docTotalItems === 0 ? 0 : (docPage - 1) * docPageSize + 1;
  const docEndIndex = Math.min(docTotalItems, docPage * docPageSize);

  const selectedDoctorName = useMemo(() => {
    if (!doctorFilter) return "";
    return doctorLeaveStats.find((d) => d.doctorId === doctorFilter)?.displayName || "";
  }, [doctorFilter, doctorLeaveStats]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves
      .filter((l) => {
        const st = l.status || "approved";
        if (statusFilter !== "all" && st !== statusFilter) return false;
        if (doctorFilter && (l.doctorId?._id || "unknown") !== doctorFilter) return false;
        if (!q) return true;
        const docName = l.doctorId?.userId?.fullName?.toLowerCase() || "";
        const docEmail = l.doctorId?.userId?.email?.toLowerCase() || "";
        const spec = l.doctorId?.specialization?.toLowerCase() || "";
        const reason = (l.reason || "").toLowerCase();
        return docName.includes(q) || docEmail.includes(q) || spec.includes(q) || reason.includes(q);
      })
      .sort((a, b) => {
        const aPending = (a.status || "approved") === "pending" ? 0 : 1;
        const bPending = (b.status || "approved") === "pending" ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
      });
  }, [leaves, statusFilter, doctorFilter, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedLeaves,
  } = usePagination(filteredLeaves, 10);

  return (
    <DashboardLayout role="admin">
      <div className="space-y-5">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Doctor Leave Requests
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-1">
              Review, confirm, or reject doctor unavailability and leave schedules.
            </p>
          </div>

          <ClearableSearch
            value={search}
            onChange={setSearch}
            placeholder="Search doctor name, email, or reason..."
            leftIcon={Search}
            className="w-full md:w-72"
            inputClassName="h-10 rounded-xl border-border bg-card text-sm"
          />
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card text-muted-foreground border-border hover:bg-primary/8 hover:text-primary hover:border-primary/30"
                  }`}
                >
                  {tab.label} ({counts[tab.key] || 0})
                </button>
              );
            })}
          </div>

          {doctorFilter && (
            <button
              type="button"
              onClick={() => setDoctorFilter("")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15 transition-colors"
            >
              Filtered: {selectedDoctorName}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="max-h-[540px] overflow-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-sm border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Doctor</th>
                  <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Leave Type</th>
                  <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Dates &amp; Hours</th>
                  <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground text-xs font-bold uppercase tracking-wider">
                      Loading Leave Requests...
                    </td>
                  </tr>
                ) : paginatedLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      <CalendarOff className="w-10 h-10 mx-auto mb-2 opacity-40" />
                      <p className="text-sm font-semibold text-foreground">No Matching Leave Requests</p>
                    </td>
                  </tr>
                ) : (
                  paginatedLeaves.map((leave) => {
                    const effectiveStatus = leave.status || "approved";
                    const statusMeta = getLeaveStatusMeta(effectiveStatus);
                    const isFullDay = leave.startTime === "00:00" && leave.endTime === "23:59";
                    const typeLabel =
                      leave.type === "Multiple Days"
                        ? "Multi-Day Leave"
                        : isFullDay
                          ? "Full Day Leave"
                          : "Half Day (0.5d)";

                    return (
                      <tr key={leave._id} className="hover:bg-muted/35 transition-colors">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="min-w-0">
                            <p className="font-bold text-foreground text-sm">
                              Dr. {leave.doctorId?.userId?.fullName || "Doctor"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {leave.doctorId?.userId?.email?.toLowerCase() || leave.doctorId?.specialization || ""}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Badge variant="secondary" className="bg-primary/5 text-primary border-none font-semibold text-xs">
                            {typeLabel}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="space-y-0.5 leading-tight">
                            {leave.type === "Multiple Days" ? (
                              <>
                                <p className="font-semibold text-foreground text-sm">
                                  {formatDate(leave.startDate)}{" "}
                                  <span className="text-muted-foreground font-medium">to</span>
                                </p>
                                <p className="font-semibold text-foreground text-sm">
                                  {formatDate(leave.endDate)}
                                </p>
                              </>
                            ) : (
                              <p className="font-semibold text-foreground text-sm">
                                {formatDate(leave.startDate)}
                              </p>
                            )}
                            {!isFullDay && (
                              <p className="text-xs text-muted-foreground inline-flex items-center gap-1 pt-0.5">
                                <Clock className="w-3 h-3" /> {leave.startTime} – {leave.endTime}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={statusMeta.className}>{statusMeta.label}</span>
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              title="View Leave Details"
                              aria-label="View Leave Details"
                              onClick={() => setViewTarget(leave)}
                              className="h-8 w-8 rounded-lg"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                            {effectiveStatus === "pending" && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={reviewMutation.isPending}
                                  onClick={() =>
                                    reviewMutation.mutate({ id: leave._id, status: "approved" })
                                  }
                                  className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={reviewMutation.isPending}
                                  onClick={() => {
                                    setRejectTarget(leave);
                                    setRejectionReason("");
                                  }}
                                  className="h-8 px-3 rounded-lg text-xs font-semibold gap-1"
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="leave requests"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Hospital Standard Grouped Bar Chart: Scalable Search + Top/Paginated per Doctor */}
          <Card className="lg:col-span-7 border border-emerald-500/35 hover:border-emerald-500/60 shadow-sm hover:shadow-md transition-all rounded-2xl bg-card overflow-hidden flex flex-col">
            <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base font-bold text-foreground">
                        Total Leaves per Doctor
                      </CardTitle>
                      <Badge variant="secondary" className="text-[11px] font-semibold px-2 py-0.5">
                        {doctorLeaveStats.length} {doctorLeaveStats.length === 1 ? "Doctor" : "Doctors"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">
                      Showing {chartLayout.perPage} doctors per view — click any bar to filter requests above
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#146D69] shrink-0" />
                    Requests
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 shrink-0" />
                    Approved Days Off
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <ClearableSearch
                  value={doctorChartSearch}
                  onChange={(val) => {
                    setDoctorChartSearch(val);
                    resetDocPage();
                  }}
                  placeholder="Find doctor in chart..."
                  leftIcon={Search}
                  className="w-full sm:w-56"
                  inputClassName="h-8 rounded-lg border-border bg-muted/30 text-xs"
                />

                <div className="inline-flex items-center rounded-lg border border-border bg-muted/30 p-0.5 self-start sm:self-auto">
                  {[
                    { key: "total", label: "Most Leaves" },
                    { key: "totalDays", label: "Most Days" },
                    { key: "name", label: "A–Z" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setDoctorChartSort(opt.key);
                        resetDocPage();
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        doctorChartSort === opt.key
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5 pt-4 flex-1 flex flex-col justify-between min-h-[290px]">
              {isLoading ? (
                <div className="h-[225px] flex items-center justify-center text-xs font-semibold text-muted-foreground">
                  Loading doctor leave analytics...
                </div>
              ) : paginatedDoctorStats.length === 0 ? (
                <div className="h-[225px] flex items-center justify-center text-xs font-semibold text-muted-foreground bg-muted/20 rounded-xl border border-dashed border-border">
                  {doctorLeaveStats.length === 0
                    ? "No doctor leave records submitted yet."
                    : "No matching doctors found for your search."}
                </div>
              ) : (
                <div className="h-[225px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={paginatedDoctorStats}
                      barSize={chartLayout.barSize}
                      barGap={chartLayout.barGap}
                      barCategoryGap="24%"
                      margin={{ top: 18, right: 12, left: -14, bottom: 4 }}
                      onMouseLeave={() => setHoveredBar(null)}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                      <XAxis
                        dataKey="displayName"
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        tickFormatter={(val) =>
                          val && val.length > chartLayout.labelMaxLen
                            ? `${val.slice(0, chartLayout.labelMaxLen - 1)}…`
                            : val
                        }
                        tick={{ fill: labelColor, fontSize: chartLayout.fontSize, fontWeight: 600 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => formatLeaveDays(val)}
                        tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                      />
                      <Tooltip
                        cursor={false}
                        content={<DoctorShareTooltip hidden={hoveredBar === null} />}
                      />
                      <Bar
                        dataKey="total"
                        name="Leave Requests"
                        fill="#146D69"
                        barSize={chartLayout.barSize}
                        radius={[6, 6, 0, 0]}
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setHoveredBar({ index, key: "total" })}
                        onMouseLeave={() => setHoveredBar(null)}
                        onClick={(entry) => {
                          if (!entry?.doctorId) return;
                          setDoctorFilter((prev) => (prev === entry.doctorId ? "" : entry.doctorId));
                        }}
                      >
                        {paginatedDoctorStats.map((doc, idx) => {
                          const isDimmed =
                            hoveredBar !== null &&
                            !(hoveredBar.index === idx && hoveredBar.key === "total");
                          return (
                            <Cell
                              key={`req-${doc.doctorId}`}
                              fill="#146D69"
                              fillOpacity={isDimmed ? 0.4 : 1}
                              style={{ transition: "fill-opacity 150ms ease", outline: "none" }}
                            />
                          );
                        })}
                        <LabelList
                          dataKey="total"
                          position="top"
                          style={{ fill: labelColor, fontSize: 11, fontWeight: 700 }}
                        />
                      </Bar>
                      <Bar
                        dataKey="totalDays"
                        name="Days Off"
                        fill="#3b82f6"
                        barSize={chartLayout.barSize}
                        radius={[6, 6, 0, 0]}
                        style={{ cursor: "pointer" }}
                        onMouseEnter={(_, index) => setHoveredBar({ index, key: "totalDays" })}
                        onMouseLeave={() => setHoveredBar(null)}
                        onClick={(entry) => {
                          if (!entry?.doctorId) return;
                          setDoctorFilter((prev) => (prev === entry.doctorId ? "" : entry.doctorId));
                        }}
                      >
                        {paginatedDoctorStats.map((doc, idx) => {
                          const isDimmed =
                            hoveredBar !== null &&
                            !(hoveredBar.index === idx && hoveredBar.key === "totalDays");
                          return (
                            <Cell
                              key={`days-${doc.doctorId}`}
                              fill="#3b82f6"
                              fillOpacity={isDimmed ? 0.4 : 1}
                              style={{ transition: "fill-opacity 150ms ease", outline: "none" }}
                            />
                          );
                        })}
                        <LabelList
                          dataKey="totalDays"
                          position="top"
                          formatter={(val) => `${formatLeaveDays(val)}d`}
                          style={{ fill: labelColor, fontSize: 11, fontWeight: 700 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {docTotalItems > 0 && (
                <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-border/50 text-xs text-muted-foreground">
                  <span className="font-medium">
                    Showing {docStartIndex}–{docEndIndex} of {docTotalItems}{" "}
                    {docTotalItems === 1 ? "doctor" : "doctors"}
                  </span>
                  {docTotalPages > 1 && (
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={docPage <= 1}
                        onClick={() => setDocPage((p) => Math.max(1, p - 1))}
                        className="h-7 px-2 rounded-lg text-xs"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Button>
                      <span className="px-1.5 font-semibold text-foreground">
                        {docPage} / {docTotalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={docPage >= docTotalPages}
                        onClick={() => setDocPage((p) => Math.min(docTotalPages, p + 1))}
                        className="h-7 px-2 rounded-lg text-xs"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Monthly Leave Trend Area Chart */}
          <Card className="lg:col-span-5 border border-blue-500/35 hover:border-blue-500/60 shadow-sm hover:shadow-md transition-all rounded-2xl bg-card overflow-hidden">
            <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold text-foreground">
                      Monthly Leave Trend
                    </CardTitle>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">
                      Scheduled vs approved leaves by month
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                    Requests
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    Approved
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {trendRangeLabel}
                </span>
                <div className="inline-flex items-center gap-1.5">
                  {trendMonthShift !== 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setTrendMonthShift(0)}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-primary hover:bg-primary/10"
                    >
                      Last 3 Months
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasOlderLeaves}
                    onClick={() => setTrendMonthShift((s) => s - 3)}
                    title={hasOlderLeaves ? "View previous 3 months" : "No older leave data"}
                    className="h-7 px-2 rounded-lg text-xs"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={trendMonthShift >= 0}
                    onClick={() => setTrendMonthShift((s) => Math.min(0, s + 3))}
                    title={trendMonthShift >= 0 ? "Cannot view future months" : "View next 3 months"}
                    className="h-7 px-2 rounded-lg text-xs"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5 pt-4 min-h-[290px]">
              <div className="h-[245px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyLeaveTrend}
                    margin={{ top: 12, right: 14, left: -16, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="monthlyReqGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="monthlyAppGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                    />
                    <Tooltip content={<MonthlyTrendTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="requests"
                      name="Total Requests"
                      stroke="#3b82f6"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#monthlyReqGrad)"
                      dot={{
                        r: 3.5,
                        fill: "#3b82f6",
                        strokeWidth: 2,
                        stroke: isDarkMode ? "#0f172a" : "#ffffff",
                      }}
                      activeDot={{ r: 5.5, strokeWidth: 2, stroke: "#ffffff" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="approved"
                      name="Approved"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#monthlyAppGrad)"
                      dot={{
                        r: 3.5,
                        fill: "#10b981",
                        strokeWidth: 2,
                        stroke: isDarkMode ? "#0f172a" : "#ffffff",
                      }}
                      activeDot={{ r: 5.5, strokeWidth: 2, stroke: "#ffffff" }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={Boolean(viewTarget)} onOpenChange={(v) => !v && setViewTarget(null)}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[85vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl">
          <DialogHeader className="shrink-0 pl-5 sm:pl-6 pr-14 py-4 border-b border-border bg-card">
            <DialogTitle>Leave Request Details</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Submitted by{" "}
              <span className="font-semibold text-foreground">
                Dr. {viewTarget?.doctorId?.userId?.fullName || "Doctor"}
              </span>
              {viewTarget?.doctorId?.specialization ? ` · ${viewTarget.doctorId.specialization}` : ""}
            </DialogDescription>
          </DialogHeader>
          {viewTarget && (() => {
            const viewStatus = viewTarget.status || "approved";
            const viewStatusMeta = getLeaveStatusMeta(viewStatus);
            const viewFullDay = viewTarget.startTime === "00:00" && viewTarget.endTime === "23:59";
            const viewDays = calcLeaveDays(viewTarget);
            const viewTypeLabel =
              viewTarget.type === "Multiple Days"
                ? "Multi-Day Leave"
                : viewFullDay
                  ? "Full Day Leave"
                  : "Half Day (0.5d)";
            return (
              <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-muted/30 border border-border/70 text-xs">
                  <div>
                    <p className="text-muted-foreground font-medium">Leave Type</p>
                    <p className="font-bold text-foreground mt-0.5">{viewTypeLabel}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground font-medium">Status</p>
                    <div className="mt-1">
                      <span className={viewStatusMeta.className}>{viewStatusMeta.label}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-muted-foreground font-medium">Dates</p>
                    {viewTarget.type === "Multiple Days" ? (
                      <div className="mt-0.5 space-y-0.5">
                        <p className="font-semibold text-foreground text-sm">
                          {formatDate(viewTarget.startDate)}{" "}
                          <span className="text-muted-foreground font-medium">to</span>
                        </p>
                        <p className="font-semibold text-foreground text-sm">{formatDate(viewTarget.endDate)}</p>
                      </div>
                    ) : (
                      <p className="font-semibold text-foreground text-sm mt-0.5">{formatDate(viewTarget.startDate)}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-muted-foreground font-medium">Hours &amp; Duration</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {viewFullDay
                        ? `${viewDays} ${viewDays === 1 ? "Day" : "Days"} (Full Day)`
                        : `${viewTarget.startTime} – ${viewTarget.endTime} (${viewDays}d)`}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Reason for Leave
                  </p>
                  <div className="p-3.5 rounded-xl bg-muted/25 border border-border/70 text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed max-h-56 overflow-y-auto">
                    {viewTarget.reason?.trim() ? viewTarget.reason : "No reason provided."}
                  </div>
                </div>

                {viewStatus === "rejected" && viewTarget.rejectionReason && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                      Rejection Note
                    </p>
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-300 whitespace-pre-wrap break-words">
                      {viewTarget.rejectionReason}
                    </div>
                  </div>
                )}

                <DialogFooter className="gap-2 pt-2">
                  {viewStatus === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={reviewMutation.isPending}
                        onClick={() => {
                          const id = viewTarget._id;
                          setViewTarget(null);
                          reviewMutation.mutate({ id, status: "approved" });
                        }}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={reviewMutation.isPending}
                        onClick={() => {
                          const target = viewTarget;
                          setViewTarget(null);
                          setRejectTarget(target);
                          setRejectionReason("");
                        }}
                        className="text-xs font-semibold gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </>
                  )}
                  <Button type="button" size="sm" variant="outline" onClick={() => setViewTarget(null)}>
                    Close
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rejectTarget)} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Provide an optional note for Dr.{" "}
              <span className="font-semibold text-foreground">
                {rejectTarget?.doctorId?.userId?.fullName || "Doctor"}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Optional reason or alternate coverage instruction..."
              className="min-h-[90px] rounded-xl text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={reviewMutation.isPending}
              onClick={() =>
                rejectTarget &&
                reviewMutation.mutate({
                  id: rejectTarget._id,
                  status: "rejected",
                  reason: rejectionReason,
                })
              }
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
