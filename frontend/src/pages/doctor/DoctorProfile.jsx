import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { compressImage, preloadImage } from "@/utils/imageUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { 
  User, Mail, Briefcase, GraduationCap, FileText, 
  Edit3, Save, X, Activity, DollarSign, Calendar, 
  Trash2, Plus, Clock, Camera
} from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import DoctorReviewsDialog from "@/components/reviews/DoctorReviewsDialog";

export default function DoctorProfile() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [newUnavail, setNewUnavail] = useState({ date: "", time: "09:00 AM" });

  const { data: doctor, isLoading: doctorLoading, refetch } = useQuery({
    queryKey: ["doctor-me-profile", user?._id],
    queryFn: async () => {
      const response = await api.get("/appointments/doctor/me");
      return response.data;
    },
    enabled: !!user,
  });

  const [formData, setFormData] = useState({
    fullName: user?.fullName || "",
    specialization: "",
    experience: 0,
    bio: "",
    consultationFee: 1500,
  });

  const [imageLoading, setImageLoading] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (doctor) {
      setFormData({
        fullName: user?.fullName || "",
        specialization: doctor?.specialization || "",
        experience: doctor?.experience || 0,
        bio: doctor?.bio || "",
        consultationFee: doctor?.consultationFee || 1500,
      });
      setImagePreview(doctor.profileImage || user?.avatarUrl || "");
    }
  }, [doctor, user]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    const numericFee = Number(formData.consultationFee);
    if (!Number.isFinite(numericFee) || numericFee <= 0) {
      toast({
        title: "Invalid Fee",
        description: "Appointment fee must be greater than Rs. 0.",
        variant: "destructive",
      });
      return;
    }
    try {
      await api.put(`/appointments/doctors/${doctor._id}`, {
        ...formData,
        consultationFee: numericFee,
      });
      setIsEditing(false);
      toast({ title: "Profile Updated Successfully!" });
      queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-self"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-me-profile"] });
      await refetch();
    } catch (err) {
      toast({ title: "Update Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    }
  };

  const handleImageChange = async (e) => {
    if (!isEditing) return;
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }

    const previousPreview = imagePreview;
    // Preview
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);

    setImageLoading(true);
    try {
      const optimizedFile = await compressImage(file);
      const fd = new FormData();
      fd.append("profileImage", optimizedFile);
      const res = await api.post("/appointments/doctor/profile-image", fd);
      await preloadImage(res.data.profileImage);
      setImagePreview(res.data.profileImage);

      // Update AuthContext and localStorage to reflect new avatar globally
      setUser(prev => {
        const updated = { ...prev, avatarUrl: res.data.profileImage };
        localStorage.setItem("user", JSON.stringify(updated));
        return updated;
      });

      toast({ title: "Profile Image Updated!" });
      queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      await refetch();
    } catch (err) {
      setImagePreview(previousPreview);
      toast({ title: "Upload Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    } finally {
      setImageLoading(false);
    }
  };

  const addUnavailability = async () => {
    if (!newUnavail.date || !newUnavail.time) return;
    try {
      const updatedSlots = [...(doctor.unavailableSlots || []), newUnavail];
      await api.put(`/appointments/doctors/${doctor._id}`, { unavailableSlots: updatedSlots });
      await refetch();
      setNewUnavail({ date: "", time: "09:00 AM" });
      toast({ title: "Slot Marked Unavailable" });
    } catch (err) {
      toast({ title: "Action Failed", variant: "destructive" });
    }
  };

  const removeUnavailability = async (index) => {
    try {
      const updatedSlots = doctor.unavailableSlots.filter((_, i) => i !== index);
      await api.put(`/appointments/doctors/${doctor._id}`, { unavailableSlots: updatedSlots });
      await refetch();
      toast({ title: "Slot Made Available" });
    } catch (err) {
      toast({ title: "Action Failed", variant: "destructive" });
    }
  };

  const timeSlots = [
    "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
    "12:00 PM", "12:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM",
    "07:00 PM", "07:30 PM"
  ];

  if (!user || doctorLoading) {
    return (
      <DashboardLayout role="doctor">
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <HeartbeatLoader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="doctor">
      <div className="space-y-6">
        <header>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
          >
            Physician Profile
          </motion.h1>
          <p className="text-sm text-muted-foreground font-medium mt-1">Maintain your professional clinical identity and credentials.</p>
        </header>

        <Card className="shadow-sm rounded-2xl overflow-hidden bg-card border border-border">
          <CardHeader className="p-6 pb-3">
             <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="relative group">
                  <div
                    onClick={() => {
                      if (isEditing && !imageLoading) {
                        fileInputRef.current?.click();
                      } else if (!isEditing && imagePreview) {
                        setPhotoViewerOpen(true);
                      }
                    }}
                    className={`w-28 h-28 rounded-2xl bg-muted flex items-center justify-center border-2 border-background shadow-md overflow-hidden transition-transform duration-300 ${
                      isEditing
                        ? "cursor-pointer group-hover:scale-105"
                        : imagePreview
                          ? "cursor-zoom-in group-hover:scale-105"
                          : ""
                    }`}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-muted-foreground" />
                    )}
                    {isEditing && (
                      <div className={`absolute inset-0 rounded-2xl bg-black/45 flex items-center justify-center transition-opacity ${imageLoading ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                        <Camera className="w-6 h-6 text-white" />
                      </div>
                    )}
                  </div>
                  {isEditing && (
                    <>
                      <button
                        type="button"
                        disabled={imageLoading}
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute -bottom-1.5 -right-1.5 w-9 h-9 bg-primary rounded-xl flex items-center justify-center cursor-pointer shadow-md hover:scale-105 transition-transform border-2 border-background disabled:opacity-60"
                      >
                        <Camera className="w-4 h-4 text-white" />
                      </button>
                      <input ref={fileInputRef} type="file" className="hidden" onChange={handleImageChange} accept="image/*" />
                    </>
                  )}
                </div>
                
                <div className="text-center md:text-left">
                  <h2 className="text-2xl font-bold text-foreground tracking-tight">{user?.fullName}</h2>
                  <p className="text-primary font-semibold uppercase tracking-wider text-xs mt-1">{formData.specialization || "Clinical Specialist"}</p>
                  <button
                    type="button"
                    onClick={() => setReviewsOpen(true)}
                    title="View patient reviews"
                    className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15 transition-colors cursor-pointer"
                  >
                    <StarRatingDisplay rating={doctor?.averageRating} count={doctor?.ratingCount} size="sm" />
                  </button>
                </div>
             </div>
          </CardHeader>

          <CardContent className="p-6 pt-3">
            <form onSubmit={handleUpdate} className="space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email (Read-only)</Label>
                <Input
                  readOnly
                  disabled
                  value={user?.email?.toLowerCase() || ""}
                  className="h-11 rounded-xl bg-muted/40 border-border font-medium px-4 text-sm text-foreground opacity-80 cursor-not-allowed"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Medical Specialization</Label>
                  <Input 
                    disabled={!isEditing} 
                    value={formData.specialization}
                    onChange={(e) => setFormData({...formData, specialization: e.target.value})}
                    placeholder="Enter medical specialization"
                    className="h-11 rounded-xl bg-muted/40 border-border font-medium focus:bg-background transition-all px-4 text-sm text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Years of Experience <span className="normal-case font-medium opacity-75">(Optional)</span></Label>
                  <Input 
                    disabled={!isEditing} 
                    type="number"
                    value={formData.experience}
                    onChange={(e) => setFormData({...formData, experience: e.target.value})}
                    placeholder="Enter years of experience"
                    className="h-11 rounded-xl bg-muted/40 border-border font-medium focus:bg-background transition-all px-4 text-sm text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Appointment Consultation Fee (Rs.)</Label>
                <Input 
                  disabled={!isEditing} 
                  type="number"
                  min="1"
                  step="1"
                  value={formData.consultationFee}
                  onChange={(e) => setFormData({...formData, consultationFee: e.target.value})}
                  className="h-11 rounded-xl bg-muted/40 border-border font-medium focus:bg-background transition-all px-4 text-sm text-foreground"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Clinical Bio / Philosophy <span className="normal-case font-medium opacity-75">(Optional)</span></Label>
                <Textarea 
                  disabled={!isEditing} 
                  value={formData.bio}
                  onChange={(e) => setFormData({...formData, bio: e.target.value})}
                  className="rounded-xl bg-muted/40 border-border font-medium focus:bg-background transition-all p-4 min-h-[100px] text-sm text-foreground"
                />
              </div>

              <div className="flex justify-end gap-3 pt-5 border-t border-border">
                {!isEditing ? (
                  <Button 
                    type="button" 
                    onClick={() => setIsEditing(true)}
                    className="rounded-xl h-10 px-6 bg-primary hover:bg-primary/90 text-white font-semibold text-xs uppercase tracking-wider shadow-md flex gap-2"
                  >
                    <Edit3 className="w-4 h-4" /> Edit Profile
                  </Button>
                ) : (
                  <>
                    <Button 
                      type="button" 
                      variant="ghost" 
                      onClick={() => setIsEditing(false)}
                      className="rounded-xl h-10 px-5 font-semibold uppercase text-xs tracking-wider border border-border text-muted-foreground hover:bg-muted"
                    >
                      Discard
                    </Button>
                    <Button 
                      type="submit"
                      className="rounded-xl h-10 px-6 bg-foreground text-background dark:bg-slate-800 dark:text-foreground hover:bg-foreground/90 font-semibold uppercase text-xs tracking-wider shadow-md gap-2"
                    >
                      <Save className="w-4 h-4" /> Save Changes
                    </Button>
                  </>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <DoctorReviewsDialog
        open={reviewsOpen}
        onOpenChange={setReviewsOpen}
        doctor={doctor ? { ...doctor, userId: { ...(doctor.userId || {}), fullName: user?.fullName } } : null}
      />

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {photoViewerOpen && imagePreview && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setPhotoViewerOpen(false)}
                className="fixed inset-0 z-[10000] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
              >
                <motion.div
                  initial={{ scale: 0.55, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.55, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 280, damping: 24 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[min(78vw,340px)] aspect-square rounded-full overflow-hidden ring-4 ring-white/25 shadow-[0_24px_80px_rgba(0,0,0,0.65)] bg-zinc-900 cursor-default"
                >
                  <img
                    src={imagePreview}
                    alt={user?.fullName || "Profile photo"}
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </DashboardLayout>
  );
}
