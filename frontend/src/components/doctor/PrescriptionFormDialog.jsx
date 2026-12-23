import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Plus, Trash2, Pill } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { canUpdatePrescription } from "@/utils/appointmentTiming";

const CONSUMPTION_TIMINGS = ["Before Meal", "After Meal", "Not Applicable"];

const createEmptyMedicine = (isAdded = false) => ({
  name: "",
  quantity: "",
  dosage: { morning: false, noon: false, evening: false },
  duration: "",
  mealTiming: "After Meal",
  description: "",
  isAdded,
});

export default function PrescriptionFormDialog({
  open,
  onOpenChange,
  appointment,
  existingPrescription = null,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [medicines, setMedicines] = useState([createEmptyMedicine(false)]);
  const [diagnosis, setDiagnosis] = useState("");
  const [generalNotes, setGeneralNotes] = useState("");
  const [followUpInstructions, setFollowUpInstructions] = useState("");

  useEffect(() => {
    if (!open || !appointment) return;

    if (existingPrescription) {
      setMedicines(
        existingPrescription.medicines?.length
          ? existingPrescription.medicines.map((m) => ({
              ...m,
              dosage: {
                morning: Boolean(m.dosage?.morning),
                noon: Boolean(m.dosage?.noon),
                evening: Boolean(m.dosage?.evening),
              },
              duration: m.duration || "",
              description: m.description || "",
              mealTiming: CONSUMPTION_TIMINGS.includes(m.mealTiming)
                ? m.mealTiming
                : "After Meal",
              isAdded: false,
            }))
          : [createEmptyMedicine(false)]
      );
      setDiagnosis(existingPrescription.diagnosis || "");
      setGeneralNotes(existingPrescription.generalNotes || "");
      setFollowUpInstructions(existingPrescription.followUpInstructions || "");
    } else {
      setMedicines([createEmptyMedicine(false)]);
      setDiagnosis("");
      setGeneralNotes("");
      setFollowUpInstructions("");
    }
  }, [open, appointment?._id, existingPrescription?._id]);

  const prescribeMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        appointmentId: appointment._id,
        medicines,
        diagnosis,
        generalNotes,
        followUpInstructions,
      };
      if (existingPrescription?._id) {
        await api.put(`/prescriptions/${existingPrescription._id}`, payload);
      } else {
        await api.post("/prescriptions", payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doctor-appointed-patients"] });
      queryClient.invalidateQueries({ queryKey: ["all-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-all-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["my-prescriptions"] });
      toast({
        title: existingPrescription?._id
          ? "Prescription Updated"
          : "Prescription Recorded",
      });
      onOpenChange(false);
    },
    onError: (err) => {
      toast({
        title: "Operation Failed",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    },
  });

  const addMedicine = () => {
    const lastMed = medicines[medicines.length - 1];
    if (
      !lastMed ||
      !lastMed.name?.trim() ||
      !lastMed.quantity?.trim() ||
      !lastMed.duration?.trim()
    ) {
      return;
    }
    setMedicines([
      ...medicines,
      createEmptyMedicine(Boolean(existingPrescription?._id)),
    ]);
  };

  const removeMedicine = (index) =>
    setMedicines(medicines.filter((_, i) => i !== index));

  const updateMedicine = (index, field, value) => {
    const updated = [...medicines];
    if (field.includes(".")) {
      const [parent, child] = field.split(".");
      updated[index] = {
        ...updated[index],
        [parent]: { ...updated[index][parent], [child]: value },
      };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setMedicines(updated);
  };

  if (!appointment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-2xl border-border bg-card p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader className="mb-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Pill className="w-5 h-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-foreground tracking-tight">
                {existingPrescription?._id
                  ? "Medical Update"
                  : "Standardized Prescription"}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground font-medium text-xs mt-0.5">
                Case Ref: {appointment._id.slice(-8).toUpperCase()} - Patient:{" "}
                {appointment.patientId?.fullName || "Patient"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Medication Schedule ({medicines.length})
              </Label>
            </div>

            <div className="space-y-4">
              {medicines.map((med, idx) => (
                <CardMedicine
                  key={idx}
                  idx={idx}
                  med={med}
                  updateMedicine={updateMedicine}
                  removeMedicine={removeMedicine}
                  canRemove={medicines.length > 1}
                />
              ))}
            </div>

            <div className="pt-1 flex justify-end">
              <Button
                type="button"
                onClick={addMedicine}
                variant="outline"
                className="w-full sm:w-auto rounded-xl h-9 px-4 text-primary font-semibold uppercase text-xs tracking-wider gap-1.5 bg-primary/5 border-dashed border-primary/30 hover:bg-primary/10"
              >
                <Plus className="w-3.5 h-3.5" /> Add Next Medicine
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground italic">
                  Diagnosis (Optional)
                </Label>
                <Input
                  placeholder="Enter diagnosis (e.g. Viral Fever, Migraine)"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="h-10 rounded-xl border-border bg-muted/30 px-4 text-sm font-medium text-foreground focus:bg-background transition-all"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground italic">
                  Follow-up (Optional)
                </Label>
                <Input
                  placeholder="Enter follow-up plan (e.g. Visit after 5 days)"
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                  className="h-10 rounded-xl border-border bg-muted/30 px-4 text-sm font-medium text-foreground focus:bg-background transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground italic">
                Clinical Summary / Advice
              </Label>
              <Textarea
                placeholder="Enter dietary advice, rest guidelines, or special precautions..."
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                className="rounded-xl border-border bg-muted/30 min-h-[84px] p-4 text-sm font-medium text-foreground focus:bg-background transition-all"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button
            type="button"
            onClick={() => prescribeMutation.mutate()}
            disabled={
              prescribeMutation.isPending ||
              appointment.status !== "completed" ||
              (Boolean(existingPrescription?._id) && !canUpdatePrescription(existingPrescription)) ||
              medicines.some((m) => !m.name || m.name.toLowerCase() === "none")
            }
            className="w-full h-11 rounded-xl bg-primary text-white hover:bg-primary/90 transition-all font-bold text-sm shadow-md shadow-primary/20"
          >
            {prescribeMutation.isPending
              ? "Saving Prescription..."
              : existingPrescription?._id
              ? "Update Prescription"
              : "Assign Prescription"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CardMedicine({ idx, med, updateMedicine, removeMedicine, canRemove }) {
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const fetchMeds = async () => {
      if (!med.name || med.name.length < 2 || !showSuggestions) {
        setSuggestions([]);
        return;
      }
      try {
        const res = await fetch(
          `https://api.fda.gov/drug/ndc.json?search=brand_name:${med.name}*&limit=8`
        );
        if (res.ok) {
          const data = await res.json();
          const names = data.results.map((r) => r.brand_name).filter(Boolean);
          setSuggestions([...new Set(names)]);
        }
      } catch {
        setSuggestions([]);
      }
    };
    const timeoutId = setTimeout(fetchMeds, 400);
    return () => clearTimeout(timeoutId);
  }, [med.name, showSuggestions]);

  return (
    <div className="p-5 bg-muted/40 rounded-2xl border border-border space-y-4 relative group">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 relative z-20">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Substance Name
          </Label>
          <Input
            placeholder="Enter medicine name (e.g. Paracetamol 500mg)"
            value={med.name}
            onChange={(e) => {
              updateMedicine(idx, "name", e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            className="h-10 rounded-xl bg-background border-border font-medium text-sm focus:ring-primary/20 shadow-sm"
          />
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-card shadow-xl rounded-xl border border-border max-h-48 overflow-y-auto z-50 p-1.5">
              {suggestions.map((s, i) => (
                <div
                  key={i}
                  className="px-3 py-2 hover:bg-primary/5 cursor-pointer rounded-lg text-sm font-semibold text-foreground transition-colors"
                  onClick={() => {
                    updateMedicine(idx, "name", s);
                    setShowSuggestions(false);
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Quantity / Dose
          </Label>
          <Input
            placeholder="Enter dose & quantity (e.g. 1 Tablet, 10 Tabs)"
            value={med.quantity || ""}
            onChange={(e) => updateMedicine(idx, "quantity", e.target.value)}
            className="h-10 rounded-xl bg-background border-border font-medium text-sm focus:ring-primary/20 shadow-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 z-10 relative">
        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Dosage Frequency
          </Label>
          <div className="flex flex-wrap items-center gap-4 min-h-10 py-2 bg-background/50 px-4 rounded-xl border border-border">
            {["morning", "noon", "evening"].map((time) => (
              <div key={time} className="flex items-center gap-2">
                <Checkbox
                  id={`med-${idx}-${time}`}
                  checked={Boolean(med.dosage?.[time])}
                  onCheckedChange={(val) =>
                    updateMedicine(idx, `dosage.${time}`, Boolean(val))
                  }
                  className="rounded-md border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                <Label
                  htmlFor={`med-${idx}-${time}`}
                  className="text-xs font-semibold text-muted-foreground capitalize cursor-pointer"
                >
                  {time}
                </Label>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Duration
          </Label>
          <Input
            placeholder="Enter duration (e.g. 5 Days, 1 Week)"
            value={med.duration || ""}
            onChange={(e) => updateMedicine(idx, "duration", e.target.value)}
            className="h-10 rounded-xl bg-background border-border font-medium text-sm focus:ring-primary/20 shadow-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Consumption Timing
          </Label>
          <RadioGroup
            value={med.mealTiming}
            onValueChange={(val) => updateMedicine(idx, "mealTiming", val)}
            className="flex flex-wrap items-center gap-3.5 min-h-10 py-2 bg-background/50 px-4 rounded-xl border border-border"
          >
            {CONSUMPTION_TIMINGS.map((val) => (
              <div key={val} className="flex items-center gap-2">
                <RadioGroupItem
                  value={val}
                  id={`meal-${idx}-${val}`}
                  className="text-primary border-border"
                />
                <Label
                  htmlFor={`meal-${idx}-${val}`}
                  className="text-xs font-semibold text-muted-foreground cursor-pointer whitespace-nowrap"
                >
                  {val}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-bold uppercase text-muted-foreground">
            Medicine Note (Optional)
          </Label>
          <Input
            placeholder="Enter note for this medicine (e.g. Take with warm water)"
            value={med.description || ""}
            onChange={(e) => updateMedicine(idx, "description", e.target.value)}
            className="h-10 rounded-xl bg-background border-border font-medium text-sm focus:ring-primary/20 shadow-sm"
          />
        </div>
      </div>

      {canRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => removeMedicine(idx)}
          className="absolute -top-2.5 -right-2.5 h-8 w-8 rounded-full bg-card text-muted-foreground hover:text-destructive shadow-md border border-border opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all font-bold"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  );
}
