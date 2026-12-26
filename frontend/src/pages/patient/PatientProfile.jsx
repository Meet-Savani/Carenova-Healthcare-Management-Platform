import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  Edit3, Save, X, Activity, CheckCircle2, Camera,
  User, Mail, Phone, Calendar
} from "lucide-react";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import api from "@/services/api";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import { compressImage, preloadImage } from "@/utils/imageUtils";

export default function PatientProfile() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || "");
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    fullName: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
    age: user?.age || "",
  });

  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || "",
        email: user.email || "",
        phone: user.phone || "",
        age: user.age || "",
      });
      setAvatarPreview(user.avatarUrl || "");
    }
  }, [user]);

  const validate = () => {
    if (formData.fullName.length < 3) {
      toast({ title: "Validation Error", description: "Full name must be at least 3 characters.", variant: "destructive" });
      return false;
    }
    if (formData.phone && !/^\+?[0-9\s-]{7,}$/.test(formData.phone)) {
      toast({ title: "Validation Error", description: "Please enter a valid phone number.", variant: "destructive" });
      return false;
    }
    if (formData.age && (Number(formData.age) < 0 || Number(formData.age) > 120)) {
      toast({ title: "Validation Error", description: "Please enter a valid age (0-120).", variant: "destructive" });
      return false;
    }
    return true;
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await api.put("/auth/profile", {
        fullName: formData.fullName,
        phone: formData.phone,
        age: Number(formData.age) || undefined
      });
      setUser({ ...user, ...res.data });
      setIsEditing(false);
      toast({ title: "Profile Updated!", description: "Your details have been saved successfully." });
    } catch (err) {
      toast({ title: "Update Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarChange = async (e) => {
    if (!isEditing) return;
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }

    // Local preview
    const previousPreview = avatarPreview;
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target.result);
    reader.readAsDataURL(file);

    // Upload
    setAvatarLoading(true);
    try {
      const optimizedFile = await compressImage(file);
      const formData = new FormData();
      formData.append("avatar", optimizedFile);
      const res = await api.post("/auth/profile/avatar", formData);
      await preloadImage(res.data.avatarUrl);
      const updatedUser = { ...user, ...res.data };
      setUser(updatedUser);
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setAvatarPreview(res.data.avatarUrl);
      toast({ title: "Photo Updated!", description: "Your profile picture has been updated." });
    } catch (err) {
      setAvatarPreview(previousPreview);
      toast({ title: "Upload Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    } finally {
      setAvatarLoading(false);
    }
  };

  return (
    <DashboardLayout role="patient">
      <div className="max-w-4xl mx-auto py-2">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden"
        >
          {/* Cover */}
          <div className="h-28 bg-gradient-to-r from-primary via-primary/80 to-secondary relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(255,255,255,0.15),transparent)]" />
          </div>

          {/* Avatar & Name */}
          <div className="px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 mb-6">
              <div className="relative group w-24 h-24 flex-shrink-0">
                <div
                  onClick={() => {
                    if (!isEditing && avatarPreview) setPhotoViewerOpen(true);
                  }}
                  className={`w-24 h-24 rounded-2xl border-4 border-card shadow-lg overflow-hidden bg-muted ${
                    !isEditing && avatarPreview ? "cursor-zoom-in" : ""
                  }`}
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <InitialsAvatar name={user?.fullName} size="xl" className="w-full h-full border-none" />
                  )}
                </div>
                {isEditing && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={avatarLoading}
                      className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      {avatarLoading ? (
                        <HeartbeatLoader />
                      ) : (
                        <Camera className="w-6 h-6 text-white" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={avatarLoading}
                      className="absolute -bottom-1.5 -right-1.5 w-8 h-8 bg-primary rounded-xl flex items-center justify-center shadow-md hover:scale-105 transition-transform border-2 border-card cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-white" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                  </>
                )}
              </div>
              <div className="flex-1 pb-1">
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">{user?.fullName}</h1>
                <p className="text-muted-foreground text-xs font-medium mt-0.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" /> Verified Patient Profile
                </p>
              </div>
              {!isEditing && (
                <Button
                  onClick={() => setIsEditing(true)}
                  variant="outline"
                  className="rounded-xl px-4 h-9 gap-2 text-xs font-semibold border-border hover:bg-muted self-start sm:self-end"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                </Button>
              )}
            </div>

            {/* Form */}
            <form onSubmit={handleUpdate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    disabled={!isEditing}
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="h-11 rounded-xl pl-10 font-medium text-sm"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email (Read-only)</Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    readOnly
                    disabled
                    value={formData.email?.toLowerCase()}
                    className="h-11 rounded-xl pl-10 font-medium text-sm opacity-80 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Phone Number <span className="normal-case font-medium opacity-75">(Optional)</span></Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    disabled={!isEditing}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="h-11 rounded-xl pl-10 font-medium text-sm"
                    placeholder="Enter mobile number"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Age <span className="normal-case font-medium opacity-75">(Optional)</span></Label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    type="number"
                    disabled={!isEditing}
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    className="h-11 rounded-xl pl-10 font-medium text-sm"
                    placeholder="Enter age in years"
                    min="0" max="120"
                  />
                </div>
              </div>

              <AnimatePresence>
                {isEditing && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="md:col-span-2 flex justify-end gap-3 pt-2"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading}
                      onClick={() => setIsEditing(false)}
                      className="rounded-xl px-5 h-10 gap-2 text-xs font-semibold"
                    >
                      <X className="w-4 h-4" /> Discard
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="rounded-xl px-5 h-10 gap-2 bg-primary text-white text-xs font-semibold shadow-md shadow-primary/20"
                    >
                      {loading ? <HeartbeatLoader /> : <Save className="w-4 h-4" />}
                      {loading ? "Saving..." : "Save Changes"}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </div>
        </motion.div>
      </div>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {photoViewerOpen && avatarPreview && (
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
                    src={avatarPreview}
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
