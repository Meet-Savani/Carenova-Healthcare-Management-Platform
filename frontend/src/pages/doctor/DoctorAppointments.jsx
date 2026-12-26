import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Download, FileText, MessageSquare, Activity, Pill } from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import AppointmentReviewDialog from "@/components/reviews/AppointmentReviewDialog";
import { Link } from "react-router-dom";
import { generatePrescriptionPDF, generateInvoicePDF, openPdfPlaceholderTab } from "@/utils/pdfGenerators";
import { getAppointmentStatusMeta, getPaymentStatusMeta } from "@/utils/statusStyles";
import PrescriptionFormDialog from "@/components/doctor/PrescriptionFormDialog";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useEffect, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { canDoctorCompleteAppointment, canUpdatePrescription, canUpdateVitals } from "@/utils/appointmentTiming";
import { formatDate } from "@/utils/dateUtils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function DoctorAppointments() {
  const { user } = useAuth(); // For doctor
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isVitalsModalOpen, setIsVitalsModalOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [assignAppt, setAssignAppt] = useState(null);
  const [vitals, setVitals] = useState({
    bloodPressure: "",
    heartRate: "",
    glucose: "",
    temperature: ""
  });
  const [isSaving, setIsSaving] = useState(false);
  const [viewReviewAppt, setViewReviewAppt] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const { data: appointments, isLoading: apptLoading, refetch } = useQuery({
    queryKey: ["doctor-all-appointments", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
    enabled: !!user,
  });

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/appointments/appointments/${id}/status`, { status });
      queryClient.invalidateQueries({ queryKey: ["doctor-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      refetch();
    } catch (err) {
      console.error("Failed to update status", err);
      toast({
        title: "Cannot Update Status",
        description: err.response?.data?.message || "Failed to update appointment status",
        variant: "destructive"
      });
      refetch();
    }
  };

  const { data: prescriptions, isLoading: prescLoading } = useQuery({
    queryKey: ["doctor-prescriptions", user?._id],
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
        console.warn("Could not fetch unique payment record", err);
      }

      generateInvoicePDF({
        patientName: appt.patientId?.fullName || "Patient",
        doctorName: user?.fullName || "Doctor",
        date: appt.date,
        bookingDate: appt.createdAt,
        paymentDate,
        amount: appt.chargeAmount,
        paymentStatus: appt.isPaid ? 'SUCCESSFUL' : 'PENDING',
        transactionId: appt.isPaid ? transactionId : null,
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

  const cleanBpValue = (val) => {
    if (typeof val !== "string") return "";
    const trimmed = val.trim();
    return trimmed && trimmed !== "0/0" ? trimmed : "";
  };

  const cleanNumericVital = (val) => {
    if (val === null || val === undefined || val === "") return "";
    const num = Number(val);
    return Number.isFinite(num) && num > 0 ? String(num) : "";
  };

  const openVitalsModal = (appointment) => {
    const patient = appointment?.patientId;
    if (!patient) return;

    const metrics = patient.healthMetrics || {};
    const historyList = Array.isArray(metrics.history) ? metrics.history : [];
    const lastHistory = historyList.length > 0 ? historyList[historyList.length - 1] : null;
    const apptVitals = appointment?.vitals?.assignedAt ? appointment.vitals : null;

    const bp =
      cleanBpValue(apptVitals?.bloodPressure) ||
      cleanBpValue(metrics.bloodPressure) ||
      cleanBpValue(lastHistory?.bloodPressure);
    const hr =
      cleanNumericVital(apptVitals?.heartRate) ||
      cleanNumericVital(metrics.heartRate) ||
      cleanNumericVital(lastHistory?.heartRate);
    const glu =
      cleanNumericVital(apptVitals?.glucose) ||
      cleanNumericVital(metrics.glucose) ||
      cleanNumericVital(lastHistory?.glucose);
    const temp =
      cleanNumericVital(apptVitals?.temperature) ||
      cleanNumericVital(metrics.temperature) ||
      cleanNumericVital(lastHistory?.temperature);

    setSelectedPatient(patient);
    setSelectedAppointment(appointment);
    setVitals({
      bloodPressure: bp,
      heartRate: hr,
      glucose: glu,
      temperature: temp,
    });
    setIsVitalsModalOpen(true);
  };

  const handleSaveVitals = async () => {
    if (!selectedPatient?._id) return;
    setIsSaving(true);
    try {
      await api.put(`/auth/patients/${selectedPatient._id}/vitals`, {
        bloodPressure: vitals.bloodPressure.trim() || null,
        heartRate: vitals.heartRate !== "" ? Number(vitals.heartRate) : null,
        glucose: vitals.glucose !== "" ? Number(vitals.glucose) : null,
        temperature: vitals.temperature !== "" ? Number(vitals.temperature) : null,
        appointmentId: selectedAppointment?._id,
      });
      toast({
        title: "Success",
        description: selectedAppointment?.vitals?.assignedAt
          ? "Patient vitals updated successfully"
          : "Patient vitals assigned successfully",
      });
      setIsVitalsModalOpen(false);
      setSelectedAppointment(null);
      queryClient.invalidateQueries({ queryKey: ["doctor-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-patient-history"] });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["my-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["patient-prescriptions"] });
      refetch();
    } catch (err) {
      toast({ 
        title: "Error", 
        description: err.response?.data?.message || "Failed to update vitals",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role="doctor">
      <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mb-5">Appointment Management</h1>
      <div className="bg-card rounded-2xl border border-border shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Patient</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Date &amp; Time</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Status</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Payment</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {apptLoading && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-muted-foreground">Loading...</td>
                </tr>
              )}
              {!apptLoading && appointments?.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">No appointments found.</td>
                </tr>
              )}
              {paginatedAppointments.map((a) => {
                const presc = prescriptionByAppointmentId.get(String(a._id));
                const statusMeta = getAppointmentStatusMeta(a.status);
                const paymentMeta = getPaymentStatusMeta({ isPaid: a.isPaid, status: a.status });
                const showComplete = a.status === 'approved' && canDoctorCompleteAppointment(a, now);
                const hasAssignedVitals = Boolean(a.vitals?.assignedAt);
                const showVitalsAction = a.patientId && a.status === 'completed' && (!hasAssignedVitals || canUpdateVitals(a, now));
                const hasAnyAction =
                  a.status === 'pending_reschedule' ||
                  a.status === 'pending' ||
                  a.status === 'approved' ||
                  a.status === 'completed' ||
                  a.isPaid;

                return (
                  <tr key={a._id} className="hover:bg-muted/35 transition-colors">
                    <td className="px-3.5 py-3 font-bold text-foreground whitespace-nowrap">
                      {a.patientId?.fullName || "Patient"}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="flex flex-col leading-tight gap-0.5 whitespace-nowrap">
                        <span className="font-semibold text-foreground whitespace-nowrap">{formatDate(a.date)}</span>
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
                          {a.status === 'pending_reschedule' && (
                            <>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'approved')} className="bg-violet-500 hover:bg-violet-600 text-white text-[11px] h-7 px-2.5 whitespace-nowrap">Approve Reschedule</Button>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'rejected')} variant="destructive" className="text-[11px] h-7 px-2.5 whitespace-nowrap">Reject</Button>
                            </>
                          )}
                          {a.status === 'pending' && (
                            <>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'approved')} className="bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] h-7 px-2.5 whitespace-nowrap">Approve</Button>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'rejected')} variant="destructive" className="text-[11px] h-7 px-2.5 whitespace-nowrap">Reject</Button>
                            </>
                          )}
                          {showComplete && (
                            <Button
                              size="sm"
                              onClick={() => updateStatus(a._id, 'completed')}
                              className="bg-blue-500 hover:bg-blue-600 text-white text-[11px] h-7 px-2.5 whitespace-nowrap"
                            >
                              Complete
                            </Button>
                          )}
                          {(a.status === 'approved' || a.status === 'completed') && (
                            <Link to={`/chats/${a._id}`}>
                              <Button size="sm" variant="outline" className="h-7 text-[11px] px-2.5 text-primary whitespace-nowrap">
                                <MessageSquare className="w-3 h-3 mr-1 shrink-0" /> Chat
                              </Button>
                            </Link>
                          )}
                          {showVitalsAction && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] px-2.5 text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-500/50 whitespace-nowrap"
                              onClick={() => openVitalsModal(a)}
                            >
                              <Activity className="w-3 h-3 mr-1 shrink-0" /> {hasAssignedVitals ? "Update Vitals" : "Vitals"}
                            </Button>
                          )}
                          {a.status === 'completed' && a.isPaid && (!presc || canUpdatePrescription(presc, now)) && (
                            <Button
                              size="sm"
                              variant="outline"
                              title={presc ? "Update Prescription" : "Assign Prescription"}
                              className="h-7 text-[11px] px-2.5 text-primary border-primary/30 bg-primary/5 hover:bg-primary/12 hover:text-primary hover:border-primary/45 whitespace-nowrap"
                              onClick={() => setAssignAppt(a)}
                            >
                              <Pill className="w-3 h-3 mr-1 shrink-0" /> {presc ? "Update Rx" : "Assign Rx"}
                            </Button>
                          )}
                          {presc && a.status === 'completed' && a.isPaid && (
                            <Button
                              size="sm"
                              variant="outline"
                              title="Download Prescription"
                              className="h-7 text-[11px] px-2.5 text-foreground whitespace-nowrap"
                              onClick={() => exportPDF(presc)}
                            >
                              <Download className="w-3 h-3 mr-1 shrink-0" /> View Rx
                            </Button>
                          )}
                          {a.isPaid && (
                            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2.5 text-foreground whitespace-nowrap" onClick={() => exportInvoice(a)}>
                              <FileText className="w-3 h-3 mr-1 shrink-0" /> Invoice
                            </Button>
                          )}
                          {a.status === 'completed' && a.rating >= 1 && (
                            <button
                              type="button"
                              onClick={() => setViewReviewAppt(a)}
                              title="Click to read patient review"
                              className="inline-flex cursor-pointer hover:opacity-85 transition-opacity"
                            >
                              <StarRatingDisplay rating={a.rating} count={1} variant="badge" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground font-medium">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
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

      <Dialog
        open={isVitalsModalOpen}
        onOpenChange={(val) => {
          setIsVitalsModalOpen(val);
          if (!val) setSelectedAppointment(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedAppointment?.vitals?.assignedAt ? "Update Vitals" : "Vitals"}: {selectedPatient?.fullName}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="bp" className="text-right">Blood Pressure</Label>
              <Input
                id="bp"
                value={vitals.bloodPressure}
                onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                className="col-span-3"
                placeholder="e.g. 120/80"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="hr" className="text-right">Heart Rate</Label>
              <Input
                id="hr"
                type="number"
                value={vitals.heartRate}
                onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                className="col-span-3"
                placeholder="e.g. 72 bpm"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="glucose" className="text-right">Glucose</Label>
              <Input
                id="glucose"
                type="number"
                value={vitals.glucose}
                onChange={(e) => setVitals({ ...vitals, glucose: e.target.value })}
                className="col-span-3"
                placeholder="e.g. 95 mg/dL"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="temp" className="text-right">Body Temp (°C)</Label>
              <Input
                id="temp"
                type="number"
                step="0.1"
                value={vitals.temperature}
                onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                className="col-span-3"
                placeholder="e.g. 36.8 °C"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsVitalsModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveVitals} disabled={isSaving}>
              {isSaving ? "Saving..." : selectedAppointment?.vitals?.assignedAt ? "Update Vitals" : "Save Vitals"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PrescriptionFormDialog
        open={Boolean(assignAppt)}
        onOpenChange={(open) => {
          if (!open) setAssignAppt(null);
        }}
        appointment={assignAppt}
        existingPrescription={
          assignAppt
            ? prescriptions?.find((p) => p.appointmentId?._id === assignAppt._id) || null
            : null
        }
      />

      <AppointmentReviewDialog
        open={Boolean(viewReviewAppt)}
        onOpenChange={(val) => !val && setViewReviewAppt(null)}
        appointment={viewReviewAppt}
        canManage={false}
      />
    </DashboardLayout>
  );
}
