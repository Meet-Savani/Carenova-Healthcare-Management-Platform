import { useState, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Clock,
  Trash2,
  Pencil,
  Sun,
  CalendarDays,
  Hourglass,
  Send,
  X,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import DatePickerInput from "@/components/ui/DatePickerInput";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import { getLeaveStatusMeta } from "@/utils/statusStyles";

const toIsoDateInput = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
};

export default function DoctorUnavailability() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const formRef = useRef(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [mode, setMode] = useState("full-day"); // 'full-day' | 'time-block' | 'multi-day'
  const [selectionPhase, setSelectionPhase] = useState("start");
  const [formData, setFormData] = useState({
    startDate: "",
    endDate: "",
    startTime: "00:00",
    endTime: "23:59",
    reason: "",
  });

  const timeOptions = [
    "09:00", "09:30", "10:00", "10:30",
    "11:00", "11:30", "12:00", "12:30",
    "13:00", "13:30", "14:00", "14:30",
    "15:00", "15:30", "16:00", "16:30",
    "17:00", "17:30", "18:00", "18:30",
    "19:00", "19:30", "20:00",
  ];

  const resetForm = (nextMode = mode) => {
    setEditingId(null);
    setSelectionPhase("start");
    setFormData({
      startDate: "",
      endDate: "",
      startTime: nextMode === "time-block" ? "" : "00:00",
      endTime: nextMode === "time-block" ? "" : "23:59",
      reason: "",
    });
  };

  const handleTimeClick = (t) => {
    if (selectionPhase === "start" || !formData.startTime) {
      setFormData({ ...formData, startTime: t, endTime: "" });
      setSelectionPhase("end");
    } else if (t <= formData.startTime) {
      setFormData({ ...formData, startTime: t, endTime: "" });
      setSelectionPhase("end");
    } else {
      setFormData({ ...formData, endTime: t });
      setSelectionPhase("start");
    }
  };

  const { data: unavailabilities, isLoading: unavailLoading } = useQuery({
    queryKey: ["doctor-unavailability"],
    queryFn: async () => {
      const response = await api.get("/appointments/doctor/unavailability");
      return response.data || [];
    },
  });

  const {
    page: leavePage,
    setPage: setLeavePage,
    totalItems: leaveTotalItems,
    totalPages: leaveTotalPages,
    paginatedItems: paginatedUnavailabilities,
  } = usePagination(unavailabilities || [], 8);

  const { data: hospitalTimingsData } = useQuery({
    queryKey: ["hospital-timings"],
    queryFn: async () => {
      const response = await api.get("/admin/hospital-timing");
      return response.data || {};
    },
  });

  const { data: selectedDayTiming } = useQuery({
    queryKey: ["hospital-timing-effective", formData.startDate],
    queryFn: async () => {
      const response = await api.get(`/admin/hospital-timing/effective?date=${formData.startDate}`);
      return response.data || null;
    },
    enabled: Boolean(formData.startDate),
  });

  const isHospitalClosedDate = (day) => {
    if (!(day instanceof Date) || Number.isNaN(day.getTime())) return false;
    // Sundays are always closed for OPD
    if (day.getDay() === 0) return true;

    const overrides = hospitalTimingsData?.overrides || [];
    const y = day.getFullYear();
    const m = String(day.getMonth() + 1).padStart(2, "0");
    const d = String(day.getDate()).padStart(2, "0");
    const iso = `${y}-${m}-${d}`;

    return overrides.some((ov) => {
      if (!ov.isClosed) return false;
      const startIso = toIsoDateInput(ov.startDate);
      const endIso = toIsoDateInput(ov.endDate || ov.startDate);
      return startIso && endIso && iso >= startIso && iso <= endIso;
    });
  };

  const filteredTimeOptions = selectedDayTiming && !selectedDayTiming.isClosed
    ? timeOptions.filter((t) => {
        if (selectedDayTiming.openTime && t < selectedDayTiming.openTime) return false;
        if (selectedDayTiming.closeTime && t > selectedDayTiming.closeTime) return false;
        return true;
      })
    : timeOptions;

  const setMutation = useMutation({
    mutationFn: async (data) => {
      await api.post("/appointments/doctor/unavailability", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doctor-unavailability"] });
      queryClient.invalidateQueries({ queryKey: ["admin-leaves"] });
      toast({
        title: "Leave Sent to Admin",
        description: "Your unavailability details have been submitted for Admin confirmation/approval.",
      });
      resetForm(mode);
    },
    onError: (err) => {
      toast({
        title: "Failed to Submit",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      await api.put(`/appointments/doctor/unavailability/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doctor-unavailability"] });
      queryClient.invalidateQueries({ queryKey: ["admin-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["booked-slots"] });
      toast({
        title: "Leave Updated & Sent for Approval",
        description: "Updated leave details were sent to the Admin panel for confirmation.",
      });
      resetForm(mode);
    },
    onError: (err) => {
      toast({
        title: "Failed to Update",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/appointments/doctor/unavailability/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doctor-unavailability"] });
      queryClient.invalidateQueries({ queryKey: ["admin-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["booked-slots"] });
      if (editingId && deleteTarget?._id === editingId) {
        resetForm(mode);
      }
      toast({
        title: "Leave Removed",
        description: "Your schedule has been cleared for that period.",
      });
    },
  });

  const handleStartEdit = (u) => {
    const isMulti = u.type === "Multiple Days";
    const isFullDay = !isMulti && u.startTime === "00:00" && u.endTime === "23:59";
    const nextMode = isMulti ? "multi-day" : isFullDay ? "full-day" : "time-block";

    setEditingId(u._id);
    setMode(nextMode);
    setSelectionPhase("start");
    setFormData({
      startDate: toIsoDateInput(u.startDate),
      endDate: toIsoDateInput(u.endDate || u.startDate),
      startTime: u.startTime || "00:00",
      endTime: u.endTime || "23:59",
      reason: u.reason || "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = () => {
    const payload =
      mode === "full-day"
        ? {
            type: "Within a Day",
            startDate: formData.startDate,
            endDate: formData.startDate,
            startTime: "00:00",
            endTime: "23:59",
            reason: formData.reason,
          }
        : mode === "time-block"
          ? {
              type: "Within a Day",
              startDate: formData.startDate,
              endDate: formData.startDate,
              startTime: formData.startTime,
              endTime: formData.endTime,
              reason: formData.reason,
            }
          : {
              type: "Multiple Days",
              startDate: formData.startDate,
              endDate: formData.endDate,
              startTime: "00:00",
              endTime: "23:59",
              reason: formData.reason,
            };

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      setMutation.mutate(payload);
    }
  };

  const isFormValid = () => {
    if (mode === "full-day") return !!formData.startDate;
    if (mode === "time-block") return !!formData.startDate && !!formData.startTime && !!formData.endTime;
    if (mode === "multi-day") return !!formData.startDate && !!formData.endDate;
    return false;
  };

  const today = new Date().toISOString().split("T")[0];
  const isSubmitting = setMutation.isPending || updateMutation.isPending;

  return (
    <DashboardLayout role="doctor">
      <div className="space-y-6">
        <header>
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
          >
            Leave &amp; Schedule
          </motion.h1>
          <p className="text-sm text-muted-foreground font-medium mt-1">
            Add or edit your unavailable dates and submit them to Admin for confirmation and approval.
          </p>
        </header>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div ref={formRef} className="xl:col-span-8 flex flex-col gap-5 scroll-mt-4">
            {/* Mode Selectors */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  setMode("full-day");
                  setFormData((prev) => ({ ...prev, startTime: "00:00", endTime: "23:59" }));
                }}
                className={cn(
                  "p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 text-left flex flex-col items-start gap-2.5 sm:gap-3 hover:shadow-md",
                  mode === "full-day"
                    ? "bg-primary text-white border-primary shadow-primary/20"
                    : "bg-card border-border hover:border-primary/50"
                )}
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", mode === "full-day" ? "bg-white/20" : "bg-primary/10 text-primary")}>
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Full Day Off</h3>
                  <p className={cn("text-xs font-medium mt-0.5 opacity-85", mode === "full-day" ? "text-white" : "text-muted-foreground")}>
                    Take whole day leave
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("time-block");
                  setFormData((prev) => ({
                    ...prev,
                    startTime: prev.startTime === "00:00" ? "" : prev.startTime,
                    endTime: prev.endTime === "23:59" ? "" : prev.endTime,
                  }));
                  setSelectionPhase("start");
                }}
                className={cn(
                  "p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 text-left flex flex-col items-start gap-2.5 sm:gap-3 hover:shadow-md",
                  mode === "time-block"
                    ? "bg-primary text-white border-primary shadow-primary/20"
                    : "bg-card border-border hover:border-primary/50"
                )}
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", mode === "time-block" ? "bg-white/20" : "bg-primary/10 text-primary")}>
                  <Hourglass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Specific Hours</h3>
                  <p className={cn("text-xs font-medium mt-0.5 opacity-85", mode === "time-block" ? "text-white" : "text-muted-foreground")}>
                    Block a few hours (0.5 day)
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("multi-day");
                  setFormData((prev) => ({ ...prev, startTime: "00:00", endTime: "23:59" }));
                }}
                className={cn(
                  "col-span-2 md:col-span-1 p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 text-left flex flex-col items-start gap-2.5 sm:gap-3 hover:shadow-md",
                  mode === "multi-day"
                    ? "bg-primary text-white border-primary shadow-primary/20"
                    : "bg-card border-border hover:border-primary/50"
                )}
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", mode === "multi-day" ? "bg-white/20" : "bg-primary/10 text-primary")}>
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Multi-Day Trip</h3>
                  <p className={cn("text-xs font-medium mt-0.5 opacity-85", mode === "multi-day" ? "text-white" : "text-muted-foreground")}>
                    Long term leave
                  </p>
                </div>
              </button>
            </div>

            <Card className="border border-border shadow-sm rounded-2xl overflow-hidden bg-card">
              <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-bold text-foreground">
                    {editingId ? "Edit Leave Request" : "Configure Leave Details"}
                  </CardTitle>
                  {editingId && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                      Saving changes will re-submit this leave to the Admin panel for approval.
                    </p>
                  )}
                </div>
                {editingId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => resetForm(mode)}
                    className="h-8 px-3 rounded-lg text-xs font-semibold gap-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" /> Cancel Edit
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {mode === "multi-day" ? "Leave Starts On" : "Select Date"}
                    </Label>
                    <DatePickerInput
                      min={today}
                      value={formData.startDate}
                      isDateDisabled={isHospitalClosedDate}
                      onChange={(nextStart) =>
                        setFormData((prev) => ({
                          ...prev,
                          startDate: nextStart,
                          endDate: prev.endDate && nextStart > prev.endDate ? nextStart : prev.endDate,
                        }))
                      }
                      placeholder="Select date"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Sundays and hospital-declared holidays are disabled.
                    </p>
                  </div>

                  {mode === "multi-day" && (
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Leave Ends On
                      </Label>
                      <DatePickerInput
                        min={formData.startDate || today}
                        value={formData.endDate}
                        isDateDisabled={isHospitalClosedDate}
                        onChange={(nextEnd) =>
                          setFormData((prev) => ({ ...prev, endDate: nextEnd }))
                        }
                        placeholder="Select end date"
                      />
                    </div>
                  )}

                  {mode === "time-block" && (
                    <div className="col-span-1 md:col-span-2 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          {selectionPhase === "start" || !formData.startTime
                            ? "Step 1: Select Start Time"
                            : !formData.endTime
                              ? "Step 2: Select End Time"
                              : "Time Range Selected"}
                        </Label>
                        {(formData.startTime || formData.endTime) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs uppercase font-semibold text-muted-foreground hover:text-red-500"
                            onClick={() => {
                              setFormData({ ...formData, startTime: "", endTime: "" });
                              setSelectionPhase("start");
                            }}
                          >
                            Reset
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2 max-h-[200px] overflow-y-auto p-3 border border-muted bg-muted/10 rounded-2xl custom-scrollbar">
                        {filteredTimeOptions.map((t) => {
                          const isStart = formData.startTime === t;
                          const isEnd = formData.endTime === t;
                          const isBetween =
                            formData.startTime &&
                            formData.endTime &&
                            t > formData.startTime &&
                            t < formData.endTime;
                          const isPastStart =
                            formData.startTime &&
                            t <= formData.startTime &&
                            selectionPhase === "end";

                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => handleTimeClick(t)}
                              className={cn(
                                "h-10 rounded-xl font-bold text-xs transition-all duration-150 border select-none",
                                isStart || isEnd
                                  ? "bg-primary text-white border-primary shadow-md shadow-primary/25"
                                  : isBetween
                                    ? "bg-primary/20 text-primary border-primary/20"
                                    : isPastStart
                                      ? "bg-muted text-muted-foreground border-transparent opacity-50 cursor-not-allowed"
                                      : "bg-card text-foreground border-border hover:border-primary/50 hover:bg-primary/5"
                              )}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>

                      {formData.startTime && formData.endTime && (
                        <div className="flex items-center justify-center p-2.5 bg-primary/10 rounded-xl border border-primary/20 mt-3">
                          <p className="text-xs font-semibold text-primary">
                            Selected Block: <span className="text-foreground mx-1.5">{formData.startTime}</span> to{" "}
                            <span className="text-foreground mx-1.5">{formData.endTime}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="col-span-1 md:col-span-2 space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Leave Reason / Approval Note (Optional)
                    </Label>
                    <Textarea
                      value={formData.reason}
                      onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                      placeholder="e.g., Medical conference, personal leave, or surgery schedule..."
                      className="rounded-xl bg-muted/30 border-border min-h-[76px] text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap justify-end gap-2.5">
                  {editingId && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => resetForm(mode)}
                      className="px-5 h-10 rounded-xl font-semibold text-sm"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting || !isFormValid()}
                    className="w-full md:w-auto px-6 h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm shadow-md transition-all gap-2"
                  >
                    <Send className="w-4 h-4" />
                    {isSubmitting
                      ? "Submitting..."
                      : editingId
                        ? "Update & Resubmit for Approval"
                        : "Submit for Admin Approval"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="xl:col-span-4 space-y-5">
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm h-full max-h-[680px] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground">Leave Requests</h2>
                <Badge className="bg-primary/10 text-primary border-none font-semibold px-2.5 py-0.5 text-xs">
                  {unavailabilities?.length || 0} Records
                </Badge>
              </div>

              <div className="space-y-3 overflow-y-auto pr-1 custom-scrollbar flex-1 pb-2">
                {unavailLoading && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <HeartbeatLoader />
                  </div>
                )}
                {!unavailLoading && paginatedUnavailabilities.map((u) => {
                  const statusMeta = getLeaveStatusMeta(u.status || "approved");
                  const isEditingThis = editingId === u._id;
                  return (
                    <div
                      key={u._id}
                      className={cn(
                        "p-3.5 rounded-xl border transition-all duration-200 flex items-start justify-between gap-2",
                        isEditingThis
                          ? "bg-primary/5 border-primary/40"
                          : "bg-muted/30 border-border hover:bg-muted/50 hover:border-primary/25"
                      )}
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={statusMeta.className}>{statusMeta.label}</span>
                        </div>

                        {u.type === "Multiple Days" ? (
                          <div className="space-y-0.5 leading-tight">
                            <p className="font-semibold text-foreground text-sm tracking-tight">
                              {formatDate(u.startDate)}{" "}
                              <span className="text-muted-foreground font-medium">to</span>
                            </p>
                            <p className="font-semibold text-foreground text-sm tracking-tight">{formatDate(u.endDate)}</p>
                          </div>
                        ) : (
                          <p className="font-semibold text-foreground text-sm tracking-tight">
                            {formatDate(u.startDate)}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className="text-[10px] font-bold uppercase bg-background rounded-md">
                            {u.type === "Multiple Days"
                              ? "Multi-Day Leave"
                              : u.startTime === "00:00" && u.endTime === "23:59"
                                ? "Full Day Leave"
                                : "Half Day (0.5d)"}
                          </Badge>
                          {!(u.startTime === "00:00" && u.endTime === "23:59") && (
                            <Badge variant="secondary" className="text-[10px] font-semibold text-primary bg-primary/5 border-none rounded-md flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" /> {u.startTime} to {u.endTime}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="View full leave details"
                          aria-label="View full leave details"
                          className="rounded-xl h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 border border-transparent hover:border-primary/20"
                          onClick={() => setViewTarget(u)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Edit leave details"
                          className="rounded-xl h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 border border-transparent hover:border-primary/20"
                          onClick={() => handleStartEdit(u)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Cancel leave"
                          className="rounded-xl h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 border border-transparent hover:border-red-500/20"
                          disabled={deleteMutation.isPending}
                          onClick={() => setDeleteTarget(u)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {!unavailLoading && leaveTotalItems === 0 && (
                  <div className="text-center py-12 grayscale opacity-60">
                    <Calendar className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      No Upcoming Leaves
                    </p>
                  </div>
                )}
              </div>

              {leaveTotalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-3 mt-1 border-t border-border/60 text-xs text-muted-foreground shrink-0">
                  <span className="font-medium">
                    Page {leavePage} of {leaveTotalPages}
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={leavePage <= 1}
                      onClick={() => setLeavePage((p) => Math.max(1, p - 1))}
                      className="h-7 px-2 rounded-lg text-xs"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={leavePage >= leaveTotalPages}
                      onClick={() => setLeavePage((p) => Math.min(leaveTotalPages, p + 1))}
                      className="h-7 px-2 rounded-lg text-xs"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={Boolean(viewTarget)} onOpenChange={(v) => !v && setViewTarget(null)}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[85vh] overflow-hidden flex flex-col p-0 gap-0 rounded-2xl">
          <DialogHeader className="shrink-0 pl-5 sm:pl-6 pr-14 py-4 border-b border-border bg-card">
            <DialogTitle>Leave Request Details</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Full details for your submitted leave request.
            </DialogDescription>
          </DialogHeader>
          {viewTarget && (() => {
            const viewStatus = viewTarget.status || "approved";
            const viewStatusMeta = getLeaveStatusMeta(viewStatus);
            const viewFullDay = viewTarget.startTime === "00:00" && viewTarget.endTime === "23:59";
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
                    <p className="text-muted-foreground font-medium">Hours</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {viewFullDay ? "Full Day" : `${viewTarget.startTime} – ${viewTarget.endTime}`}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Reason for Leave
                  </p>
                  <div className="p-3.5 rounded-xl bg-muted/25 border border-border/70 text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
                    {viewTarget.reason?.trim() ? viewTarget.reason : "No reason provided."}
                  </div>
                </div>

                {viewStatus === "rejected" && viewTarget.rejectionReason && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                      Authority Note
                    </p>
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-300 whitespace-pre-wrap break-words">
                      {viewTarget.rejectionReason}
                    </div>
                  </div>
                )}

                <DialogFooter className="gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const target = viewTarget;
                      setViewTarget(null);
                      handleStartEdit(target);
                    }}
                    className="gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </Button>
                  <Button type="button" size="sm" onClick={() => setViewTarget(null)}>
                    Close
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Cancel Leave Block"
        description="Are you sure you want to remove this leave request?"
        confirmLabel="Remove Leave"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget._id, { onSettled: () => setDeleteTarget(null) });
          }
        }}
      />
    </DashboardLayout>
  );
}
