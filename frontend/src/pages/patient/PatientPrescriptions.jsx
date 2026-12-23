import { useState, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  Pill, Download, FileText, Activity, Clock,
  Search, Info, UtensilsCrossed, Loader2, Lock
} from "lucide-react";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { generatePrescriptionPDF } from "@/utils/pdfGenerators";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { Link } from "react-router-dom";
import { formatDate } from "@/utils/dateUtils";

export default function PatientPrescriptions() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [exportingId, setExportingId] = useState(null);
  const pdfRefs = useRef({});

  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ["my-prescriptions", user?._id],
    queryFn: async () => {
      const response = await api.get("/prescriptions");
      return response.data || [];
    },
    enabled: !!user,
  });

  const filteredPrescriptions = prescriptions?.filter(p =>
    p.doctorId?.userId?.fullName?.toLowerCase().includes(search.toLowerCase()) ||
    p.medicines?.some(m => m.name?.toLowerCase().includes(search.toLowerCase()))
  ) || [];

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPrescriptions,
  } = usePagination(filteredPrescriptions, 10);

  const exportPDF = async (presc) => {
    setExportingId(presc._id);
    try {
      generatePrescriptionPDF(presc);
    } catch (err) {
      console.error("PDF generation error:", err);
    } finally {
      setExportingId(null);
    }
  };

  return (
    <DashboardLayout role="patient">
      <div className="space-y-6 pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">My Prescriptions</h1>
            <p className="text-muted-foreground text-sm mt-1">Your complete pharmaceutical history from Carenova</p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search medicine or doctor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-10 rounded-xl text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {isLoading ? (
            <div className="lg:col-span-2 flex justify-center py-14">
              <HeartbeatLoader />
            </div>
          ) : filteredPrescriptions?.length === 0 ? (
            <div className="lg:col-span-2 py-14 text-center bg-muted/20 rounded-2xl border-2 border-dashed border-border">
              <Pill className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="font-semibold text-sm text-muted-foreground">No prescriptions found.</p>
            </div>
          ) : (
            paginatedPrescriptions.map((presc, i) => {
              const isLocked = presc.appointmentId && !presc.appointmentId.isPrescriptionVisible && !presc.appointmentId.isPaid;

              return (
                <motion.div
                  key={presc._id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-card rounded-2xl border border-border shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden relative"
                >
                  {isLocked && (
                    <div className="absolute inset-0 z-10 backdrop-blur-md bg-white/40 dark:bg-slate-900/40 flex flex-col items-center justify-center p-6 text-center">
                      <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-2xl shadow-lg flex items-center justify-center mb-3">
                        <Lock className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white uppercase tracking-tight">Prescription Locked</h3>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1.5 max-w-[240px]">
                        Please complete your consultation payment to unlock and download this prescription.
                      </p>
                      <Link to={`/patient/payment/${presc.appointmentId._id}`} className="mt-4">
                        <Button className="rounded-xl h-9 px-5 bg-primary text-white text-xs font-semibold shadow-md shadow-primary/20">
                          Go to Payments
                        </Button>
                      </Link>
                    </div>
                  )}
                {/* Card Header */}
                <div className="bg-gradient-to-r from-primary/10 to-secondary/10 px-5 py-3.5 flex items-center justify-between border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary/20 flex items-center justify-center">
                      <Pill className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-black text-foreground text-sm">Prescription #{presc._id.slice(-6).toUpperCase()}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(presc.createdAt)}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => exportPDF(presc)}
                    disabled={exportingId === presc._id}
                    className="rounded-xl h-9 px-4 text-xs font-bold gap-2 border-primary/20 text-primary hover:bg-primary/10"
                  >
                    {exportingId === presc._id ? (
                      <HeartbeatLoader size="sm" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    {exportingId === presc._id ? "Generating..." : "Export PDF"}
                  </Button>
                </div>

                {/* Medicines */}
                <div className="p-5 space-y-3">
                  {presc.patientId?.healthMetrics &&
                    (presc.patientId.healthMetrics.heartRate > 0 ||
                      presc.patientId.healthMetrics.glucose > 0 ||
                      presc.patientId.healthMetrics.temperature > 0 ||
                      (presc.patientId.healthMetrics.bloodPressure &&
                        presc.patientId.healthMetrics.bloodPressure !== "0/0")) && (
                      <div className="p-3 bg-emerald-500/5 rounded-xl border border-emerald-500/15">
                        <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                          <Activity className="w-3 h-3" /> Recorded Vitals
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div className="bg-background/70 px-2.5 py-1.5 rounded-lg border border-border/50">
                            <span className="text-[10px] text-muted-foreground block">BP</span>
                            <span className="font-bold text-foreground">
                              {presc.patientId.healthMetrics.bloodPressure && presc.patientId.healthMetrics.bloodPressure !== "0/0"
                                ? presc.patientId.healthMetrics.bloodPressure
                                : "--"}
                            </span>
                          </div>
                          <div className="bg-background/70 px-2.5 py-1.5 rounded-lg border border-border/50">
                            <span className="text-[10px] text-muted-foreground block">Heart Rate</span>
                            <span className="font-bold text-foreground">
                              {presc.patientId.healthMetrics.heartRate ? `${presc.patientId.healthMetrics.heartRate} bpm` : "--"}
                            </span>
                          </div>
                          <div className="bg-background/70 px-2.5 py-1.5 rounded-lg border border-border/50">
                            <span className="text-[10px] text-muted-foreground block">Glucose</span>
                            <span className="font-bold text-foreground">
                              {presc.patientId.healthMetrics.glucose ? `${presc.patientId.healthMetrics.glucose} mg/dL` : "--"}
                            </span>
                          </div>
                          <div className="bg-background/70 px-2.5 py-1.5 rounded-lg border border-border/50">
                            <span className="text-[10px] text-muted-foreground block">Temp</span>
                            <span className="font-bold text-foreground">
                              {presc.patientId.healthMetrics.temperature ? `${presc.patientId.healthMetrics.temperature} °C` : "--"}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  {presc.diagnosis && (
                    <div className="p-3 bg-primary/5 rounded-xl border border-primary/15">
                      <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-0.5">Diagnosis</p>
                      <p className="text-sm font-bold text-foreground">{presc.diagnosis}</p>
                    </div>
                  )}
                  {presc.medicines?.map((med, idx) => (
                    <div key={idx} className="p-4 bg-muted/30 rounded-2xl border border-border/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                            <Activity className="w-4 h-4 text-emerald-500" />
                          </div>
                          <div>
                            <p className="font-black text-foreground text-sm">{med.name}</p>
                            {med.quantity && (
                              <p className="text-[11px] font-semibold text-muted-foreground">Qty: {med.quantity}</p>
                            )}
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 px-3 py-1 rounded-full whitespace-nowrap shrink-0">
                          <UtensilsCrossed className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="text-[10px] font-black text-emerald-600 whitespace-nowrap">{med.mealTiming}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {med.dosage?.morning && <span className="inline-flex items-center gap-1 bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap"><Clock className="w-3 h-3 shrink-0" />Morning</span>}
                        {med.dosage?.noon && <span className="inline-flex items-center gap-1 bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap"><Clock className="w-3 h-3 shrink-0" />Noon</span>}
                        {med.dosage?.evening && <span className="inline-flex items-center gap-1 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap"><Clock className="w-3 h-3 shrink-0" />Evening</span>}
                        {med.duration && <span className="inline-flex items-center bg-primary/10 text-primary px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap">{med.duration}</span>}
                      </div>
                      {med.description && (
                        <p className="text-xs text-muted-foreground pl-2 border-l-2 border-muted-foreground/30">
                          <span className="font-bold text-foreground/80">Note:</span> {med.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Notes & Doctor */}
                <div className="px-5 pb-5 space-y-3">
                  {presc.generalNotes && (
                    <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20">
                      <p className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                        <Info className="w-3.5 h-3.5" /> Doctor's Notes
                      </p>
                      <p className="text-sm text-foreground font-medium italic">"{presc.generalNotes}"</p>
                    </div>
                  )}
                  {presc.followUpInstructions && (
                    <div className="p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                      <p className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-0.5">Follow-up</p>
                      <p className="text-xs font-medium text-foreground">{presc.followUpInstructions}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-8 h-8 rounded-xl bg-foreground/10 flex items-center justify-center text-foreground text-xs font-black">
                      {presc.doctorId?.userId?.fullName?.charAt(0)}
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Prescribed by</p>
                      <p className="text-sm font-black text-foreground">Dr. {presc.doctorId?.userId?.fullName}</p>
                    </div>
                  </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {!isLoading && filteredPrescriptions.length > 0 && (
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="prescriptions"
            className="rounded-2xl border border-border bg-card"
          />
        )}
      </div>
    </DashboardLayout>
  );
}
