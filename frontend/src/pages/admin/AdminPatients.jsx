import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Pencil, Trash2, Search, Mail, Phone, Calendar as CalendarIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import ClearableSearch from "@/components/ui/ClearableSearch";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import SmoothImage from "@/components/ui/SmoothImage";

export default function AdminPatients() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "" });

  const { data: patients, isLoading } = useQuery({
    queryKey: ["admin-patients"],
    queryFn: async () => {
      const response = await api.get("/auth/admin/patients");
      return response.data || [];
    },
  });

  const filteredPatients = patients?.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q) ||
      p._id?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q)
    );
  }) || [];

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPatients,
  } = usePagination(filteredPatients, 10);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editing) {
        throw new Error("Admin cannot register new patients directly.");
      }
      await api.put(`/auth/admin/users/${editing._id}`, {
        fullName: form.fullName,
        phone: form.phone,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-patients"] });
      toast({ title: "Patient updated" });
      setOpen(false);
      setEditing(null);
      setForm({ fullName: "", email: "", phone: "" });
    },
    onError: (err) => {
      toast({ title: "Error", description: err.response?.data?.message || err.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/auth/admin/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-patients"] });
      toast({ title: "Patient record deleted" });
      setDeleteTarget(null);
    },
  });

  const openEdit = (p) => {
    setEditing(p);
    setForm({ fullName: p.fullName || "", email: p.email || "", phone: p.phone || "" });
    setOpen(true);
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
             <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Patient Directory</h1>
             <p className="text-sm text-muted-foreground font-medium mt-1">Manage hospital patient records and registrations.</p>
          </div>
          
          <div className="flex items-center gap-3">
            <ClearableSearch
              value={search}
              onChange={setSearch}
              placeholder="Search name or ID..."
              leftIcon={Search}
              className="w-full md:w-64"
              inputClassName="h-10 rounded-xl border-border bg-card text-sm"
            />

            <Dialog open={open && Boolean(editing)} onOpenChange={(v) => { setOpen(v); if(!v) { setEditing(null); setForm({ fullName: "", email: "", phone: "" }); } }}>
              <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border-none p-5 sm:p-6 bg-card text-foreground">
                <DialogHeader className="mb-4">
                  <DialogTitle className="text-xl font-bold">Update Patient</DialogTitle>
                </DialogHeader>
                <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
                   <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Full Identity</Label>
                      <Input value={form.fullName} onChange={(e) => setForm({...form, fullName: e.target.value})} required className="h-11 rounded-xl bg-muted border-none font-medium" />
                   </div>
                   <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Email (Read-only)</Label>
                      <Input type="email" value={form.email?.toLowerCase() || ""} readOnly disabled className="h-11 rounded-xl bg-muted border-none font-medium opacity-75 cursor-not-allowed" />
                   </div>
                   <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Mobile Contact</Label>
                      <Input value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} className="h-11 rounded-xl bg-muted border-none font-medium" />
                   </div>
                   <Button type="submit" className="w-full h-11 rounded-xl bg-primary text-white font-semibold text-sm shadow-md shadow-primary/20" disabled={saveMutation.isPending}>
                      {saveMutation.isPending ? "Processing..." : "Authorize Changes"}
                   </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </header>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
           <div className="overflow-x-auto">
             <table className="w-full text-left">
              <thead>
                 <tr className="bg-muted/50 text-muted-foreground text-xs font-bold uppercase tracking-wider border-b border-border">
                    <th className="px-5 py-3.5">Patient Identity</th>
                    <th className="px-5 py-3.5">Contact & Access</th>
                    <th className="px-5 py-3.5">Registration Date</th>
                    <th className="px-5 py-3.5 text-center">Administrative Control</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-border">
                 {isLoading ? (
                   <tr><td colSpan={4} className="p-12 text-center text-muted-foreground uppercase font-bold tracking-wider text-xs">Compiling Records...</td></tr>
                 ) : filteredPatients?.length === 0 ? (
                   <tr><td colSpan={4} className="p-12 text-center text-muted-foreground font-semibold text-sm">No matching records indexed.</td></tr>
                 ) : (
                   paginatedPatients.map((p) => (
                     <tr key={p._id} className="group hover:bg-muted/35 transition-colors">
                        <td className="px-5 py-4 text-foreground">
                           <div className="flex items-center gap-3.5">
                              {p.avatarUrl ? (
                                <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="w-10 h-10 rounded-xl group-hover:scale-105 transition-transform duration-300 overflow-hidden border border-border shrink-0">
                                  <SmoothImage src={p.avatarUrl} alt="" className="w-full h-full object-cover" />
                                </motion.div>
                              ) : (
                                <InitialsAvatar name={p.fullName} className="w-10 h-10 rounded-xl group-hover:scale-105 transition-transform duration-300 shrink-0" />
                              )}
                              <div>
                                 <p className="font-bold text-foreground text-sm sm:text-base tracking-tight whitespace-nowrap">{p.fullName}</p>
                                 <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider whitespace-nowrap">PFID: {p._id.slice(-6)}</p>
                              </div>
                           </div>
                        </td>
                        <td className="px-5 py-4">
                           <div className="space-y-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-2 group-hover:text-foreground transition-colors"><Mail className="w-3.5 h-3.5 text-primary/40" /> {p.email?.toLowerCase()}</p>
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-2 group-hover:text-foreground transition-colors"><Phone className="w-3.5 h-3.5 text-primary/40" /> {p.phone || "No contact"}</p>
                           </div>
                        </td>
                        <td className="px-5 py-4">
                           <p className="text-xs font-medium text-muted-foreground flex items-center gap-2 tracking-tight"><CalendarIcon className="w-3.5 h-3.5 text-primary/40" /> {formatDate(p.createdAt)}</p>
                        </td>
                        <td className="px-5 py-4 text-center">
                           <div className="flex items-center justify-center gap-2">
                              <Button variant="ghost" size="icon" onClick={() => openEdit(p)} className="h-8 w-8 rounded-lg hover:bg-white dark:hover:bg-muted hover:shadow-sm text-muted-foreground hover:text-primary transition-all">
                                 <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(p)} className="h-8 w-8 rounded-lg hover:bg-destructive/5 text-muted-foreground hover:text-destructive transition-all">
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
             itemLabel="patients"
           />
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Patient Record"
        description={`Are you sure you want to permanently remove ${deleteTarget?.fullName || "this patient"}? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </DashboardLayout>
  );
}
