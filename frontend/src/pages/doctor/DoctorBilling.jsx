import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { CreditCard, Download, IndianRupee, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { generateInvoicePDF } from "@/utils/pdfGenerators";
import { formatDate } from "@/utils/dateUtils";

export default function DoctorBilling() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [editingFee, setEditingFee] = useState(false);
  const [feeInput, setFeeInput] = useState("1500");

  const { data: doctor } = useQuery({
    queryKey: ["doctor-self", user?._id],
    queryFn: async () => {
      const res = await api.get("/appointments/doctor/me");
      return res.data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (doctor?.consultationFee !== undefined) {
      setFeeInput(String(doctor.consultationFee || 1500));
    }
  }, [doctor]);

  const { data: payments, isLoading } = useQuery({
    queryKey: ["doctor-payments"],
    queryFn: async () => {
      const res = await api.get("/appointments/payments/doctor");
      return res.data || [];
    }
  });

  const updateFeeMutation = useMutation({
    mutationFn: async (nextFee) => {
      await api.put(`/appointments/doctors/${doctor._id}`, {
        consultationFee: nextFee,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doctor-self"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-me-profile"] });
      queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      setEditingFee(false);
      toast({
        title: "Appointment Fee Updated",
        description: `Consultation fee set to Rs. ${Number(feeInput).toLocaleString("en-IN")}.`,
      });
    },
    onError: (err) => {
      toast({
        title: "Failed to Update Fee",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const handleSaveFee = (e) => {
    e.preventDefault();
    const parsed = Number(feeInput);
    if (!doctor?._id || !Number.isFinite(parsed) || parsed <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter an appointment fee greater than Rs. 0.",
        variant: "destructive",
      });
      return;
    }
    updateFeeMutation.mutate(parsed);
  };

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPayments,
  } = usePagination(payments || [], 10);

  const exportInvoice = (pay) => {
    const appt = pay.appointmentId;
    generateInvoicePDF({
      patientName: pay.patientId?.fullName || "Patient",
      doctorName: user?.fullName || "Doctor",
      date: appt?.date || pay.createdAt,
      amount: pay.amount,
      paymentStatus: "SUCCESSFUL",
      transactionId: pay.transactionId,
    });
  };

  return (
    <DashboardLayout role="doctor">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <CreditCard className="w-6 h-6 text-primary" />
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Billing History</h1>
        </div>

        {doctor && (
          <div className="flex flex-wrap items-center gap-2.5 bg-card border border-border rounded-2xl px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <IndianRupee className="w-4 h-4 text-primary shrink-0" />
              <span>Appointment Fee:</span>
            </div>

            {editingFee ? (
              <form onSubmit={handleSaveFee} className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  className="h-8 w-28 rounded-lg text-sm font-bold px-2.5"
                  aria-label="Appointment Fee in Rupees"
                  autoFocus
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={updateFeeMutation.isPending}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFeeInput(String(doctor.consultationFee || 1500));
                    setEditingFee(false);
                  }}
                  className="h-8 px-2 rounded-lg text-xs"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </form>
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-bold text-foreground">
                  Rs. {(Number(doctor.consultationFee) || 1500).toLocaleString("en-IN")}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingFee(true)}
                  className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
                >
                  <Pencil className="w-3 h-3" /> Update Fee
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-card rounded-2xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
          <thead className="bg-muted">
            <tr>
              <th className="p-4 font-black uppercase text-muted-foreground text-[10px] tracking-widest">Date</th>
              <th className="p-4 font-black uppercase text-muted-foreground text-[10px] tracking-widest">Patient Name</th>
              <th className="p-4 font-black uppercase text-muted-foreground text-[10px] tracking-widest">Transaction ID</th>
              <th className="p-4 font-black uppercase text-muted-foreground text-[10px] tracking-widest">Amount</th>
              <th className="p-4 font-black uppercase text-muted-foreground text-[10px] tracking-widest text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading && <tr><td colSpan={5} className="p-4 text-center">Loading...</td></tr>}
            {!isLoading && payments?.length === 0 && (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No payments found.</td></tr>
            )}
            {paginatedPayments.map((p) => (
              <tr key={p._id} className="hover:bg-muted/35 transition-colors">
                <td className="p-4 whitespace-nowrap">{formatDate(p.createdAt)}</td>
                <td className="p-4 font-bold text-foreground whitespace-nowrap">{p.patientId?.fullName || "Patient"}</td>
                <td className="p-4 font-mono text-[10px] text-muted-foreground whitespace-nowrap">{p.transactionId}</td>
                <td className="p-4 font-black text-emerald-600 whitespace-nowrap">Rs. {p.amount?.toFixed(2)}</td>
                <td className="p-4 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Button size="sm" variant="outline" className="h-9 px-4 rounded-xl text-xs font-bold gap-2 bg-primary/5 border-primary/20 text-primary hover:bg-primary/12 hover:border-primary/35 whitespace-nowrap" onClick={() => exportInvoice(p)}>
                      <Download className="w-3 h-3" /> View Invoice
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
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
          itemLabel="payments"
        />
      </div>
    </DashboardLayout>
  );
}
