import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { StarRatingDisplay, InteractiveStarRating } from "@/components/ui/StarRating";
import { formatDate } from "@/utils/dateUtils";
import { Star, Pencil, Trash2, User, Stethoscope, Calendar } from "lucide-react";

export default function AppointmentReviewDialog({
  open,
  onOpenChange,
  appointment,
  canManage = false,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open && appointment) {
      setIsEditing(false);
      setRating(Number(appointment.rating) || 5);
      setReviewText(appointment.review || "");
    }
  }, [open, appointment]);

  const invalidateReviewQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["patient-all-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["doctor-all-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["admin-all-appointments"] });
    queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
    queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
    queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
    queryClient.invalidateQueries({ queryKey: ["doctor-me-profile"] });
    queryClient.invalidateQueries({ queryKey: ["doctor-reviews"] });
    queryClient.invalidateQueries({ queryKey: ["public-stats"] });
  };

  const handleSaveEdit = async () => {
    if (!appointment?._id) return;
    if (rating < 1 || rating > 5) {
      toast({ title: "Please select a rating between 1 and 5", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      await api.put(`/appointments/appointments/${appointment._id}/review`, {
        rating,
        review: reviewText,
      });
      toast({ title: "Review Updated", description: "Your review changes have been saved." });
      invalidateReviewQueries();
      setIsEditing(false);
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Failed to update review",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!appointment?._id) return;
    setDeleting(true);
    try {
      await api.delete(`/appointments/appointments/${appointment._id}/review`);
      toast({ title: "Review Deleted", description: "Your consultation review has been removed." });
      invalidateReviewQueries();
      setConfirmDeleteOpen(false);
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Failed to delete review",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (!appointment) return null;

  const doctorName = appointment.doctorId?.userId?.fullName || "Specialist";
  const patientName = appointment.patientId?.fullName || "Patient";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold inline-flex items-center gap-2">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              {isEditing ? "Edit Consultation Review" : "Consultation Review"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                  <Stethoscope className="w-3.5 h-3.5 text-primary" />
                  Dr. {doctorName.replace(/^Dr\.?\s+/i, "")}
                </span>
                <span className="inline-flex items-center gap-1 text-muted-foreground font-medium">
                  <Calendar className="w-3 h-3" />
                  {formatDate(appointment.date)} • {appointment.time}
                </span>
              </div>
              <p className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
                <User className="w-3.5 h-3.5 text-primary/70" />
                Patient: <span className="font-semibold text-foreground">{patientName}</span>
              </p>
            </div>

            {isEditing && canManage ? (
              <>
                <div className="space-y-2 text-center">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                    Update Rating
                  </Label>
                  <InteractiveStarRating value={rating} onChange={setRating} />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Review Details</Label>
                  <Textarea
                    rows={3}
                    placeholder="Share your experience with the doctor..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Rating Score
                  </span>
                  <StarRatingDisplay rating={appointment.rating} count={1} variant="badge" />
                </div>

                <div className="p-3.5 rounded-xl bg-background border border-border space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Patient Feedback
                  </p>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                    {appointment.review?.trim()
                      ? appointment.review
                      : "No written comment provided."}
                  </p>
                  {(appointment.ratedAt || appointment.updatedAt) && (
                    <p className="text-[11px] text-muted-foreground pt-1">
                      Recorded on {formatDate(appointment.ratedAt || appointment.updatedAt)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {canManage ? (
              isEditing ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => {
                      setIsEditing(false);
                      setRating(Number(appointment.rating) || 5);
                      setReviewText(appointment.review || "");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="rounded-xl bg-primary text-white font-semibold"
                    onClick={handleSaveEdit}
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl text-primary border-primary/30 hover:bg-primary/10 gap-1.5"
                      onClick={() => setIsEditing(true)}
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => onOpenChange(false)}
                  >
                    Close
                  </Button>
                </>
              )
            ) : (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl ml-auto"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {canManage && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          onOpenChange={setConfirmDeleteOpen}
          title="Delete Review"
          description="Are you sure you want to delete your rating and review for this consultation? You can rate the consultation again later if you choose."
          confirmLabel="Delete"
          loading={deleting}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
