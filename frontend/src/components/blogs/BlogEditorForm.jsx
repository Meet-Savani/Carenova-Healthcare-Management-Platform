import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Save, X, Image as ImageIcon, Upload, Send, FileText } from "lucide-react";
import { motion } from "framer-motion";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";

export default function BlogEditorForm({
  mode = "admin",
  editingId,
  formData,
  setFormData,
  imageFile,
  imagePreview,
  fileInputRef,
  onImageSelect,
  onRemoveImage,
  onSubmitAction,
  onCancel,
  isSaving = false,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    const defaultStatus = mode === "admin" ? "published" : "pending";
    onSubmitAction(defaultStatus);
  };

  return (
    <motion.div
      key="blog-editor-form"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="col-span-full bg-card border border-primary/25 rounded-2xl p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-border">
        <div>
          <h2 className="text-base font-bold text-foreground">
            {editingId ? "Edit Publication" : mode === "doctor" ? "Write New Article" : "Create New Publication"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {mode === "doctor"
              ? "Save as draft or submit your medical article for editorial review."
              : "Publish directly, save as draft, or update submitted medical articles."}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
          onClick={onCancel}
          title="Close Editor"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      <form onSubmit={handleFormSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-primary">Title</label>
            <Input
              placeholder="Article Title"
              className="h-11 rounded-xl bg-background font-semibold"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-primary">Author</label>
            <Input
              placeholder="Assigned automatically"
              className="h-10 rounded-xl bg-muted/60 text-muted-foreground font-medium cursor-not-allowed"
              value={formData.author}
              disabled
            />
            <p className="text-[11px] text-muted-foreground">
              {editingId ? "Author attribution is locked." : "Assigned automatically from your account."}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-primary">
              Cover Image (Gallery)
            </label>
            <div className="flex items-center gap-3.5 p-3 rounded-xl border border-border bg-muted/30">
              <div className="w-20 h-14 rounded-lg bg-background border border-border flex items-center justify-center overflow-hidden shrink-0">
                {imagePreview ? (
                  <img src={imagePreview} alt="Cover preview" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onImageSelect}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 rounded-lg text-xs font-semibold gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {imagePreview ? "Change Image" : "Upload from Gallery"}
                  </Button>
                  {imagePreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onRemoveImage}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {imageFile
                    ? imageFile.name
                    : imagePreview
                    ? "Current publication image"
                    : "JPG, PNG or WEBP from your device gallery"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-muted/20">
            <div>
              <p className="text-xs font-semibold text-foreground">Enable Patient Comments</p>
              <p className="text-[11px] text-muted-foreground">
                Allow patients to post comments on this article.
              </p>
            </div>
            <Switch
              checked={formData.commentsEnabled !== false}
              onCheckedChange={(checked) => setFormData({ ...formData, commentsEnabled: checked })}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 flex-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-primary">Content</label>
            <Textarea
              placeholder="Write clear medical guidance and patient education..."
              className="flex-1 min-h-[190px] resize-y rounded-xl bg-background font-medium"
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 shrink-0">
            {mode === "admin" ? (
              <>
                <Button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold gap-2"
                  disabled={isSaving}
                >
                  {isSaving ? <HeartbeatLoader className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                  {editingId ? "Save & Publish" : "Publish Article"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-4 rounded-xl text-sm font-semibold gap-1.5"
                  disabled={isSaving}
                  onClick={() => onSubmitAction("draft")}
                >
                  <FileText className="w-4 h-4" /> Save as Draft
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold gap-2"
                  disabled={isSaving}
                >
                  {isSaving ? <HeartbeatLoader className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                  Submit for Approval
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-4 rounded-xl text-sm font-semibold gap-1.5"
                  disabled={isSaving}
                  onClick={() => onSubmitAction("draft")}
                >
                  <Save className="w-4 h-4" /> Save as Draft
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              className="h-10 px-4 rounded-xl text-sm font-semibold"
              onClick={onCancel}
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
