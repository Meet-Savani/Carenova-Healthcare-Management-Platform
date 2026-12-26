import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { CreditCard, Download, IndianRupee, Stethoscope, Receipt, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import AdminStatCard, { toPercentLabel } from "@/components/admin/AdminStatCard";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { generateInvoicePDF } from "@/utils/pdfGenerators";
import { formatDate } from "@/utils/dateUtils";

const formatCurrency = (val) =>
  `Rs. ${(Number(val) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatCompactCurrency = (val) => {
  const num = Number(val) || 0;
  const hasDecimals = num % 1 !== 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
};

export default function AdminBilling() {
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);

  const { data: payments = [], isLoading: paymentsLoading } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () => {
      const res = await api.get("/appointments/payments/admin");
      return res.data || [];
    },
  });

  const { data: doctors = [], isLoading: doctorsLoading } = useQuery({
    queryKey: ["admin-doctors"],
    queryFn: async () => {
      const res = await api.get("/appointments/doctors");
      return res.data || [];
    },
  });

  const { data: adminStats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const res = await api.get("/appointments/admin/stats");
      return res.data;
    },
  });

  const { totalIncome, doctorIncomeList } = useMemo(() => {
    const map = new Map();

    doctors.forEach((doc) => {
      map.set(String(doc._id), {
        id: String(doc._id),
        name: doc.userId?.fullName || "Doctor",
        specialization: doc.specialization || "General",
        fee: Number(doc.consultationFee) || 0,
        income: 0,
        sessions: 0,
      });
    });

    let total = 0;
    payments.forEach((p) => {
      const amount = Number(p.amount) || 0;
      total += amount;

      const docId = String(p.doctorId?._id || p.doctorId || "");
      if (!docId) return;

      if (!map.has(docId)) {
        map.set(docId, {
          id: docId,
          name: p.doctorId?.userId?.fullName || "Doctor",
          specialization: p.doctorId?.specialization || "Specialist",
          fee: Number(p.doctorId?.consultationFee) || amount,
          income: 0,
          sessions: 0,
        });
      }

      const entry = map.get(docId);
      entry.income += amount;
      entry.sessions += 1;
    });

    const list = Array.from(map.values()).sort(
      (a, b) => b.income - a.income || a.name.localeCompare(b.name)
    );

    return { totalIncome: total, doctorIncomeList: list };
  }, [payments, doctors]);

  const earningDoctorsCount = doctorIncomeList.filter((d) => d.income > 0).length;
  const topDoctor = doctorIncomeList[0];
  const topDoctorShare =
    totalIncome > 0 && topDoctor ? Math.round((topDoctor.income / totalIncome) * 100) : 0;

  const filteredPayments = selectedDoctorId
    ? payments.filter((p) => String(p.doctorId?._id || p.doctorId || "") === selectedDoctorId)
    : payments;

  const {
    page: docPage,
    setPage: setDocPage,
    pageSize: docPageSize,
    setPageSize: setDocPageSize,
    totalItems: docTotalItems,
    totalPages: docTotalPages,
    paginatedItems: paginatedDoctorIncome,
  } = usePagination(doctorIncomeList, 10);

  const {
    page: payPage,
    setPage: setPayPage,
    pageSize: payPageSize,
    setPageSize: setPayPageSize,
    totalItems: payTotalItems,
    totalPages: payTotalPages,
    paginatedItems: paginatedPayments,
  } = usePagination(filteredPayments, 10);

  const selectedDoctorName = selectedDoctorId
    ? doctorIncomeList.find((d) => d.id === selectedDoctorId)?.name
    : null;

  const revenueRatio = adminStats?.summary?.ratios?.revenue ?? (totalIncome > 0 ? 100 : 0);

  const summaryCards = [
    {
      label: "Total Income",
      value: formatCompactCurrency(totalIncome),
      subtitle: `${payments.length} paid session${payments.length === 1 ? "" : "s"}`,
      icon: <IndianRupee className="h-6 w-6" />,
      color: "bg-emerald-500",
      trend: toPercentLabel(revenueRatio),
      positive: totalIncome > 0,
      compactValue: true,
    },
    {
      label: "Paid Transactions",
      value: payments.length,
      subtitle: "Verified payments",
      icon: <Receipt className="h-6 w-6" />,
      color: "bg-blue-500",
      trend: toPercentLabel(payments.length > 0 ? 100 : 0),
      positive: payments.length > 0,
    },
    {
      label: "Earning Doctors",
      value: `${earningDoctorsCount} / ${doctorIncomeList.length}`,
      subtitle: "Doctors with payouts",
      icon: <Stethoscope className="h-6 w-6" />,
      color: "bg-teal-500",
      trend: toPercentLabel(
        doctorIncomeList.length > 0
          ? Math.round((earningDoctorsCount / doctorIncomeList.length) * 100)
          : 0
      ),
      positive: earningDoctorsCount > 0,
    },
    {
      label: "Top Earner",
      value: formatCompactCurrency(topDoctor?.income || 0),
      subtitle: topDoctor && topDoctor.income > 0 ? `Dr. ${topDoctor.name}` : "No earnings yet",
      icon: <TrendingUp className="h-6 w-6" />,
      color: "bg-amber-500",
      trend: toPercentLabel(topDoctorShare),
      positive: (topDoctor?.income || 0) > 0,
      compactValue: true,
    },
  ];

  const exportInvoice = (pay) => {
    generateInvoicePDF({
      patientName: pay.patientId?.fullName || "Patient",
      doctorName: pay.doctorId?.userId?.fullName || "Doctor",
      date: pay.appointmentId?.date || pay.createdAt,
      bookingDate: pay.appointmentId?.createdAt,
      paymentDate: pay.createdAt,
      amount: pay.amount,
      paymentStatus: "SUCCESSFUL",
      transactionId: pay.transactionId,
    });
  };

  const isLoading = paymentsLoading || doctorsLoading;

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 pb-6">
        <header className="flex items-center gap-3">
          <CreditCard className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Revenue & Billing
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">
              Total hospital income, doctor-wise earnings breakdown, and payment receipts.
            </p>
          </div>
        </header>

        {/* Income Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {summaryCards.map((card, i) => (
            <AdminStatCard key={card.label} {...card} index={i} />
          ))}
        </div>

        {/* Income per Doctor */}
        <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
          <CardHeader className="p-5 pb-3 border-b border-border/60 flex flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <Stethoscope className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                  Income per Doctor
                </CardTitle>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">
                  Click any doctor to filter transactions below
                </p>
              </div>
            </div>
            {selectedDoctorId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDoctorId(null)}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
              >
                <X className="w-3.5 h-3.5" /> Show All Doctors
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/60 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs">Doctor</th>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs">Specialization</th>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs">Fee / Visit</th>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs text-center">Paid Sessions</th>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs">Total Income</th>
                    <th className="px-4 py-3 font-bold text-muted-foreground uppercase tracking-wider text-xs">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-muted-foreground">Loading doctor income...</td>
                    </tr>
                  )}
                  {!isLoading && doctorIncomeList.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">No doctors found.</td>
                    </tr>
                  )}
                  {!isLoading &&
                    paginatedDoctorIncome.map((doc) => {
                      const sharePct =
                        totalIncome > 0 ? Math.round((doc.income / totalIncome) * 100) : 0;
                      const isSelected = selectedDoctorId === doc.id;
                      return (
                        <tr
                          key={doc.id}
                          onClick={() =>
                            setSelectedDoctorId((prev) => (prev === doc.id ? null : doc.id))
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-primary/8 hover:bg-primary/12" : "hover:bg-muted/35"
                          }`}
                        >
                          <td className="px-4 py-3.5 font-bold text-foreground whitespace-nowrap">
                            Dr. {doc.name}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              variant="secondary"
                              className="bg-primary/5 text-primary border-none font-semibold text-xs whitespace-nowrap"
                            >
                              {doc.specialization}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-muted-foreground font-medium whitespace-nowrap">
                            {formatCurrency(doc.fee)}
                          </td>
                          <td className="px-4 py-3.5 text-center font-semibold text-foreground whitespace-nowrap">
                            {doc.sessions}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-emerald-600 whitespace-nowrap">
                            {formatCurrency(doc.income)}
                          </td>
                          <td className="px-4 py-3.5 min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-emerald-500 transition-all"
                                  style={{ width: `${sharePct}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-muted-foreground w-9 text-right">
                                {sharePct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            <DataPagination
              page={docPage}
              totalPages={docTotalPages}
              totalItems={docTotalItems}
              pageSize={docPageSize}
              onPageChange={setDocPage}
              onPageSizeChange={setDocPageSize}
              pageSizeOptions={[10, 25, 50, 100]}
              itemLabel="doctors"
            />
          </CardContent>
        </Card>

        {/* Payment Transactions */}
        <Card className="border border-border shadow-sm rounded-2xl bg-card overflow-hidden">
          <CardHeader className="p-5 pb-3 border-b border-border/60 flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                Payment Transactions
                {selectedDoctorName ? ` — Dr. ${selectedDoctorName}` : ""}
              </CardTitle>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                {filteredPayments.length} transaction{filteredPayments.length === 1 ? "" : "s"} recorded
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/60 border-b border-border">
                  <tr>
                    <th className="p-4 font-bold text-muted-foreground">Date</th>
                    <th className="p-4 font-bold text-muted-foreground">Patient Name</th>
                    <th className="p-4 font-bold text-muted-foreground">Doctor Name</th>
                    <th className="p-4 font-bold text-muted-foreground text-center">Transaction ID</th>
                    <th className="p-4 font-bold text-muted-foreground text-center">Amount</th>
                    <th className="p-4 font-bold text-muted-foreground text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paymentsLoading && (
                    <tr>
                      <td colSpan={6} className="p-4 text-center">Loading...</td>
                    </tr>
                  )}
                  {!paymentsLoading && filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        No payments found.
                      </td>
                    </tr>
                  )}
                  {paginatedPayments.map((p) => (
                    <tr key={p._id} className="hover:bg-muted/35 transition-colors">
                      <td className="p-4 whitespace-nowrap">{formatDate(p.createdAt)}</td>
                      <td className="p-4 font-bold whitespace-nowrap">{p.patientId?.fullName || "Patient"}</td>
                      <td className="p-4 font-bold text-primary whitespace-nowrap">
                        Dr. {p.doctorId?.userId?.fullName || "Doctor"}
                      </td>
                      <td className="p-4 font-mono text-[10px] text-muted-foreground text-center whitespace-nowrap">
                        {p.transactionId}
                      </td>
                      <td className="p-4 font-bold text-emerald-600 text-center whitespace-nowrap">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="p-4 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs font-bold whitespace-nowrap"
                          onClick={() => exportInvoice(p)}
                        >
                          <Download className="w-3 h-3 mr-1" /> View Invoice
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPagination
              page={payPage}
              totalPages={payTotalPages}
              totalItems={payTotalItems}
              pageSize={payPageSize}
              onPageChange={setPayPage}
              onPageSizeChange={setPayPageSize}
              pageSizeOptions={[10, 25, 50, 100]}
              itemLabel="transactions"
            />
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
