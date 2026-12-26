import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { CreditCard, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { generateInvoicePDF } from "@/utils/pdfGenerators";
import { formatDate } from "@/utils/dateUtils";

export default function DoctorBilling() {
  const { user } = useAuth();

  const { data: payments, isLoading } = useQuery({
    queryKey: ["doctor-payments"],
    queryFn: async () => {
      const res = await api.get("/appointments/payments/doctor");
      return res.data || [];
    }
  });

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
      bookingDate: appt?.createdAt,
      paymentDate: pay.createdAt,
      amount: pay.amount,
      paymentStatus: "SUCCESSFUL",
      transactionId: pay.transactionId,
    });
  };

  return (
    <DashboardLayout role="doctor">
      <div className="flex items-center gap-3 mb-5">
        <CreditCard className="w-6 h-6 text-primary" />
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Billing History</h1>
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
