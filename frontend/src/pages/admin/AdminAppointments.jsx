import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Download, FileText, Clock } from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import AppointmentReviewDialog from "@/components/reviews/AppointmentReviewDialog";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { generatePrescriptionPDF, generateInvoicePDF, openPdfPlaceholderTab } from "@/utils/pdfGenerators";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { getAppointmentStatusMeta, getPaymentStatusMeta } from "@/utils/statusStyles";
import { formatDate } from "@/utils/dateUtils";

export default function AdminAppointments() {
  const { user } = useAuth(); // For Admin name if needed
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [viewReviewAppt, setViewReviewAppt] = useState(null);

  const { data: appointments, isLoading: apptLoading, refetch } = useQuery({
    queryKey: ["admin-all-appointments"],
    queryFn: async () => {
      const response = await api.get("/appointments/admin/appointments");
      return response.data || [];
    },
  });

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/appointments/appointments/${id}/status`, { status });
      queryClient.invalidateQueries({ queryKey: ["admin-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      queryClient.invalidateQueries({ queryKey: ["admin-recent-appointments"] });
      refetch();
    } catch (err) {
      console.error("Failed to update status", err);
      toast({
        title: "Action Failed",
        description: err.response?.data?.message || "Could not update appointment status",
        variant: "destructive"
      });
    }
  };

  const { data: prescriptions, isLoading: prescLoading } = useQuery({
    queryKey: ["admin-all-prescriptions"],
    queryFn: async () => {
      const response = await api.get("/prescriptions");
      return response.data || [];
    },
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
        doctorName: appt.doctorId?.userId?.fullName || "Doctor",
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

  return (
    <DashboardLayout role="admin">
      <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mb-5">Appointment Management</h1>
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Patient</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Doctor</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Date &amp; Time</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Status</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Payment</th>
                <th className="text-left px-3.5 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {apptLoading && <tr><td colSpan={6} className="p-12 text-center uppercase font-bold tracking-wider text-muted-foreground text-xs">Syncing Appointments...</td></tr>}
              {!apptLoading && (!appointments || appointments.length === 0) && (
                <tr><td colSpan={6} className="p-12 text-center text-muted-foreground font-semibold text-sm">No appointments recorded yet.</td></tr>
              )}
              {paginatedAppointments.map((a) => {
                const presc = prescriptionByAppointmentId.get(String(a._id));
                const statusMeta = getAppointmentStatusMeta(a.status);
                const paymentMeta = getPaymentStatusMeta({ isPaid: a.isPaid, status: a.status });
                const isPendingAction = a.status === 'pending' || a.status === 'pending_reschedule';
                const hasAnyAction = isPendingAction || a.isPaid || (presc && a.isPaid) || (a.status === 'completed' && a.rating >= 1);

                return (
                  <tr key={a._id} className="hover:bg-muted/35 transition-colors group">
                    <td className="px-3.5 py-3 font-bold text-foreground tracking-tight text-sm whitespace-nowrap">{a.patientId?.fullName || "Patient"}</td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                       <span className="inline-flex items-center whitespace-nowrap font-semibold text-primary bg-primary/5 px-2.5 py-1 rounded-lg text-xs">Dr. {a.doctorId?.userId?.fullName || "Doctor"}</span>
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="flex flex-col leading-tight gap-0.5 whitespace-nowrap">
                        <span className="font-semibold text-foreground text-sm whitespace-nowrap">{formatDate(a.date)}</span>
                        <span className="text-xs font-semibold text-muted-foreground inline-flex items-center gap-1 whitespace-nowrap"><Clock className="w-3 h-3 shrink-0" /> {a.time}</span>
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
                          {isPendingAction && (
                            <>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'approved')} className="bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-semibold h-7 px-2.5 rounded-lg whitespace-nowrap">Approve</Button>
                              <Button size="sm" onClick={() => updateStatus(a._id, 'rejected')} variant="destructive" className="text-[11px] font-semibold h-7 px-2.5 rounded-lg whitespace-nowrap">Reject</Button>
                            </>
                          )}
                          {a.isPaid && (
                            <Button size="sm" variant="outline" className="h-7 text-[11px] px-2.5 rounded-lg font-semibold whitespace-nowrap" onClick={() => exportInvoice(a)}>
                              <FileText className="w-3 h-3 mr-1 text-primary shrink-0" /> Invoice
                            </Button>
                          )}
                          {presc && a.isPaid && (
                            <Button size="sm" variant="outline" title="Download Prescription" className="h-7 text-[11px] px-2.5 rounded-lg text-primary font-semibold whitespace-nowrap" onClick={() => exportPDF(presc)}>
                              <Download className="w-3 h-3 mr-1 shrink-0" /> Rx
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
                        <span className="text-xs text-muted-foreground font-semibold">—</span>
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

      <AppointmentReviewDialog
        open={Boolean(viewReviewAppt)}
        onOpenChange={(val) => !val && setViewReviewAppt(null)}
        appointment={viewReviewAppt}
        canManage={false}
      />
    </DashboardLayout>
  );
}
