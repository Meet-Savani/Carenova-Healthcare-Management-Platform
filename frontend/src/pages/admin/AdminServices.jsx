import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Heart, Brain, Bone, Baby, Eye, Stethoscope, Activity, ShieldCheck, Search } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ClearableSearch from "@/components/ui/ClearableSearch";
import DataPagination from "@/components/ui/DataPagination";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { usePagination } from "@/hooks/usePagination";

const iconsMap = {
  Heart: Heart,
  Brain: Brain,
  Bone: Bone,
  Baby: Baby,
  Eye: Eye,
  Stethoscope: Stethoscope,
  Activity: Activity,
  ShieldCheck: ShieldCheck
};

export default function AdminServices() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", icon: "Stethoscope" });

  const { data: services, isLoading } = useQuery({
    queryKey: ["admin-services"],
    queryFn: async () => {
      const response = await api.get("/content/services");
      return response.data || [];
    },
  });

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = services || [];
    if (!q) return list;
    return list.filter(
      (s) =>
        s.title?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q)
    );
  }, [services, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedServices,
  } = usePagination(filteredServices, 9);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        await api.put(`/content/services/${editing._id}`, form);
      } else {
        await api.post("/content/services", form);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
      toast({ title: editing ? "Service updated" : "Service added" });
      setOpen(false);
      setForm({ title: "", description: "", icon: "Stethoscope" });
      setEditing(null);
    },
    onError: (err) => toast({ title: "Error", description: err.message || "An error occurred", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/content/services/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
      toast({ title: "Service deleted" });
    },
  });

  return (
    <DashboardLayout role="admin">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Manage Services</h1>
        <div className="flex flex-wrap items-center gap-3">
          <ClearableSearch
            value={search}
            onChange={setSearch}
            placeholder="Search services..."
            leftIcon={Search}
            className="w-full sm:w-64"
            inputClassName="h-10 rounded-xl border-border bg-card text-sm"
          />
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); setForm({ title: "", description: "", icon: "Stethoscope" }); } }}>
            <DialogTrigger asChild><Button className="h-10 rounded-xl px-4 text-sm font-semibold shrink-0"><Plus className="h-4 w-4 mr-2" /> Add Service</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "Edit Service" : "Add Service"}</DialogTitle></DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
              <div><Label>Title</Label><Input placeholder="Enter service title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
              <div><Label>Description</Label><Textarea placeholder="Enter service description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></div>
              <div><Label>Icon Name</Label><p className="text-[10px] text-muted-foreground mb-1 italic">Options: Heart, Brain, Bone, Baby, Eye, Stethoscope, Activity, ShieldCheck</p><Input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="e.g. Heart" /></div>
              <Button type="submit" className="w-full h-10 rounded-xl bg-primary text-white shadow-md shadow-primary/20 font-semibold uppercase tracking-wider text-xs" disabled={saveMutation.isPending}>{saveMutation.isPending ? "Saving..." : "Save Service Configuration"}</Button>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {isLoading ? (
          <div className="md:col-span-3 flex justify-center py-14">
            <HeartbeatLoader />
          </div>
        ) : paginatedServices.map((s) => {
          const iconKey = Object.keys(iconsMap).find(k => k.toLowerCase() === (s.icon || "").toLowerCase());
          const IconComponent = iconsMap[iconKey] || Stethoscope;
          return (
            <div key={s._id} className="bg-card p-5 rounded-2xl border border-border shadow-sm hover:shadow-md transition-all group relative">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 group-hover:scale-105 transition-all duration-300">
                  <IconComponent className="w-6 h-6 text-primary" />
                </div>
                <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-300">
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all border border-border/50 hover:border-primary/20 bg-card" onClick={() => { setEditing(s); setForm({ title: s.title, description: s.description, icon: s.icon || "Stethoscope" }); setOpen(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all border border-border/50 hover:border-destructive/20 bg-card" onClick={() => setDeleteTarget(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              
              <h3 className="text-lg font-bold text-foreground mb-1.5 leading-tight tracking-tight">{s.title}</h3>
              <p className="text-sm font-medium text-muted-foreground leading-relaxed italic opacity-80">{s.description}</p>
            </div>
          );
        })}
      </div>

      {filteredServices.length > 0 && (
        <div className="mt-5">
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[9, 18, 27, 45]}
            itemLabel="services"
            className="rounded-2xl border border-border bg-card"
          />
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Service"
        description={`Are you sure you want to delete "${deleteTarget?.title || "this service"}"?`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget._id, { onSettled: () => setDeleteTarget(null) });
          }
        }}
      />
    </DashboardLayout>
  );
}
