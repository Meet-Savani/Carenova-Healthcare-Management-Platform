import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Lock, CreditCard, ShieldCheck, AlertCircle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { formatDate } from "@/utils/dateUtils";

export default function PaymentSimulation() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [paymentResult, setPaymentResult] = useState(null);

  const { data: appointment, isLoading } = useQuery({
    queryKey: ["appointment", appointmentId],
    queryFn: async () => {
      const res = await api.get("/appointments/appointments");
      // Find the specific appointment from the list
      return res.data.find(a => a._id === appointmentId);
    }
  });

  const { data: existingPayment } = useQuery({
    queryKey: ["appointment-payment", appointmentId],
    queryFn: async () => {
      const res = await api.get(`/appointments/appointments/${appointmentId}/payment`);
      return res.data;
    },
    enabled: Boolean(appointment?.isPaid) && !paymentResult,
  });

  const isPaid = Boolean(paymentResult || appointment?.isPaid);
  const activePayment = paymentResult || existingPayment;
  const canPayAppointment = Boolean(
    appointment && (appointment.status === "approved" || appointment.status === "completed")
  );

  const payMutation = useMutation({
    mutationFn: async () => {
      return await api.post(`/appointments/appointments/${appointmentId}/pay`);
    },
    onSuccess: (res) => {
      if (res.data?.payment) {
        setPaymentResult(res.data.payment);
      }
      queryClient.invalidateQueries({ queryKey: ["my-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["patient-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["patient-recent-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["patient-payments"] });
      queryClient.invalidateQueries({ queryKey: ["appointment", appointmentId] });
      toast({
        title: "Payment Successful!",
        description: "Your consultation fee has been paid and your prescription is unlocked.",
      });
      navigate("/patient/billing");
    },
    onError: (err) => {
      toast({
        variant: "destructive",
        title: "Payment Failed",
        description: err.response?.data?.message || "Something went wrong.",
      });
    }
  });

  const handlePayment = (e) => {
    e.preventDefault();
    if (pin === "001") {
      payMutation.mutate();
    } else {
      setError("Incorrect PIN. Please try again.");
    }
  };

  if (isLoading) return <div className="min-h-screen bg-background text-foreground flex items-center justify-center">Loading Gateway...</div>;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <Card className="border border-border shadow-xl rounded-2xl overflow-hidden bg-card">
          <CardHeader className="bg-primary p-6 text-primary-foreground text-center">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-3 border border-white/30">
              <CreditCard className="w-6 h-6" />
            </div>
            <CardTitle className="text-xl font-bold italic tracking-tight">SafePay <span className="opacity-75">Gateway</span></CardTitle>
            <p className="opacity-80 text-xs font-semibold uppercase tracking-wider mt-1">Carenova Secure Payment</p>
          </CardHeader>

          <CardContent className="p-6 space-y-5">
            {isPaid && (
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p className="text-sm font-bold leading-tight">Payment Completed</p>
                  <p className="text-xs opacity-85 mt-0.5">
                    Your prescription is now unlocked and ready to view.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-border">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-muted-foreground tracking-wider leading-none">
                    {isPaid ? "Amount Paid" : "Consultation Fee"}
                  </p>
                  <h3 className="text-xl font-bold text-foreground mt-1">
                    Rs. {(activePayment?.amount ?? appointment?.chargeAmount) ? Number(activePayment?.amount ?? appointment?.chargeAmount).toFixed(2) : "..."}
                  </h3>
                </div>
                <ShieldCheck className="w-6 h-6 text-emerald-500" />
              </div>

              {appointment && (
                <div className="p-3.5 rounded-xl bg-muted/35 border border-border text-xs font-medium text-muted-foreground flex flex-col gap-1">
                  <p>Doctor: <span className="font-bold text-foreground">Dr. {appointment.doctorId?.userId?.fullName}</span></p>
                  <p>Date: <span className="font-bold text-foreground">{formatDate(appointment.date)} at {appointment.time}</span></p>
                  {isPaid && (
                    <>
                      <p>Ref: <span className="font-bold text-foreground">#{appointment._id.slice(-8).toUpperCase()}</span></p>
                      {activePayment?.transactionId && (
                        <p className="break-all">Transaction ID: <span className="font-mono font-bold text-foreground">{activePayment.transactionId}</span></p>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {!isPaid && appointment && !canPayAppointment ? (
              <div className="space-y-4 text-center py-2">
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 space-y-1">
                  <p className="text-sm font-bold">Approval Required Before Payment</p>
                  <p className="text-xs opacity-90">
                    Consultation fee payment becomes available after your doctor accepts this appointment.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => navigate("/patient/appointments")}
                  className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm"
                >
                  Back to My Appointments
                </Button>
              </div>
            ) : isPaid ? (
              <div className="space-y-2.5">
                <Button
                  type="button"
                  onClick={() => navigate("/patient/billing")}
                  className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm shadow-md shadow-primary/20 transition-all"
                >
                  Go to Billing History
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/patient/prescriptions")}
                  className="w-full h-10 rounded-xl font-semibold text-xs text-foreground border-border"
                >
                  Go to Prescriptions
                </Button>
              </div>
            ) : (
              <form onSubmit={handlePayment} className="space-y-4">
                <div className="space-y-2 text-center">
                  <label className="text-sm font-semibold text-foreground block">Enter Your Secure PIN</label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input
                      type="password"
                      inputMode="numeric"
                      maxLength={3}
                      placeholder="***"
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value);
                        setError("");
                      }}
                      className="h-12 pl-10 text-center text-2xl font-bold tracking-[0.4em] rounded-xl border-border bg-background focus:ring-primary focus:border-primary transition-all"
                      required
                    />
                  </div>
                  {error && (
                    <motion.p 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs font-semibold text-destructive flex items-center justify-center gap-1.5 pt-1"
                    >
                      <AlertCircle className="w-4 h-4" /> {error}
                    </motion.p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={payMutation.isPending}
                  className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm shadow-md shadow-primary/20 transition-all"
                >
                  {payMutation.isPending ? "Processing..." : "Complete Payment"}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="px-6 pb-6 flex flex-col items-center gap-2">
            <div className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.2em] flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              256-bit Encrypted Session
            </div>
            {!isPaid && (
              <Button 
                variant="link" 
                onClick={() => navigate(-1)}
                className="text-muted-foreground hover:text-foreground font-bold text-xs"
              >
                Cancel Transaction
              </Button>
            )}
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
