import { useState, useRef, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Edit2,
  Trash2,
  Calendar,
  CheckCircle2,
  XCircle,
  Globe,
  EyeOff,
  Heart,
  Bookmark,
  MessageSquare,
  BookOpen,
} from "lucide-react";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import SmoothImage from "@/components/ui/SmoothImage";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import { compressImage } from "@/utils/imageUtils";
import { getBlogStatusMeta } from "@/utils/statusStyles";
import BlogEditorForm from "@/components/blogs/BlogEditorForm";
import BlogFilterBar, { sortBlogs } from "@/components/blogs/BlogFilterBar";

const INITIAL_FORM = {
  title: "",
  content: "",
  image: "",
  author: "Admin",
  commentsEnabled: true,
};

const FILTER_TABS = [
  { key: "all", label: "All Articles" },
  { key: "pending", label: "Pending Review", dotClass: "bg-amber-500" },
  { key: "approved", label: "Approved", dotClass: "bg-blue-500" },
  { key: "published", label: "Published", dotClass: "bg-emerald-500" },
  { key: "draft", label: "Drafts", dotClass: "bg-slate-500" },
  { key: "rejected", label: "Rejected", dotClass: "bg-red-500" },
];

export default function AdminBlogs() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const defaultAuthor = user?.fullName || "Admin";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const fileInputRef = useRef(null);
  const formSectionRef = useRef(null);

  const { data: blogs, isLoading } = useQuery({
    queryKey: ["admin-blogs"],
    queryFn: async () => {
      const res = await api.get("/admin/blogs");
      return res.data;
    },
  });

  const resetForm = () => {
    setFormData({ ...INITIAL_FORM, author: defaultAuthor });
    setImageFile(null);
    setImagePreview("");
    setEditingId(null);
    setIsAdding(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const invalidateBlogQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-blogs"] });
    queryClient.invalidateQueries({ queryKey: ["doctor-blogs"] });
    queryClient.invalidateQueries({ queryKey: ["blogs-public"] });
    queryClient.invalidateQueries({ queryKey: ["all-blogs-public"] });
  };

  const createMutation = useMutation({
    mutationFn: async (payload) => api.post("/admin/blogs", payload),
    onSuccess: () => {
      invalidateBlogQueries();
      resetForm();
      toast.success("Publication saved successfully");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to create publication");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => api.put(`/admin/blogs/${id}`, payload),
    onSuccess: () => {
      invalidateBlogQueries();
      resetForm();
      toast.success("Publication updated successfully");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to update publication");
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status, reason = "" }) =>
      api.patch(`/admin/blogs/${id}/status`, { status, rejectionReason: reason }),
    onSuccess: (_res, { status }) => {
      invalidateBlogQueries();
      setRejectTarget(null);
      setRejectionReason("");
      const labels = {
        approved: "Blog approved",
        published: "Blog published live",
        rejected: "Blog rejected",
        draft: "Blog moved to drafts",
      };
      toast.success(labels[status] || "Blog status updated");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to update blog status");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => api.delete(`/admin/blogs/${id}`),
    onSuccess: () => {
      invalidateBlogQueries();
      toast.success("Blog removed successfully");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to delete blog");
    },
  });

  useEffect(() => {
    if (!isAdding) return;
    const timer = setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => clearTimeout(timer);
  }, [isAdding, editingId]);

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file from your gallery.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        setImagePreview(ev.target.result);
      }
    };
    reader.readAsDataURL(file);

    const optimized = await compressImage(file, { maxDimension: 1400, quality: 0.85 });
    setImageFile(optimized);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview("");
    setFormData((prev) => ({ ...prev, image: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleOpenNew = () => {
    setEditingId(null);
    setFormData({ ...INITIAL_FORM, author: defaultAuthor });
    setImageFile(null);
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsAdding(true);
  };

  const handleOpenEdit = (blog) => {
    setEditingId(blog._id);
    setFormData({
      title: blog.title || "",
      content: blog.content || "",
      image: blog.image || "",
      author: blog.author || "Admin",
      commentsEnabled: blog.commentsEnabled !== false,
    });
    setImageFile(null);
    setImagePreview(blog.image || "");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsAdding(true);
  };

  const handleSubmitAction = (targetStatus) => {
    if (!formData.title.trim() || !formData.content.trim()) {
      toast.error("Title and content are required");
      return;
    }
    const fd = new FormData();
    fd.append("title", formData.title);
    fd.append("content", formData.content);
    fd.append("status", targetStatus);
    fd.append("commentsEnabled", String(formData.commentsEnabled !== false));
    if (imageFile) {
      fd.append("image", imageFile);
    } else {
      fd.append("image", formData.image || "");
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, payload: fd });
    } else {
      createMutation.mutate(fd);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const sourceScopedBlogs = (blogs || []).filter((b) => {
    if (sourceFilter === "all") return true;
    return (b.authorRole || "admin") === sourceFilter;
  });

  const statusCounts = sourceScopedBlogs.reduce(
    (acc, b) => {
      const s = b.status || "published";
      acc.all += 1;
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    },
    { all: 0, pending: 0, approved: 0, published: 0, draft: 0, rejected: 0 }
  );

  const filteredBlogs = sortBlogs(
    sourceScopedBlogs.filter((b) => {
      const blogStatus = b.status || "published";
      const matchesStatus = statusFilter === "all" || blogStatus === statusFilter;
      const q = search.toLowerCase();
      const matchesQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.content.toLowerCase().includes(q) ||
        (b.author || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    }),
    sortBy
  );

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedBlogs,
  } = usePagination(filteredBlogs, 10);

  return (
    <DashboardLayout role="admin">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Editorial Control</h1>
            <p className="text-sm text-muted-foreground font-medium mt-1">
              Create, review, approve, reject, and publish hospital and doctor articles.
            </p>
          </div>
          <Button
            onClick={handleOpenNew}
            className="rounded-xl h-10 px-5 bg-primary hover:bg-primary/90 text-white shadow-sm text-sm font-semibold gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" /> New Publication
          </Button>
        </header>

        <BlogFilterBar
          tabs={FILTER_TABS}
          activeTab={statusFilter}
          onTabChange={setStatusFilter}
          counts={statusCounts}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by article title, keyword, or author..."
          sourceFilter={sourceFilter}
          onSourceFilterChange={setSourceFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        <div ref={formSectionRef} className="scroll-mt-4" />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {isAdding && (
              <BlogEditorForm
                mode="admin"
                editingId={editingId}
                formData={formData}
                setFormData={setFormData}
                imageFile={imageFile}
                imagePreview={imagePreview}
                fileInputRef={fileInputRef}
                onImageSelect={handleImageSelect}
                onRemoveImage={handleRemoveImage}
                onSubmitAction={handleSubmitAction}
                onCancel={resetForm}
                isSaving={isSaving}
              />
            )}

            {paginatedBlogs.map((blog) => {
              const blogStatus = blog.status || "published";
              const statusMeta = getBlogStatusMeta(blogStatus);

              return (
                <Card
                  key={blog._id}
                  className="flex flex-col h-full border border-border/80 shadow-xs rounded-2xl bg-card overflow-hidden group hover:shadow-md hover:border-primary/30 transition-all duration-200"
                >
                  <div className="h-44 overflow-hidden bg-muted border-b border-border/60">
                    <SmoothImage
                      src={blog.image || "https://images.unsplash.com/photo-1576091160550-217359f42f8c?w=800"}
                      alt={blog.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="p-5 flex flex-col flex-1">
                    {/* Clean Status + Date Header Row */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={statusMeta.className}>
                        <span className={statusMeta.dotClassName} />
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center whitespace-nowrap text-xs font-medium text-muted-foreground gap-1">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        {formatDate(blog.createdAt)}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-foreground mb-2 leading-snug line-clamp-2 min-h-[3rem]">
                      {blog.title}
                    </h3>
                    <p className="text-muted-foreground text-sm line-clamp-3 leading-relaxed flex-1">
                      {blog.content}
                    </p>

                    {blogStatus === "rejected" && blog.rejectionReason && (
                      <div className="mt-3 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-400">
                        <span className="font-bold">Rejection note:</span> {blog.rejectionReason}
                      </div>
                    )}

                    {/* Author + Engagement Row */}
                    <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold text-[10px] flex items-center justify-center shrink-0">
                          {(blog.author || "A").charAt(0).toUpperCase()}
                        </span>
                        <span className="font-semibold text-foreground truncate">{blog.author}</span>
                        {blog.authorRole === "doctor" && (
                          <span className="px-1.5 py-0.5 rounded bg-secondary/10 text-secondary text-[10px] font-bold shrink-0">
                            MD
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 text-muted-foreground shrink-0">
                        <span className="inline-flex items-center gap-1" title="Likes">
                          <Heart className="w-3.5 h-3.5 text-rose-500" /> {blog.likesCount || 0}
                        </span>
                        <span className="inline-flex items-center gap-1" title="Bookmarks">
                          <Bookmark className="w-3.5 h-3.5 text-primary" /> {blog.bookmarksCount || 0}
                        </span>
                        <span
                          className="inline-flex items-center gap-1"
                          title={blog.commentsEnabled !== false ? "Comments enabled" : "Comments disabled"}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {blog.commentsEnabled !== false ? blog.commentsCount || 0 : "Off"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Clean Action Footer */}
                  <div className="px-4 py-2.5 border-t border-border bg-muted/20 flex items-center justify-between gap-2 mt-auto">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(blogStatus === "pending" || blogStatus === "rejected") && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-blue-500 hover:bg-blue-600 text-white gap-1 whitespace-nowrap"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: blog._id, status: "approved" })}
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </Button>
                      )}
                      {blogStatus !== "published" && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-600 text-white gap-1 whitespace-nowrap"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: blog._id, status: "published" })}
                        >
                          <Globe className="w-3 h-3" /> Publish
                        </Button>
                      )}
                      {blogStatus === "published" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 whitespace-nowrap"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: blog._id, status: "draft" })}
                        >
                          <EyeOff className="w-3 h-3" /> Unpublish
                        </Button>
                      )}
                      {(blogStatus === "pending" || blogStatus === "approved") && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-destructive border-destructive/30 hover:bg-destructive/10 gap-1 whitespace-nowrap"
                          disabled={statusMutation.isPending}
                          onClick={() => {
                            setRejectTarget(blog);
                            setRejectionReason(blog.rejectionReason || "");
                          }}
                        >
                          <XCircle className="w-3 h-3" /> Reject
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        title="Edit Publication"
                        className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary"
                        onClick={() => handleOpenEdit(blog)}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        title="Delete Publication"
                        className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeleteTarget(blog)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </AnimatePresence>
        </div>

        {!isLoading && filteredBlogs?.length > 0 && (
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="articles"
            className="rounded-2xl border border-border bg-card"
          />
        )}

        {!isLoading && filteredBlogs?.length === 0 && (
          <div className="text-center py-16 bg-card rounded-2xl border border-border">
            <BookOpen className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm font-bold text-foreground">No Matching Publications</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try changing the status filter or search query.
            </p>
          </div>
        )}

        {isLoading && (
          <div className="text-center py-20 flex flex-col items-center justify-center">
            <HeartbeatLoader />
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Reject Publication</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground">
              Provide a brief editorial note so the author can revise{" "}
              <span className="font-semibold text-foreground">&ldquo;{rejectTarget?.title}&rdquo;</span>.
            </p>
            <Textarea
              placeholder="Optional feedback or revision instructions..."
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={statusMutation.isPending}
              onClick={() =>
                rejectTarget &&
                statusMutation.mutate({
                  id: rejectTarget._id,
                  status: "rejected",
                  reason: rejectionReason,
                })
              }
            >
              Confirm Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Publication"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title || "this publication"}"?`}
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
