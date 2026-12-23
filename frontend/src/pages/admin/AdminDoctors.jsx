import { useState, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, User, Upload, Search } from "lucide-react";
import { StarRatingDisplay } from "@/components/ui/StarRating";
import DoctorReviewsDialog from "@/components/reviews/DoctorReviewsDialog";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ClearableSearch from "@/components/ui/ClearableSearch";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { compressImage } from "@/utils/imageUtils";
import SmoothImage from "@/components/ui/SmoothImage";
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE } from "@/utils/passwordValidation";

export default function AdminDoctors() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reviewDoctor, setReviewDoctor] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", specialization: "", experience: "", consultationFee: "", bio: "" });

  const { data: doctors, isLoading } = useQuery({
    queryKey: ["admin-doctors"],
    queryFn: async () => {
      const response = await api.get("/appointments/doctors");
      return response.data || [];
    },
  });

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors || [];
    return (doctors || []).filter(
      (d) =>
        d.userId?.fullName?.toLowerCase().includes(q) ||
        d.userId?.email?.toLowerCase().includes(q) ||
        d.specialization?.toLowerCase().includes(q)
    );
  }, [doctors, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedDoctors,
  } = usePagination(filteredDoctors, 10);

  const resetForm = () => {
    setForm({ name: "", email: "", password: "", specialization: "", experience: "", consultationFee: "", bio: "" });
    setEditing(null);
    setImageFile(null);
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);
    const optimized = await compressImage(file);
    setImageFile(optimized);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append("fullName", form.name);
      fd.append("specialization", form.specialization);
      fd.append("experience", String(parseInt(form.experience, 10) || 0));
      fd.append("consultationFee", String(Number(form.consultationFee)));
      fd.append("bio", form.bio || "");
      if (imageFile) {
        fd.append("profileImage", imageFile);
      }

      if (editing) {
        await api.put(`/appointments/doctors/${editing._id}`, fd);
      } else {
        fd.append("email", form.email);
        fd.append("password", form.password);
        await api.post("/appointments/doctors", fd);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      queryClient.invalidateQueries({ queryKey: ["doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["all-doctors-public"] });
      queryClient.invalidateQueries({ queryKey: ["doctor-me-profile"] });
      toast({ title: editing ? "Doctor updated" : "Doctor added" });
      setOpen(false);
      resetForm();
    },
    onError: (err) => {
      toast({ title: "Error", description: err.response?.data?.message || err.message || "An error occurred", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/appointments/doctors/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      toast({ title: "Doctor deleted" });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast({ title: "Error", description: err.response?.data?.message || err.message || "Failed to delete doctor", variant: "destructive" });
    },
  });

  const openEdit = (d) => {
    setEditing(d);
    setForm({
      name: d.userId?.fullName || "",
      email: d.userId?.email || "",
      password: "",
      specialization: d.specialization,
      experience: String(d.experience),
      consultationFee: d.consultationFee != null ? String(d.consultationFee) : "",
      bio: d.bio || "",
    });
    setImageFile(null);
    setImagePreview(d.profileImage || "");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setOpen(true);
  };

  return (
    <DashboardLayout role="admin">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Manage Doctors</h1>
        <div className="flex flex-wrap items-center gap-3">
          <ClearableSearch
            value={search}
            onChange={setSearch}
            placeholder="Search doctor name or email..."
            leftIcon={Search}
            className="w-full sm:w-64"
            inputClassName="h-10 rounded-xl border-border bg-card text-sm"
          />
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="h-10 rounded-xl px-4 text-sm font-semibold shrink-0"><Plus className="h-4 w-4 mr-2" /> Add Doctor</Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Doctor" : "Add Doctor"}</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editing && !isStrongPassword(form.password)) {
                  toast({ title: "Weak password", description: PASSWORD_REQUIREMENTS_MESSAGE, variant: "destructive" });
                  return;
                }
                saveMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Name</Label>
                <Input className="h-9 rounded-xl" placeholder="Enter doctor full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              {editing ? (
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Email (Read-only)</Label>
                  <Input
                    className="h-9 rounded-xl opacity-75 cursor-not-allowed"
                    type="email"
                    value={form.email?.toLowerCase() || ""}
                    readOnly
                    disabled
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Email</Label>
                    <Input className="h-9 rounded-xl" type="email" placeholder="Enter doctor email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Password</Label>
                    <Input className="h-9 rounded-xl" type="password" placeholder="Min. 8 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Specialization</Label>
                  <Input className="h-9 rounded-xl" placeholder="Enter specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Experience (years)</Label>
                  <Input className="h-9 rounded-xl" type="number" min="0" placeholder="Years" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Appointment Fee (Rs.)</Label>
                  <Input className="h-9 rounded-xl" type="number" min="1" step="1" placeholder="Amount in Rs." value={form.consultationFee} onChange={(e) => setForm({ ...form, consultationFee: e.target.value })} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Profile Picture</Label>
                <div className="flex items-center gap-3 p-2.5 rounded-xl border border-border bg-muted/30">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center overflow-hidden border border-border shrink-0">
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <User className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 rounded-lg text-xs font-semibold gap-1.5"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {imageFile ? "Change Photo" : "Upload Photo"}
                    </Button>
                    <p className="text-[11px] text-muted-foreground truncate mt-1">
                      {imageFile ? imageFile.name : editing ? "Upload a new photo to replace current" : "JPG, PNG, or WEBP image"}
                    </p>
                  </div>
                </div>
              </div>
              <Button type="submit" className="w-full h-10 rounded-xl" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : editing ? "Update" : "Add Doctor"}
              </Button>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Doctor Identity</th>
                <th className="text-left px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Medical Area</th>
                <th className="text-left px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Clinical Exp</th>
                <th className="text-left px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Fee</th>
                <th className="text-left px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Rating</th>
                <th className="text-center px-4 py-3.5 font-bold text-muted-foreground uppercase tracking-wider text-xs">Management</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
               {isLoading ? (
                 <tr><td colSpan={6} className="p-10 text-center text-muted-foreground font-semibold text-xs uppercase tracking-wider">Loading Doctors...</td></tr>
               ) : paginatedDoctors.length === 0 ? (
                 <tr><td colSpan={6} className="p-10 text-center text-muted-foreground font-semibold text-sm">No matching doctors found.</td></tr>
               ) : (
                 paginatedDoctors.map((d) => (
                <tr key={d._id} className="hover:bg-muted/35 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center overflow-hidden border border-primary/10 shrink-0">
                        {d.profileImage ? <SmoothImage src={d.profileImage} alt="" className="w-full h-full object-cover" /> : <User className="h-4 w-4 text-primary" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-foreground text-sm tracking-tight whitespace-nowrap">{d.userId?.fullName || "Doctor"}</p>
                        <p className="text-xs font-medium text-muted-foreground truncate">{d.userId?.email?.toLowerCase() || "N/A"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant="secondary" className="bg-primary/5 text-primary border-none font-semibold px-2.5 py-0.5 rounded-lg text-xs whitespace-nowrap">
                      {d.specialization}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-muted-foreground text-sm whitespace-nowrap">{d.experience} Years Active</td>
                  <td className="px-4 py-3.5 font-bold text-primary text-sm whitespace-nowrap">Rs. {(Number(d.consultationFee) || 1500).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {d.ratingCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setReviewDoctor(d)}
                        title="View patient reviews"
                        className="inline-flex cursor-pointer hover:opacity-80 transition-opacity"
                      >
                        <StarRatingDisplay rating={d.averageRating} count={d.ratingCount} size="sm" />
                      </button>
                    ) : (
                      <StarRatingDisplay rating={d.averageRating} count={d.ratingCount} size="sm" />
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(d)} className="h-8 w-8 rounded-lg hover:bg-white dark:hover:bg-muted hover:shadow-sm text-muted-foreground hover:text-primary transition-all">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-destructive/5 text-muted-foreground hover:text-destructive transition-all" onClick={() => setDeleteTarget(d)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
                 ))
               )}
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
          itemLabel="doctors"
        />
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Remove Doctor"
        description={`Are you sure you want to permanently remove ${deleteTarget?.userId?.fullName || "this doctor"} from the system? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />

      <DoctorReviewsDialog
        open={Boolean(reviewDoctor)}
        onOpenChange={(val) => !val && setReviewDoctor(null)}
        doctor={reviewDoctor}
      />
    </DashboardLayout>
  );
}
