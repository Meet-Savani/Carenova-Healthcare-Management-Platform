import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Download, FileText, MessageSquare, Calendar as CalendarIcon, Clock, CreditCard, Star } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { StarRatingDisplay, InteractiveStarRating } from "@/components/ui/StarRating";
import AppointmentReviewDialog from "@/components/reviews/AppointmentReviewDialog";
import { generatePrescriptionPDF, generateInvoicePDF, openPdfPlaceholderTab } from "@/utils/pdfGenerators";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import DatePickerInput from "@/components/ui/DatePickerInput";
import { cn } from "@/lib/utils";
import { getAppointmentStatusMeta, getPaymentStatusMeta } from "@/utils/statusStyles";
import { formatDate } from "@/utils/dateUtils";
import { DEFAULT_FALLBACK_SLOTS } from "@/utils/hospitalTiming";

const convertTo24h = (timeStr) => {
  if (!timeStr) return "00:00";
  const [time, modifier] = timeStr.split(' ');
  let [hours, minutes] = time.split(':');
  if (hours === '12') hours = '00';
  if (modifier === 'PM') hours = parseInt(hours, 10) + 12;
  return `${hours.toString().padStart(2, '0')}:${minutes}`;
};

const isTimeInRange = (slot, range) => {
  const slot24 = convertTo24h(slot);
  return slot24 >= range.start && slot24 <= range.end;
};

export default function PatientAppointments() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [rescheduleModal, setRescheduleModal] = useState({ open: false, appointment: null });
  const [rescheduleData, setRescheduleData] = useState({ date: "", time: "" });
  const [isRescheduling, setIsRescheduling] = useState(false);

  const [ratingModal, setRatingModal] = useState({ open: false, appointment: null });
  const [selectedRating, setSelectedRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [viewReviewAppt, setViewReviewAppt] = useState(null);

  const handleOpenRatingModal = (appointment) => {
    setSelectedRating(appointment.rating || 5);
    setReviewText(appointment.review || "");
    setRatingModal({ open: true, appointment });
  };

  const handleSubmitRating = async () => {
    if (!ratingModal.appointment) return;
    if (selectedRating < 1 || selectedRating > 5) {
      toast({ title: "Please select a rating between 1 and 5", variant: "destructive" });
      return;
    }

    setIsSubmittingRating(true);
    try {
      await api.post(`/appointments/appointments/${ratingModal.appointment._id}/rate`, {
        rating: selectedRating,
        review: reviewText,
      });
      toast({ title: "Thank you!", description: "Your consultation rating has been recorded." });
      setRatingModal({ open: false, appointment: null });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      queryClient.invalidateQueries({ queryKey: ["public-stats"] });
    } catch (err) {
      toast({
        title: "Failed to submit rating",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const { data: appointments, isLoading } = useQuery({
    queryKey: ["patient-all-appointments", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
    enabled: !!user,
  });

  const doctorIdForReschedule = rescheduleModal.appointment?.doctorId?._id;
  const dateForReschedule = rescheduleData.date;

  const { data: effectiveTiming } = useQuery({
    queryKey: ["hospital-timing-effective", dateForReschedule],
    queryFn: async () => {
      const response = await api.get(`/admin/hospital-timing/effective?date=${dateForReschedule}`);
      return response.data;
    },
    enabled: !!dateForReschedule,
  });

  const { data: slotData } = useQuery({
    queryKey: ["booked-slots", doctorIdForReschedule, dateForReschedule],
    queryFn: async () => {
      const response = await api.get(`/appointments/doctor/${doctorIdForReschedule}/booked-slots?date=${dateForReschedule}`);
      return response.data;
    },
    enabled: !!doctorIdForReschedule && !!dateForReschedule,
  });

  const hospitalTiming = effectiveTiming || slotData?.hospitalTiming;
  const isHospitalClosed = Boolean(hospitalTiming?.isClosed);
  const timeSlots = isHospitalClosed ? [] : (hospitalTiming?.slots || DEFAULT_FALLBACK_SLOTS);

  const getSlotStatus = (slot) => {
    const isToday = dateForReschedule === new Date().toISOString().split("T")[0];
    if (isToday) {
      const now = new Date();
      const current24 = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const slot24 = convertTo24h(slot);
      if (slot24 < current24) return "past";
    }

    if (slotData?.booked?.includes(slot)) {
      if (dateForReschedule === rescheduleModal.appointment?.date.split("T")[0] && slot === rescheduleModal.appointment?.time) {
        return "available";
      }
      return "booked";
    }
    const isUnavailable = slotData?.unavailableRanges?.some(range => isTimeInRange(slot, range));
    if (isUnavailable) return "unavailable";
    return "available";
  };

  const { data: prescriptions, isLoading: prescLoading } = useQuery({
    queryKey: ["patient-prescriptions", user?._id],
    queryFn: async () => {
      const response = await api.get("/prescriptions");
      return response.data || [];
    },
    enabled: !!user,
  });

  const prescriptionByAppointmentId = useMemo(() => {
    const map = new Map();
    (prescriptions || []).forEach((p) => {
      const apptId = p.appointmentId?._id || p.appointmentId;
      if (apptId) map.set(String(apptId), p);
    });
    return map;
  }, [prescriptions]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedAppointments,
  } = usePagination(appointments || [], 10);

  const exportInvoice = async (appt) => {
    const pdfWindow = openPdfPlaceholderTab();
    try {
      let transactionId = `CC-${appt._id.slice(-8).toUpperCase()}`;
      let paymentDate = null;
      try {
        const payRes = await api.get(`/appointments/appointments/${appt._id}/payment`);
        if (payRes.data) {
          if (payRes.data.transactionId) transactionId = payRes.data.transactionId;
          if (payRes.data.createdAt) paymentDate = payRes.data.createdAt;
        }
      } catch (err) {
        console.warn("Could not fetch payment record", err);
      }

      generateInvoicePDF({
        patientName: user?.fullName || "Patient",
        doctorName: appt.doctorId?.userId?.fullName || "Doctor",
        date: appt.date,
        bookingDate: appt.createdAt,
        paymentDate,
        amount: appt.chargeAmount,
        paymentStatus: appt.isPaid ? "SUCCESSFUL" : "PENDING",
        transactionId,
        targetWindow: pdfWindow
      });
    } catch (err) {
      if (pdfWindow && !pdfWindow.closed) pdfWindow.close();
      console.error("PDF Failed:", err);
    }
  };

  const exportPDF = async (presc) => {
    generatePrescriptionPDF(presc);
  };

  const handleReschedule = async () => {
    if (!rescheduleData.date || !rescheduleData.time) {
      toast({ title: "Error", description: "Date and time are required", variant: "destructive" });
      return;
    }
    setIsRescheduling(true);
    try {
      await api.put(`/appointments/appointments/${rescheduleModal.appointment._id}/reschedule`, rescheduleData);
      toast({ title: "Success", description: "Reschedule request submitted successfully." });
      setRescheduleModal({ open: false, appointment: null });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["patient-recent-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["booked-slots"] });
    } catch (err) {
      toast({ title: "Error", description: err.response?.data?.message || "Failed to reschedule", variant: "destructive" });
    } finally {
      setIsRescheduling(false);
    }
  };

  return (
    <DashboardLayout role="patient">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Appointment Management</h1>
          <Link to="/patient/book">
            <Button className="rounded-xl h-9 px-4 text-xs font-semibold bg-primary text-white shadow-sm">
              + Book New
            </Button>
          </Link>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase text-xs whitespace-nowrap">Doctor</th>
                  <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase text-xs whitespace-nowrap">Date &amp; Time</th>
                  <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase text-xs whitespace-nowrap">Status</th>
                  <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase text-xs whitespace-nowrap">Payment</th>
                  <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase text-xs whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading || prescLoading ? (
                  <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Loading...</td></tr>
                ) : appointments?.length === 0 ? (
                  <tr><td colSpan={5} className="p-12 text-center text-muted-foreground">No appointments found.</td></tr>
                ) : (
                  paginatedAppointments.map((a) => {
                    const presc = prescriptionByAppointmentId.get(String(a._id));
                    const statusMeta = getAppointmentStatusMeta(a.status);
                    const paymentMeta = getPaymentStatusMeta({
                      isPaid: a.isPaid,
                      status: a.status,
                    });
                    const canPayNow = !a.isPaid && (a.status === 'approved' || a.status === 'completed');
                    const canReschedule = a.status === 'pending' || a.status === 'approved';
                    const canChat = a.status === 'approved' || a.status === 'completed';
                    const canRate = a.status === 'completed' && !a.rating;
                    const hasAnyAction = canPayNow || canReschedule || canChat || a.isPaid || a.status === 'completed';

                    return (
                      <tr key={a._id} className="hover:bg-muted/35 transition-colors">
                        <td className="px-3.5 py-3 font-bold text-primary whitespace-nowrap">Dr. {a.doctorId?.userId?.fullName || "Doctor"}</td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="flex flex-col leading-tight gap-0.5 whitespace-nowrap">
                            <span className="text-foreground font-semibold whitespace-nowrap">{formatDate(a.date)}</span>
                            <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">{a.time}</span>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span className={statusMeta.className}>
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span className={paymentMeta.className}>
                            {paymentMeta.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          {hasAnyAction ? (
                            <div className="flex flex-nowrap items-center gap-1.5 whitespace-nowrap">
                              {canPayNow && (
                                <Link to={`/patient/payment/${a._id}`}>
                                  <Button
                                    size="sm"
                                    className="h-7 text-[11px] px-2.5 bg-emerald-500 hover:bg-emerald-600 text-white whitespace-nowrap"
                                  >
                                    <CreditCard className="w-3 h-3 mr-1 shrink-0" /> Pay Now
                                  </Button>
                                </Link>
                              )}
                              {canReschedule && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] px-2.5 text-primary border-primary/35 hover:bg-primary/10 hover:text-primary hover:border-primary/50 whitespace-nowrap"
                                  onClick={() => {
                                    setRescheduleData({ date: a.date.split('T')[0], time: a.time });
                                    setRescheduleModal({ open: true, appointment: a });
                                  }}
                                >
                                  <CalendarIcon className="w-3 h-3 mr-1 shrink-0" /> Reschedule
                                </Button>
                              )}
                              {canChat && (
                                <Link to={`/chats/${a._id}`}>
                                  <Button size="sm" variant="outline" className="h-7 text-[11px] px-2.5 text-primary whitespace-nowrap">
                                    <MessageSquare className="w-3 h-3 mr-1 shrink-0" /> Chat
                                  </Button>
                                </Link>
                              )}
                              {a.isPaid && (
                                <Button size="sm" variant="outline" className="h-7 text-[11px] px-2.5 text-foreground whitespace-nowrap" onClick={() => exportInvoice(a)}>
                                  <FileText className="w-3 h-3 mr-1 text-primary shrink-0" /> Invoice
                                </Button>
                              )}
                              {presc && a.isPaid && (
                                <Button size="sm" variant="outline" title="Download Prescription" className="h-7 text-[11px] px-2.5 text-primary whitespace-nowrap" onClick={() => exportPDF(presc)}>
                                  <Download className="w-3 h-3 mr-1 shrink-0" /> Rx
                                </Button>
                              )}
                              {canRate && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-[11px] px-2.5 text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-500/50 whitespace-nowrap"
                                  onClick={() => handleOpenRatingModal(a)}
                                >
                                  <Star className="w-3 h-3 mr-1 fill-amber-400 text-amber-400 shrink-0" /> Rate
                                </Button>
                              )}
                              {a.status === 'completed' && a.rating >= 1 && (
                                <button
                                  type="button"
                                  onClick={() => setViewReviewAppt(a)}
                                  title={a.review || "View, edit, or delete review"}
                                  className="inline-flex cursor-pointer hover:opacity-85 transition-opacity"
                                >
                                  <StarRatingDisplay rating={a.rating} count={1} variant="badge" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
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
            itemLabel="appointments"
          />
        </div>
      </div>

      <Dialog open={rescheduleModal.open} onOpenChange={(val) => !val && setRescheduleModal({ open: false, appointment: null })}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl inline-flex items-center gap-2"><CalendarIcon className="w-5 h-5 text-primary" /> Reschedule Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="font-bold text-foreground/80">New Date</Label>
              <DatePickerInput
                portal={false}
                min={new Date().toISOString().split("T")[0]}
                value={rescheduleData.date}
                onChange={(nextDate) =>
                  setRescheduleData({ ...rescheduleData, date: nextDate, time: "" })
                }
                placeholder="Select new date"
                className="h-12 bg-background"
              />
            </div>

            {rescheduleData.date && isHospitalClosed && (
              <div className="p-4 bg-destructive/10 rounded-xl border border-dashed border-destructive/25 text-center space-y-1">
                <p className="text-destructive font-bold text-sm">
                  {hospitalTiming?.emergencyOnly
                    ? "Sunday — Appointments Closed"
                    : "Hospital is closed on this date."}
                </p>
                {hospitalTiming?.emergencyOnly && (
                  <p className="text-destructive/80 font-medium text-xs">
                    Only 24/7 Emergency care is open on Sundays.
                  </p>
                )}
              </div>
            )}
            {rescheduleData.date && !isHospitalClosed && !slotData?.isFullyBlocked && (
              <div className="space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary" /> Select Time Slot
                  </h3>
                  <div className="flex gap-2 text-[9px] font-black uppercase tracking-tighter">
                    <div className="flex items-center gap-1"><div className="w-2 h-2 bg-green-500 rounded-full" />Available</div>
                    <div className="flex items-center gap-1"><div className="w-2 h-2 bg-red-500 rounded-full" />Booked</div>
                    <div className="flex items-center gap-1"><div className="w-2 h-2 bg-orange-500 rounded-full" />Unavailable</div>
                    <div className="flex items-center gap-1"><div className="w-2 h-2 bg-sky-400 rounded-full" />Selected</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                  {timeSlots.map((t) => {
                    const status = getSlotStatus(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={status !== "available"}
                        onClick={() => setRescheduleData({...rescheduleData, time: t})}
                        className={cn(
                          "h-10 rounded-xl font-black text-xs transition-all duration-300 border flex items-center justify-center",
                          status === "available" && rescheduleData.time === t
                            ? "bg-sky-400 text-white border-sky-500 shadow-sm"
                            : status === "available"
                            ? "bg-green-500 text-white border-green-600 hover:bg-green-600"
                            : status === "booked"
                            ? "bg-red-500 text-white border-red-600 cursor-not-allowed opacity-80"
                            : status === "unavailable"
                            ? "bg-orange-500 text-white border-orange-600 cursor-not-allowed opacity-80"
                            : "bg-muted text-muted-foreground border-border cursor-not-allowed opacity-70"
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {slotData?.isFullyBlocked && (
              <div className="p-4 bg-orange-500/10 rounded-xl border border-dashed border-orange-500/20 text-center">
                <p className="text-orange-500 font-bold text-sm">Physician is unavailable on this date.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl h-12" onClick={() => setRescheduleModal({ open: false, appointment: null })}>Cancel</Button>
            <Button className="rounded-xl h-12 bg-primary hover:bg-primary/90 text-white font-bold" onClick={handleReschedule} disabled={isRescheduling}>
              {isRescheduling ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Consultation Rating Modal */}
      <Dialog open={ratingModal.open} onOpenChange={(val) => !val && setRatingModal({ open: false, appointment: null })}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold inline-flex items-center gap-2">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              Rate Your Consultation
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 rounded-xl bg-muted/40 border border-border text-xs">
              <p className="font-bold text-foreground">
                Dr. {ratingModal.appointment?.doctorId?.userId?.fullName || "Specialist"}
              </p>
              <p className="text-muted-foreground mt-0.5">
                {ratingModal.appointment?.date ? formatDate(ratingModal.appointment.date) : ""} • {ratingModal.appointment?.time || ""}
              </p>
            </div>

            <div className="space-y-2.5 text-center">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                How was your consultation?
              </Label>
              <InteractiveStarRating value={selectedRating} onChange={setSelectedRating} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Feedback (Optional)</Label>
              <Textarea
                rows={3}
                placeholder="Share your experience with the doctor..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setRatingModal({ open: false, appointment: null })}
            >
              Cancel
            </Button>
            <Button
              className="rounded-xl bg-primary text-white font-semibold"
              onClick={handleSubmitRating}
              disabled={isSubmittingRating}
            >
              {isSubmittingRating ? "Submitting..." : "Submit Rating"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AppointmentReviewDialog
        open={Boolean(viewReviewAppt)}
        onOpenChange={(val) => !val && setViewReviewAppt(null)}
        appointment={viewReviewAppt}
        canManage
      />
    </DashboardLayout>
  );
}
