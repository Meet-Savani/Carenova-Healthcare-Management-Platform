import { useState, useEffect, useMemo } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import { FileText, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import { getAppointmentStatusMeta } from "@/utils/statusStyles";
import { motion } from "framer-motion";
import PrescriptionFormDialog from "@/components/doctor/PrescriptionFormDialog";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import { canUpdatePrescription } from "@/utils/appointmentTiming";

export default function DoctorPrescriptions() {
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const { data: prescriptions } = useQuery({
    queryKey: ["all-prescriptions"],
    queryFn: async () => {
      const response = await api.get("/prescriptions");
      return response.data || [];
    },
  });

  const { data: appointments } = useQuery({
    queryKey: ["doctor-appointed-patients"],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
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

  const existingForSelected = selectedAppt
    ? prescriptionByAppointmentId.get(String(selectedAppt._id)) || null
    : null;

  return (
    <DashboardLayout role="doctor">
      <div className="space-y-6">
        <header>
          <motion.h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Medical Prescriptions
          </motion.h1>
          <p className="text-sm text-muted-foreground font-medium mt-1">
            Issue structured pharmaceutical records for completed consultations.
          </p>
        </header>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted text-muted-foreground text-xs font-bold uppercase tracking-wider">
                  <th className="px-5 py-3.5">Patient Identity</th>
                  <th className="px-5 py-3.5">Interaction Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Clinical Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {!appointments || appointments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-12 text-center">
                      <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                      <p className="font-semibold text-muted-foreground">No active appointments found.</p>
                    </td>
                  </tr>
                ) : (
                  paginatedAppointments.map((appt) => {
                    const canAssign = appt.status === "completed" && Boolean(appt.isPaid);
                    const existingPresc = prescriptionByAppointmentId.get(String(appt._id)) || null;
                    const isUpdateExpired = Boolean(existingPresc) && !canUpdatePrescription(existingPresc, now);
                    const statusMeta = getAppointmentStatusMeta(appt.status);
                    return (
                      <tr key={appt._id} className="group hover:bg-muted/35 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-center text-primary font-bold text-base shrink-0">
                              {appt.patientId?.fullName?.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold text-foreground whitespace-nowrap">
                                {appt.patientId?.fullName}
                              </p>
                              <p className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                                {appt.patientId?.email?.toLowerCase()}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 font-semibold text-foreground whitespace-nowrap">
                          {formatDate(appt.date)}
                        </td>
                        <td className="px-5 py-4">
                          <span className={statusMeta.className}>{statusMeta.label}</span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {canAssign ? (
                            isUpdateExpired ? (
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">Assigned</span>
                            ) : (
                              <Button
                                onClick={() => setSelectedAppt(appt)}
                                title={existingPresc ? "Update Prescription" : "Assign Prescription"}
                                className="rounded-xl h-9 px-4 bg-foreground dark:bg-slate-800 hover:bg-foreground/90 dark:hover:bg-slate-700 text-background dark:text-foreground shadow-sm font-semibold uppercase text-xs tracking-wider gap-2 whitespace-nowrap"
                              >
                                <Pill className="w-3.5 h-3.5 shrink-0" />
                                {existingPresc ? "Update Rx" : "Assign Rx"}
                              </Button>
                            )
                          ) : appt.status === "completed" && !appt.isPaid ? (
                            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              Payment Pending
                            </span>
                          ) : appt.status === "approved" ? (
                            <Link
                              to="/doctor/appointments"
                              className="text-xs font-semibold text-primary hover:underline whitespace-nowrap"
                            >
                              Complete in Appointments
                            </Link>
                          ) : appt.status === "pending" || appt.status === "pending_reschedule" ? (
                            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              Awaiting Approval
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-muted-foreground">—</span>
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

      <PrescriptionFormDialog
        open={Boolean(selectedAppt)}
        onOpenChange={(open) => {
          if (!open) setSelectedAppt(null);
        }}
        appointment={selectedAppt}
        existingPrescription={existingForSelected}
      />
    </DashboardLayout>
  );
}
