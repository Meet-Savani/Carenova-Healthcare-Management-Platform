import { useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Plus, Search, Edit2, 
  Trash2, Save, X, ChevronDown 
} from "lucide-react";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import ClearableSearch from "@/components/ui/ClearableSearch";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

export default function AdminFAQ() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formData, setFormData] = useState({ question: "", answer: "" });

  const { data: faqs, isLoading } = useQuery({
    queryKey: ["admin-faqs"],
    queryFn: async () => {
      const res = await api.get("/admin/faqs");
      return res.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data) => api.post("/admin/faqs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-faqs"] });
      setIsAdding(false);
      setFormData({ question: "", answer: "" });
      toast.success("FAQ created successfully");
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => api.put(`/admin/faqs/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-faqs"] });
      setEditingId(null);
      toast.success("FAQ updated successfully");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => api.delete(`/admin/faqs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-faqs"] });
      toast.success("FAQ deleted successfully");
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const filteredFaqs = faqs?.filter(f => 
    f.question.toLowerCase().includes(search.toLowerCase()) || 
    f.answer.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout role="admin">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Knowledge Base</h1>
            <p className="text-sm text-muted-foreground font-medium mt-1">Manage public FAQs and patient guidance resources.</p>
          </div>
          <Button 
            onClick={() => { setIsAdding(true); setEditingId(null); setFormData({ question: "", answer: "" }); }}
            className="rounded-xl h-10 px-5 bg-primary text-white shadow-md shadow-primary/20 text-sm font-semibold gap-2"
          >
            <Plus className="w-4 h-4" /> Add New FAQ
          </Button>
        </header>

        <ClearableSearch
          value={search}
          onChange={setSearch}
          placeholder="Search knowledge base..."
          leftIcon={Search}
          inputClassName="h-11 rounded-xl bg-card border-border/50 text-sm font-medium shadow-sm focus:ring-primary/20"
        />

        <div className="grid gap-4">
          <AnimatePresence mode="popLayout">
            {isAdding && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-primary/5 border-2 border-dashed border-primary/20 rounded-2xl p-5"
              >
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-3">
                    <Input 
                      placeholder="Frequently Asked Question" 
                      className="h-11 rounded-xl bg-background focus:ring-primary/20 font-semibold"
                      value={formData.question}
                      onChange={(e) => setFormData({...formData, question: e.target.value})}
                      required
                    />
                    <Textarea 
                      placeholder="Comprehensive Answer" 
                      className="min-h-[110px] rounded-xl bg-background focus:ring-primary/20 font-medium leading-relaxed"
                      value={formData.answer}
                      onChange={(e) => setFormData({...formData, answer: e.target.value})}
                      required
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Button type="submit" className="h-10 px-5 rounded-xl font-semibold text-sm gap-2" disabled={createMutation.isPending}>
                      {createMutation.isPending ? <HeartbeatLoader className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                      Publish Entry
                    </Button>
                    <Button type="button" variant="ghost" className="h-10 px-5 rounded-xl font-semibold text-sm" onClick={() => setIsAdding(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </motion.div>
            )}

            {filteredFaqs?.map((faq) => (
              <Card key={faq._id} className="p-5 border border-border shadow-sm rounded-2xl bg-card hover:shadow-md transition-all duration-300 group">
                {editingId === faq._id ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <Input 
                      value={formData.question}
                      onChange={(e) => setFormData({...formData, question: e.target.value})}
                      className="h-11 rounded-xl font-semibold"
                      required
                    />
                    <Textarea 
                      value={formData.answer}
                      onChange={(e) => setFormData({...formData, answer: e.target.value})}
                      className="min-h-[100px] rounded-xl font-medium"
                      required
                    />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" className="rounded-lg gap-2" disabled={updateMutation.isPending}>
                        {updateMutation.isPending ? <HeartbeatLoader className="w-4 h-4" /> : <Save className="w-4 h-4" />} Save
                      </Button>
                      <Button type="button" variant="ghost" size="sm" className="rounded-lg" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="text-primary font-bold">?</span>
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-base font-bold text-foreground leading-tight">{faq.question}</h3>
                        <p className="text-sm text-muted-foreground font-medium leading-relaxed">{faq.answer}</p>
                      </div>
                    </div>
                    <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="h-8 w-8 rounded-lg hover:bg-primary/10 hover:text-primary transition-all"
                        onClick={() => { setEditingId(faq._id); setFormData({ question: faq.question, answer: faq.answer }); }}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="h-8 w-8 rounded-lg hover:bg-destructive/10 hover:text-destructive transition-all"
                        onClick={() => setDeleteTarget(faq)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}

            {isLoading && (
              <div className="text-center py-14 flex flex-col items-center justify-center">
                <HeartbeatLoader />
            </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Remove FAQ Entry"
        description="Are you sure you want to remove this FAQ entry from the knowledge base?"
        confirmLabel="Remove"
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
