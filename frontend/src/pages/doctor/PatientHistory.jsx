import { useState, useMemo } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { 
  FileText, User as UserIcon, Calendar, 
  Search, Pill, History, ChevronRight,
  TrendingUp, Activity, Briefcase, Clock,
  UtensilsCrossed, X, Mail, Phone, Tag,
  CheckCircle2, XCircle
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/utils/dateUtils";
import { getAppointmentStatusMeta } from "@/utils/statusStyles";
import { 
  Dialog, DialogContent, DialogHeader, 
  DialogTitle, DialogTrigger, DialogDescription
} from "@/components/ui/dialog";

export default function PatientHistory() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);

  const { data: doctor, isLoading: doctorLoading } = useQuery({
    queryKey: ["doctor-self-history", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/doctor/me");
      return response.data;
    },
    enabled: !!user,
  });

  const { data: appointments, isLoading: apptsLoading } = useQuery({
    queryKey: ["doctor-patient-history", doctor?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/appointments");
      return response.data || [];
    },
    enabled: !!doctor,
  });

  const isLoading = doctorLoading || apptsLoading;

  const { patientsSeen, statusFlagsByPatientId } = useMemo(() => {
    const patientMap = new Map();
    const flags = new Map();
    (appointments || []).forEach((a) => {
      const pid = a.patientId?._id;
      if (!pid) return;
      const key = String(pid);
      if (!patientMap.has(key)) patientMap.set(key, a.patientId);
      if (!flags.has(key)) flags.set(key, { hasCompleted: false, hasRejected: false });
      const entry = flags.get(key);
      if (a.status === "completed") entry.hasCompleted = true;
      if (a.status === "rejected" || a.status === "cancelled") entry.hasRejected = true;
    });
    const q = search.trim().toLowerCase();
    const list = Array.from(patientMap.values()).filter(
      (p) => !q || (p.fullName || "").toLowerCase().includes(q)
    );
    return { patientsSeen: list, statusFlagsByPatientId: flags };
  }, [appointments, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPatients,
  } = usePagination(patientsSeen, 10);

  const { data: prescriptions } = useQuery({
    queryKey: ["patient-prescriptions", selectedPatient?._id],
    queryFn: async () => {
      const response = await api.get(`/prescriptions/patient/${selectedPatient._id}`);
      return response.data || [];
    },
    enabled: !!selectedPatient,
  });

  const patientAppts = appointments?.filter(a => a.patientId?._id === selectedPatient?._id) || [];

  return (
    <DashboardLayout role="doctor">
      <div className="space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <motion.h1 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
            >
              Clinical Journals
            </motion.h1>
            <p className="text-sm text-muted-foreground font-medium mt-1">Comprehensive medical history and session archives.</p>
          </div>
          
          <div className="relative group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4 group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Search patients by name..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-10 rounded-xl border-border bg-card w-full md:w-72 text-sm shadow-sm focus:ring-primary/20"
            />
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {isLoading ? (
            <div className="col-span-full flex justify-center py-14">
              <HeartbeatLoader />
            </div>
          ) : patientsSeen.length === 0 ? (
            <div className="col-span-full py-14 text-center bg-card rounded-2xl border-2 border-dashed border-border">
               <UserIcon className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
               <p className="font-semibold text-sm text-muted-foreground">No patient records found.</p>
            </div>
          ) : (
            paginatedPatients.map((patient, i) => (
              <motion.div
                key={patient._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card 
                  className="group bg-card rounded-2xl border border-border p-5 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 flex flex-col items-center text-center relative overflow-hidden cursor-pointer"
                  onClick={() => setSelectedPatient(patient)}
                >
                  <div className="absolute top-0 left-0 w-full h-1.5 bg-primary/10 group-hover:h-full group-hover:opacity-[0.02] transition-all duration-300" />
                  
                  <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-300">
                    <span className="text-xl font-bold text-primary uppercase">{patient.fullName[0]}</span>
                  </div>

                  <h3 className="text-base font-bold text-foreground mb-0.5">{patient.fullName}</h3>
                  <p className="text-xs font-medium text-muted-foreground mb-4 truncate max-w-full">{patient.email?.toLowerCase()}</p>
                    
                  <div className="mt-auto flex items-center justify-between w-full text-muted-foreground text-xs font-semibold pt-3 border-t border-border/60">
                     <span className="flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-primary" />
                        <span>View History</span>
                     </span>
                     <div className="flex items-center gap-1.5">
                        {statusFlagsByPatientId.get(String(patient._id))?.hasCompleted && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" title="Completed visits" />
                        )}
                        {statusFlagsByPatientId.get(String(patient._id))?.hasRejected && (
                          <XCircle className="w-3.5 h-3.5 text-red-500" title="Rejected/Cancelled visits" />
                        )}
                        <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                     </div>
                  </div>
                </Card>
              </motion.div>
            ))
          )}
        </div>

        <DataPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 25, 50, 100]}
          itemLabel="patients"
          className="rounded-2xl border border-border bg-card"
        />

        <Dialog open={!!selectedPatient} onOpenChange={(open) => !open && setSelectedPatient(null)}>
           <DialogContent className="max-w-4xl rounded-2xl p-0 overflow-hidden border-border bg-background">
               <div className="bg-primary p-6 text-primary-foreground relative">
                 <div className="flex flex-col md:flex-row items-center gap-5">
                   <div className="w-20 h-20 rounded-2xl bg-primary-foreground/10 flex items-center justify-center border border-primary-foreground/10 shrink-0">
                     <span className="text-3xl font-bold text-primary-foreground">{selectedPatient?.fullName[0]}</span>
                   </div>
                   <div className="text-center md:text-left flex-1">
                    <DialogTitle className="text-2xl font-bold tracking-tight">{selectedPatient?.fullName}</DialogTitle>
                    <DialogDescription className="text-xs font-semibold uppercase tracking-wider mt-1 opacity-90 text-primary-foreground">
                      Comprehensive Clinical Overview & Contact Information
                    </DialogDescription>
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-3 opacity-90">
                       <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-foreground">
                         <Mail className="w-3.5 h-3.5" /> {selectedPatient?.email?.toLowerCase()}
                       </div>
                    </div>
                  </div>
                </div>
                {selectedPatient?.healthMetrics &&
                  (selectedPatient.healthMetrics.heartRate > 0 ||
                    selectedPatient.healthMetrics.glucose > 0 ||
                    selectedPatient.healthMetrics.temperature > 0 ||
                    (selectedPatient.healthMetrics.bloodPressure &&
                      selectedPatient.healthMetrics.bloodPressure !== "0/0")) && (
                    <div className="mt-4 pt-3 border-t border-primary-foreground/15 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="bg-primary-foreground/10 px-3 py-1.5 rounded-xl">
                        <span className="text-[10px] uppercase opacity-75 block">BP</span>
                        <span className="font-bold">{selectedPatient.healthMetrics.bloodPressure || "--"}</span>
                      </div>
                      <div className="bg-primary-foreground/10 px-3 py-1.5 rounded-xl">
                        <span className="text-[10px] uppercase opacity-75 block">Heart Rate</span>
                        <span className="font-bold">{selectedPatient.healthMetrics.heartRate ? `${selectedPatient.healthMetrics.heartRate} bpm` : "--"}</span>
                      </div>
                      <div className="bg-primary-foreground/10 px-3 py-1.5 rounded-xl">
                        <span className="text-[10px] uppercase opacity-75 block">Glucose</span>
                        <span className="font-bold">{selectedPatient.healthMetrics.glucose ? `${selectedPatient.healthMetrics.glucose} mg/dL` : "--"}</span>
                      </div>
                      <div className="bg-primary-foreground/10 px-3 py-1.5 rounded-xl">
                        <span className="text-[10px] uppercase opacity-75 block">Temp</span>
                        <span className="font-bold">{selectedPatient.healthMetrics.temperature ? `${selectedPatient.healthMetrics.temperature} °C` : "--"}</span>
                      </div>
                    </div>
                  )}
              </div>

              <div className="bg-background dark:bg-card p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto max-h-[60vh]">
                 <div className="space-y-4">
                    <h4 className="text-base font-bold text-foreground flex items-center gap-2">
                       <Calendar className="w-4 h-4 text-primary" /> Appointment Logs
                    </h4>
                    <div className="space-y-3">
                       {patientAppts.map((appt, i) => {
                         const statusMeta = getAppointmentStatusMeta(appt.status);
                         const accentBorder =
                           appt.status === "completed"
                             ? "border-l-4 border-l-emerald-500"
                             : appt.status === "rejected"
                               ? "border-l-4 border-l-red-500"
                               : appt.status === "cancelled"
                                 ? "border-l-4 border-l-slate-400"
                                 : appt.status === "approved"
                                   ? "border-l-4 border-l-blue-500"
                                   : appt.status === "pending_reschedule"
                                     ? "border-l-4 border-l-violet-500"
                                     : "border-l-4 border-l-amber-500";
                         return (
                         <div key={i} className={`flex gap-4 p-4 bg-card rounded-2xl border border-border shadow-sm ${accentBorder}`}>
                           <div className="w-12 h-12 rounded-xl bg-primary/5 flex flex-col items-center justify-center shrink-0 border border-primary/10">
                             <span className="text-xs font-bold text-primary">{new Date(appt.date).toLocaleDateString('en-US', { day: '2-digit' })}</span>
                             <span className="text-[10px] font-bold uppercase text-primary/70">{new Date(appt.date).toLocaleDateString('en-US', { month: 'short' })}</span>
                           </div>
                           <div className="flex-1 min-w-0">
                             <h4 className="font-bold text-sm text-foreground mb-1.5">{appt.reason || "Consultation"}</h4>
                             <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                               <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {appt.time}</span>
                               <span className={statusMeta.className}>{statusMeta.label}</span>
                             </div>
                           </div>
                         </div>
                         );
                       })}
                    </div>
                 </div>

                 <div className="space-y-4">
                    <h4 className="text-base font-bold text-foreground flex items-center gap-2">
                       <Pill className="w-4 h-4 text-secondary" /> Issued Prescriptions
                    </h4>
                    <div className="space-y-3">
                       {prescriptions?.map((presc, i) => (
                         <Card key={i} className="p-4 bg-card rounded-2xl border border-border shadow-sm">
                            <div className="flex justify-between items-start mb-3">
                               <div>
                                  <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider mb-0.5">Prescribed on</p>
                                  <p className="font-bold text-sm text-foreground">{formatDate(presc.createdAt)}</p>
                               </div>
                               <FileText className="w-5 h-5 text-primary opacity-50" />
                            </div>
                            {presc.diagnosis && (
                              <p className="text-xs font-semibold text-primary mb-2">Diagnosis: {presc.diagnosis}</p>
                            )}
                            <div className="space-y-2">
                               {presc.medicines.map((m, idx) => (
                                 <div key={idx} className="text-xs p-2.5 bg-muted/30 rounded-xl space-y-1">
                                   <div className="flex justify-between items-center gap-2">
                                     <span className="font-semibold text-foreground">
                                       Medication: {m.name}
                                       {(m.quantity || m.duration) && (
                                         <span className="text-[11px] text-muted-foreground ml-1.5">
                                           ({[m.quantity, m.duration].filter(Boolean).join(" • ")})
                                         </span>
                                       )}
                                     </span>
                                     <span className="text-[11px] font-semibold uppercase text-primary opacity-90 whitespace-nowrap"><UtensilsCrossed className="inline w-3 h-3 mr-1" />{m.mealTiming}</span>
                                   </div>
                                   {m.description && (
                                     <p className="text-[11px] text-muted-foreground">Note: {m.description}</p>
                                   )}
                                 </div>
                               ))}
                            </div>
                            {presc.followUpInstructions && (
                              <p className="text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/60">Follow-up: {presc.followUpInstructions}</p>
                            )}
                         </Card>
                       ))}
                       {prescriptions?.length === 0 && (
                         <div className="p-6 text-center bg-muted/20 rounded-2xl border-2 border-dashed border-border opacity-80 italic text-muted-foreground text-sm">
                            No prescriptions issued yet.
                         </div>
                       )}
                    </div>
                 </div>
              </div>
           </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
