import { useState, useEffect, useMemo } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Sun,
  CalendarDays,
  Clock,
  Coffee,
  Trash2,
  CalendarX,
  CheckCircle2,
  Siren,
  CalendarCheck,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import TimePickerInput from "@/components/ui/TimePickerInput";
import DatePickerInput from "@/components/ui/DatePickerInput";
import { formatDate } from "@/utils/dateUtils";
import {
  INTERVAL_OPTIONS,
  formatHHMMTo12h,
  generateHospitalSlots,
} from "@/utils/hospitalTiming";

export default function AdminHospitalTiming() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState("weekday"); // 'weekday' | 'saturday' | 'single-day' | 'multi-day'
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [formData, setFormData] = useState({
    label: "",
    startDate: "",
    endDate: "",
    isClosed: false,
    openTime: "09:00",
    closeTime: "20:00",
    intervalMinutes: 30,
    breakEnabled: true,
    breakStart: "13:00",
    breakEnd: "17:00",
  });

  const { data: timingData, isLoading } = useQuery({
    queryKey: ["hospital-timing"],
    queryFn: async () => {
      const res = await api.get("/admin/hospital-timing");
      return res.data;
    },
  });

  const weekdayTiming = timingData?.weekdayTiming || timingData?.defaultTiming;
  const saturdayTiming = timingData?.saturdayTiming;
  const overrides = useMemo(() => {
    const now = new Date();
    const todayUtcMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return (timingData?.overrides || []).filter((item) => {
      const end = new Date(item.endDate || item.startDate);
      if (Number.isNaN(end.getTime())) return false;
      const endUtcMs = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
      return endUtcMs >= todayUtcMs;
    });
  }, [timingData?.overrides]);

  const syncFormFromTemplate = (targetMode) => {
    const source = targetMode === "saturday" ? saturdayTiming : weekdayTiming;
    if (!source) return;
    setFormData({
      label:
        source.label ||
        (targetMode === "saturday"
          ? "Weekend Hours (Saturday)"
          : "Weekday Hours (Mon - Fri)"),
      startDate: "",
      endDate: "",
      isClosed: targetMode === "saturday" ? Boolean(source.isClosed) : false,
      openTime: source.openTime || "09:00",
      closeTime: source.closeTime || (targetMode === "saturday" ? "13:00" : "20:00"),
      intervalMinutes: Number(source.intervalMinutes) || 30,
      breakEnabled: source.breakEnabled !== undefined ? Boolean(source.breakEnabled) : targetMode !== "saturday",
      breakStart: source.breakStart || (targetMode === "saturday" ? "" : "13:00"),
      breakEnd: source.breakEnd || (targetMode === "saturday" ? "" : "17:00"),
    });
  };

  useEffect(() => {
    if (mode === "weekday" && weekdayTiming) {
      syncFormFromTemplate("weekday");
    } else if (mode === "saturday" && saturdayTiming) {
      syncFormFromTemplate("saturday");
    }
  }, [mode, weekdayTiming, saturdayTiming]);

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    if (nextMode === "weekday" || nextMode === "saturday") {
      syncFormFromTemplate(nextMode);
    } else {
      setFormData({
        label: "",
        startDate: "",
        endDate: "",
        isClosed: false,
        openTime: weekdayTiming?.openTime || "09:00",
        closeTime: weekdayTiming?.closeTime || "20:00",
        intervalMinutes: Number(weekdayTiming?.intervalMinutes) || 30,
        breakEnabled: weekdayTiming?.breakEnabled ?? true,
        breakStart: weekdayTiming?.breakStart || "13:00",
        breakEnd: weekdayTiming?.breakEnd || "17:00",
      });
    }
  };

  const invalidateTimingQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["hospital-timing"] });
    queryClient.invalidateQueries({ queryKey: ["hospital-timing-effective"] });
    queryClient.invalidateQueries({ queryKey: ["booked-slots"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (mode === "weekday") {
        await api.put("/admin/hospital-timing/weekday", {
          label: formData.label || "Weekday Hours (Mon - Fri)",
          openTime: formData.openTime,
          closeTime: formData.closeTime,
          intervalMinutes: formData.intervalMinutes,
          breakEnabled: formData.breakEnabled,
          breakStart: formData.breakStart,
          breakEnd: formData.breakEnd,
        });
      } else if (mode === "saturday") {
        await api.put("/admin/hospital-timing/saturday", {
          label: formData.label || "Weekend Hours (Saturday)",
          isClosed: formData.isClosed,
          openTime: formData.openTime,
          closeTime: formData.closeTime,
          intervalMinutes: formData.intervalMinutes,
          breakEnabled: formData.breakEnabled,
          breakStart: formData.breakStart,
          breakEnd: formData.breakEnd,
        });
      } else {
        await api.post("/admin/hospital-timing/overrides", {
          scope: mode,
          label: formData.label,
          startDate: formData.startDate,
          endDate: mode === "single-day" ? formData.startDate : formData.endDate,
          isClosed: formData.isClosed,
          openTime: formData.openTime,
          closeTime: formData.closeTime,
          intervalMinutes: formData.intervalMinutes,
          breakEnabled: formData.breakEnabled,
          breakStart: formData.breakStart,
          breakEnd: formData.breakEnd,
        });
      }
    },
    onSuccess: () => {
      invalidateTimingQueries();
      toast({
        title: "Hospital Timing Saved",
        description:
          mode === "weekday"
            ? "Weekday (Mon–Fri) hospital consultation hours updated."
            : mode === "saturday"
            ? "Saturday (Weekend) hospital consultation hours updated."
            : "Date-specific hospital schedule has been saved.",
      });
      if (mode === "single-day" || mode === "multi-day") {
        setFormData((prev) => ({ ...prev, label: "", startDate: "", endDate: "" }));
      }
    },
    onError: (err) => {
      toast({
        title: "Could Not Save Timing",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/admin/hospital-timing/overrides/${id}`);
    },
    onSuccess: () => {
      invalidateTimingQueries();
      toast({ title: "Schedule Removed", description: "Date override removed cleanly." });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({
        title: "Delete Failed",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const isClosedSelected = mode !== "weekday" && formData.isClosed;

  const previewSlots = useMemo(
    () =>
      generateHospitalSlots({
        isClosed: isClosedSelected,
        openTime: formData.openTime,
        closeTime: formData.closeTime,
        intervalMinutes: formData.intervalMinutes,
        breakEnabled: formData.breakEnabled,
        breakStart: formData.breakStart,
        breakEnd: formData.breakEnd,
      }),
    [isClosedSelected, formData]
  );

  const isFormValid = () => {
    if (mode === "single-day" && !formData.startDate) return false;
    if (mode === "multi-day" && (!formData.startDate || !formData.endDate)) return false;
    if (isClosedSelected) return true;
    return previewSlots.length > 0;
  };

  const today = new Date().toISOString().split("T")[0];

  const renderScheduleSummaryRow = (title, timing) => {
    const closed = Boolean(timing?.isClosed);
    const intervalVal = [15, 20, 30].includes(Number(timing?.intervalMinutes))
      ? Number(timing.intervalMinutes)
      : 30;
    return (
      <div className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">
            {title}
          </span>
          {closed ? (
            <Badge variant="destructive" className="text-[10px] font-bold uppercase">
              Closed
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px] font-bold">
              {intervalVal} min
            </Badge>
          )}
        </div>
        {!closed && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className="font-semibold text-primary">
              {formatHHMMTo12h(timing?.openTime || "09:00")} –{" "}
              {formatHHMMTo12h(timing?.closeTime || "20:00")}
            </span>
            <span className="text-[11px] font-medium text-amber-600">
              {timing?.breakEnabled
                ? `Break: ${formatHHMMTo12h(timing?.breakStart || "13:00")} – ${formatHHMMTo12h(timing?.breakEnd || "17:00")}`
                : "No Break"}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 pb-8">
        <header>
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
          >
            Hospital Timings
          </motion.h1>
          <p className="text-sm text-muted-foreground font-medium mt-1">
            Configure weekday (Mon–Fri), weekend (Saturday), noon break, and custom-day opening hours. Sundays remain closed for appointments (24/7 Emergency open).
          </p>
        </header>

        {/* Full-Width Mode Selectors */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => handleModeSwitch("weekday")}
            className={cn(
              "p-3 sm:p-4 rounded-2xl border-2 transition-all duration-300 text-left flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 hover:shadow-md",
              mode === "weekday"
                ? "bg-primary text-white border-primary shadow-primary/20"
                : "bg-card border-border hover:border-primary/50"
            )}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                mode === "weekday" ? "bg-white/20" : "bg-primary/10 text-primary"
              )}
            >
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm">Weekday (Mon–Fri)</h3>
              <p
                className={cn(
                  "text-xs font-medium mt-0.5 opacity-85 truncate",
                  mode === "weekday" ? "text-white" : "text-muted-foreground"
                )}
              >
                Monday to Friday hours
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch("saturday")}
            className={cn(
              "p-3 sm:p-4 rounded-2xl border-2 transition-all duration-300 text-left flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 hover:shadow-md",
              mode === "saturday"
                ? "bg-primary text-white border-primary shadow-primary/20"
                : "bg-card border-border hover:border-primary/50"
            )}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                mode === "saturday" ? "bg-white/20" : "bg-primary/10 text-primary"
              )}
            >
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm">Weekend (Saturday)</h3>
              <p
                className={cn(
                  "text-xs font-medium mt-0.5 opacity-85 truncate",
                  mode === "saturday" ? "text-white" : "text-muted-foreground"
                )}
              >
                Saturday OPD timing
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch("single-day")}
            className={cn(
              "p-3 sm:p-4 rounded-2xl border-2 transition-all duration-300 text-left flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 hover:shadow-md",
              mode === "single-day"
                ? "bg-primary text-white border-primary shadow-primary/20"
                : "bg-card border-border hover:border-primary/50"
            )}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                mode === "single-day" ? "bg-white/20" : "bg-primary/10 text-primary"
              )}
            >
              <Sun className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm">One Day</h3>
              <p
                className={cn(
                  "text-xs font-medium mt-0.5 opacity-85 truncate",
                  mode === "single-day" ? "text-white" : "text-muted-foreground"
                )}
              >
                Custom timing for 1 date
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch("multi-day")}
            className={cn(
              "p-3 sm:p-4 rounded-2xl border-2 transition-all duration-300 text-left flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 hover:shadow-md",
              mode === "multi-day"
                ? "bg-primary text-white border-primary shadow-primary/20"
                : "bg-card border-border hover:border-primary/50"
            )}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                mode === "multi-day" ? "bg-white/20" : "bg-primary/10 text-primary"
              )}
            >
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm">Multiple Days</h3>
              <p
                className={cn(
                  "text-xs font-medium mt-0.5 opacity-85 truncate",
                  mode === "multi-day" ? "text-white" : "text-muted-foreground"
                )}
              >
                Timing for a date range
              </p>
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Configuration Panel */}
          <div className="xl:col-span-7 flex flex-col gap-5">
            <Card className="border border-border shadow-sm rounded-2xl overflow-hidden bg-card">
              <CardHeader className="p-6 pb-4 border-b border-border/60">
                <CardTitle className="text-lg font-bold text-foreground">
                  {mode === "weekday"
                    ? "Configure Weekday Schedule (Mon – Fri)"
                    : mode === "saturday"
                    ? "Configure Weekend Schedule (Saturday)"
                    : mode === "single-day"
                    ? "Configure One-Day Hospital Schedule"
                    : "Configure Multi-Day Hospital Schedule"}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                {(mode === "single-day" || mode === "multi-day") && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {mode === "multi-day" ? "Start Date" : "Select Date"}
                        </Label>
                        <DatePickerInput
                          min={today}
                          value={formData.startDate}
                          onChange={(nextStart) =>
                            setFormData((prev) => ({
                              ...prev,
                              startDate: nextStart,
                              endDate: prev.endDate && nextStart > prev.endDate ? nextStart : prev.endDate,
                            }))
                          }
                          placeholder="Select date"
                        />
                      </div>

                      {mode === "multi-day" ? (
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            End Date
                          </Label>
                          <DatePickerInput
                            min={formData.startDate || today}
                            value={formData.endDate}
                            onChange={(nextEnd) =>
                              setFormData((prev) => ({ ...prev, endDate: nextEnd }))
                            }
                            placeholder="Select end date"
                          />
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Schedule Note (Optional)
                          </Label>
                          <Input
                            placeholder="e.g. Extended OPD / Public Holiday"
                            value={formData.label}
                            onChange={(e) =>
                              setFormData({ ...formData, label: e.target.value })
                            }
                            className="h-11 rounded-xl border-border bg-muted/40 font-medium text-sm"
                          />
                        </div>
                      )}
                    </div>

                    {mode === "multi-day" && (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Schedule Note (Optional)
                        </Label>
                        <Input
                          placeholder="e.g. Festival Hours / Seasonal Schedule"
                          value={formData.label}
                          onChange={(e) =>
                            setFormData({ ...formData, label: e.target.value })
                          }
                          className="h-11 rounded-xl border-border bg-muted/40 font-medium text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}

                {mode !== "weekday" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={!formData.isClosed ? "default" : "outline"}
                      onClick={() => setFormData({ ...formData, isClosed: false })}
                      className="rounded-xl h-9 px-4 text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                      {mode === "saturday" ? "Open on Saturdays" : "Open with Custom Hours"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={formData.isClosed ? "destructive" : "outline"}
                      onClick={() => setFormData({ ...formData, isClosed: true })}
                      className="rounded-xl h-9 px-4 text-xs font-semibold"
                    >
                      <CalendarX className="w-3.5 h-3.5 mr-1.5" />
                      {mode === "saturday" ? "Closed on Saturdays" : "Hospital Closed"}
                    </Button>
                  </div>
                )}

                {!isClosedSelected && (
                  <>
                    {/* Opening, Closing & Interval */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Opening Time
                        </Label>
                        <TimePickerInput
                          value={formData.openTime}
                          onChange={(val) => setFormData({ ...formData, openTime: val })}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Closing Time
                        </Label>
                        <TimePickerInput
                          value={formData.closeTime}
                          onChange={(val) => setFormData({ ...formData, closeTime: val })}
                        />
                      </div>
                    </div>

                    {/* Interval Range */}
                    <div className="space-y-2.5">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Appointment Slot Interval
                      </Label>
                      <div className="grid grid-cols-3 gap-3">
                        {INTERVAL_OPTIONS.map((opt) => {
                          const active = Number(formData.intervalMinutes) === opt.value;
                          return (
                            <Button
                              key={opt.value}
                              type="button"
                              variant={active ? "default" : "outline"}
                              size="sm"
                              onClick={() =>
                                setFormData({ ...formData, intervalMinutes: opt.value })
                              }
                              className="rounded-xl h-10 text-xs font-semibold justify-center"
                            >
                              <Clock className="w-3.5 h-3.5 mr-1.5" /> {opt.label}
                            </Button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Noon Break Section */}
                    <div className="p-5 rounded-2xl bg-muted/30 border border-border space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                            <Coffee className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              Noon Break Time
                            </p>
                            <p className="text-xs text-muted-foreground font-medium">
                              Default 01:00 PM – 02:00 PM each day (extend anytime)
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={formData.breakEnabled ? "outline" : "default"}
                          onClick={() =>
                            setFormData({
                              ...formData,
                              breakEnabled: !formData.breakEnabled,
                            })
                          }
                          className="rounded-xl h-9 px-3.5 text-xs font-semibold"
                        >
                          {formData.breakEnabled ? "No Break" : "Add Break"}
                        </Button>
                      </div>

                      {formData.breakEnabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Break Starts
                            </Label>
                            <TimePickerInput
                              value={formData.breakStart}
                              onChange={(val) => setFormData({ ...formData, breakStart: val })}
                              accentClass="text-amber-600"
                              className="bg-background"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Break Ends
                            </Label>
                            <TimePickerInput
                              value={formData.breakEnd}
                              onChange={(val) => setFormData({ ...formData, breakEnd: val })}
                              accentClass="text-amber-600"
                              className="bg-background"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Live Slot Preview */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Generated Consultation Slots Preview
                        </Label>
                        <Badge variant="secondary" className="text-[11px] font-bold">
                          {previewSlots.length} slot{previewSlots.length === 1 ? "" : "s"}
                        </Badge>
                      </div>
                      {previewSlots.length === 0 ? (
                        <p className="text-xs font-medium text-destructive bg-destructive/10 px-3 py-2 rounded-xl">
                          Closing time must be later than opening time to generate slots.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-muted/20 border border-border max-h-36 overflow-y-auto">
                          {previewSlots.map((slot) => (
                            <span
                              key={slot}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold whitespace-nowrap"
                            >
                              {slot}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <Button
                  type="button"
                  disabled={!isFormValid() || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="w-full h-11 rounded-xl bg-primary text-white font-bold text-sm shadow-md shadow-primary/20"
                >
                  {saveMutation.isPending
                    ? "Saving..."
                    : mode === "weekday"
                    ? "Save Weekday (Mon–Fri) Timing"
                    : mode === "saturday"
                    ? "Save Saturday (Weekend) Timing"
                    : mode === "single-day"
                    ? "Save One-Day Schedule"
                    : "Save Multi-Day Schedule"}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Right Summary & Overrides Panel */}
          <div className="xl:col-span-5 space-y-5">
            <Card className="border border-primary/25 shadow-sm rounded-2xl bg-card overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-primary" /> Weekly Hospital Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {renderScheduleSummaryRow("Weekday (Mon – Fri)", weekdayTiming)}
                {renderScheduleSummaryRow("Weekend (Saturday)", saturdayTiming)}
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2.5">
                  <Siren className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Sunday: Appointments Closed
                    </p>
                    <p className="text-[11px] font-medium text-rose-700/90 dark:text-rose-300 mt-0.5">
                      Only 24/7 Emergency Services Open
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-primary" /> Date-Specific Schedules
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
                {isLoading ? (
                  <p className="text-xs text-muted-foreground text-center py-6">Loading schedules...</p>
                ) : overrides.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    No one-day or multi-day overrides configured. Weekly weekday/Saturday hours apply.
                  </p>
                ) : (
                  overrides.map((item) => (
                    <div
                      key={item._id}
                      className="p-3.5 rounded-xl bg-muted/30 border border-border flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <p className="font-bold text-sm text-foreground">
                          {item.scope === "multi-day"
                            ? `${formatDate(item.startDate)} to ${formatDate(item.endDate)}`
                            : formatDate(item.startDate)}
                        </p>
                        {item.label && (
                          <p className="text-xs font-medium text-muted-foreground truncate">
                            {item.label}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className="text-[10px] font-bold uppercase">
                            {item.scope === "multi-day" ? "Multiple Days" : "One Day"}
                          </Badge>
                          {item.isClosed ? (
                            <Badge variant="destructive" className="text-[10px] font-bold uppercase">
                              Closed
                            </Badge>
                          ) : (
                            <>
                              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-primary/10 text-primary">
                                {formatHHMMTo12h(item.openTime)} – {formatHHMMTo12h(item.closeTime)} ({item.intervalMinutes || 30}m)
                              </span>
                              {item.breakEnabled && (
                                <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400">
                                  Break {formatHHMMTo12h(item.breakStart)}–{formatHHMMTo12h(item.breakEnd)}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(item)}
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Remove Hospital Schedule Override"
        description="Are you sure you want to remove this custom date schedule? Standard weekly hours will apply instead."
        confirmLabel="Remove"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </DashboardLayout>
  );
}
