import { useState, useRef, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";
import SmoothImage from "@/components/ui/SmoothImage";
import BlogEditorForm from "@/components/blogs/BlogEditorForm";
import BlogFilterBar, { sortBlogs } from "@/components/blogs/BlogFilterBar";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { getBlogStatusMeta } from "@/utils/statusStyles";
import { formatDate } from "@/utils/dateUtils";
import { compressImage } from "@/utils/imageUtils";
import { Link } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Plus,
  Edit2,
  Send,
  Calendar,
  Heart,
  Bookmark,
  MessageSquare,
  ExternalLink,
  BookOpen,
} from "lucide-react";

const FILTER_TABS = [
  { key: "all", label: "All Articles" },
  { key: "draft", label: "Drafts", dotClass: "bg-slate-500" },
  { key: "pending", label: "Pending Review", dotClass: "bg-amber-500" },
  { key: "approved", label: "Approved", dotClass: "bg-blue-500" },
  { key: "published", label: "Published", dotClass: "bg-emerald-500" },
  { key: "rejected", label: "Rejected", dotClass: "bg-red-500" },
];

const formatDoctorLabel = (fullName) => {
  if (!fullName) return "Carenova Specialist";
  return /^dr\.?\s+/i.test(fullName.trim()) ? fullName.trim() : `Dr. ${fullName.trim()}`;
};

export default function DoctorBlogs() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const defaultAuthor = formatDoctorLabel(user?.fullName);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    image: "",
    author: defaultAuthor,
    commentsEnabled: true,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const fileInputRef = useRef(null);
  const formSectionRef = useRef(null);

  const { data: blogs, isLoading } = useQuery({
    queryKey: ["doctor-blogs", user?._id],
    queryFn: async () => {
      const res = await api.get("/content/doctor/blogs");
      return res.data || [];
    },
    enabled: !!user,
  });

  const resetForm = () => {
    setFormData({
      title: "",
      content: "",
      image: "",
      author: defaultAuthor,
      commentsEnabled: true,
    });
    setImageFile(null);
    setImagePreview("");
    setEditingId(null);
    setIsAdding(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const invalidateBlogQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["doctor-blogs"] });
    queryClient.invalidateQueries({ queryKey: ["admin-blogs"] });
    queryClient.invalidateQueries({ queryKey: ["blogs-public"] });
    queryClient.invalidateQueries({ queryKey: ["all-blogs-public"] });
  };

  const createMutation = useMutation({
    mutationFn: async (payload) => api.post("/content/doctor/blogs", payload),
    onSuccess: (_res, payload) => {
      invalidateBlogQueries();
      const targetStatus = payload.get("status");
      resetForm();
      toast.success(
        targetStatus === "pending"
          ? "Article submitted for editorial approval"
          : "Article saved to drafts"
      );
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to save article");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => api.put(`/content/doctor/blogs/${id}`, payload),
    onSuccess: (_res, { payload }) => {
      invalidateBlogQueries();
      const targetStatus = payload.get("status");
      resetForm();
      toast.success(
        targetStatus === "pending"
          ? "Article updated and submitted for approval"
          : "Article changes saved"
      );
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to update article");
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (id) => api.patch(`/content/doctor/blogs/${id}/submit`),
    onSuccess: () => {
      invalidateBlogQueries();
      toast.success("Article submitted for admin approval");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to submit article");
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
    setFormData({
      title: "",
      content: "",
      image: "",
      author: defaultAuthor,
      commentsEnabled: true,
    });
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
      author: blog.author || defaultAuthor,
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

  const statusCounts = (blogs || []).reduce(
    (acc, b) => {
      const s = b.status || "draft";
      acc.all += 1;
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    },
    { all: 0, draft: 0, pending: 0, approved: 0, published: 0, rejected: 0 }
  );

  const filteredBlogs = sortBlogs(
    (blogs || []).filter((b) => {
      const status = b.status || "draft";
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      const q = search.toLowerCase();
      const matchesQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.content.toLowerCase().includes(q);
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
    <DashboardLayout role="doctor">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Medical Blogs</h1>
            <p className="text-sm text-muted-foreground font-medium mt-1">
              Write health articles, submit for editorial approval, and track publication status.
            </p>
          </div>
          <Button
            onClick={handleOpenNew}
            className="rounded-xl h-10 px-5 bg-primary hover:bg-primary/90 text-white shadow-sm text-sm font-semibold gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" /> Write Article
          </Button>
        </header>

        <BlogFilterBar
          tabs={FILTER_TABS}
          activeTab={statusFilter}
          onTabChange={setStatusFilter}
          counts={statusCounts}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search your medical articles..."
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        <div ref={formSectionRef} className="scroll-mt-4" />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence mode="popLayout">
            {isAdding && (
              <BlogEditorForm
                mode="doctor"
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
              const blogStatus = blog.status || "draft";
              const statusMeta = getBlogStatusMeta(blogStatus);
              const canSubmit = blogStatus === "draft" || blogStatus === "rejected";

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
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={statusMeta.className}>
                        <span className={statusMeta.dotClassName} />
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground whitespace-nowrap">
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
                        <span className="font-bold">Editorial feedback:</span> {blog.rejectionReason}
                      </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="text-[11px] font-medium">
                        {blog.commentsEnabled !== false ? "Comments Enabled" : "Comments Disabled"}
                      </span>
                      {blogStatus === "published" && (
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-rose-500" /> {blog.likesCount || 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Bookmark className="w-3.5 h-3.5 text-primary" /> {blog.bookmarksCount || 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5" /> {blog.commentsCount || 0}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-t border-border bg-muted/20 flex items-center justify-between gap-2 mt-auto">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
                        onClick={() => handleOpenEdit(blog)}
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </Button>

                      {canSubmit && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 px-3 rounded-lg text-xs font-semibold bg-primary hover:bg-primary/90 text-white gap-1.5"
                          disabled={submitMutation.isPending}
                          onClick={() => submitMutation.mutate(blog._id)}
                        >
                          <Send className="w-3.5 h-3.5" /> Submit
                        </Button>
                      )}
                    </div>

                    {blogStatus === "published" && (
                      <Link
                        to={`/blog/${blog._id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline ml-auto whitespace-nowrap"
                      >
                        View Live <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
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
            <p className="text-sm font-bold text-foreground">No Articles Found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Click &ldquo;Write Article&rdquo; to draft and submit health guidance for patients.
            </p>
          </div>
        )}

        {isLoading && (
          <div className="text-center py-20 flex flex-col items-center justify-center">
            <HeartbeatLoader />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
