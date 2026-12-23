import { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Camera, X, Eye, EyeOff } from "lucide-react";
import { compressImage } from "@/utils/imageUtils";
import AuthPortalLayout from "@/components/auth/AuthPortalLayout";
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE, getConfirmPasswordMismatchError } from "@/utils/passwordValidation";

export default function Register() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef(null);
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirmMismatchError = getConfirmPasswordMismatchError(password, confirmPassword);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setProfileImage(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const removeImage = () => {
    setProfileImage(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(password)) {
      toast({ title: "Weak password", description: PASSWORD_REQUIREMENTS_MESSAGE, variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const finalImage = profileImage ? await compressImage(profileImage) : null;
      await signUp(email.trim().toLowerCase(), password, fullName, finalImage);
      toast({ title: "Registration successful!", description: "Welcome to Carenova Hospital." });
      navigate("/patient");
    } catch (err) {
      toast({ title: "Registration failed", description: err.message || err, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPortalLayout
      title="Patient Registration"
      subtitle="Create your Carenova patient account to book consultations and access medical records."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4 pb-1">
          <div className="relative group shrink-0">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-16 h-16 rounded-xl bg-muted border-2 border-dashed border-border flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:border-primary transition-colors"
            >
              {preview ? (
                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <Camera size={20} className="text-muted-foreground" />
              )}
            </div>
            {preview && (
              <button
                type="button"
                onClick={removeImage}
                className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground p-1 rounded-full shadow-md"
              >
                <X size={11} />
              </button>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">Profile Photo (Optional)</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Click the box to upload a clear patient photo.</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="fullName" className="text-xs font-semibold">Full Name</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="Enter your full name"
              className="rounded-xl h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold">Email Address</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email address"
              className="rounded-xl h-11"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Min. 8 characters"
                  className="rounded-xl h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm" className="text-xs font-semibold">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    const val = e.target.value;
                    setConfirmPassword(password ? val.slice(0, password.length) : val);
                  }}
                  required
                  minLength={8}
                  maxLength={password ? password.length : undefined}
                  placeholder="Repeat password"
                  className={`rounded-xl h-11 pr-10 ${confirmMismatchError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {confirmMismatchError && (
                <p className="text-xs font-medium text-destructive">{confirmMismatchError}</p>
              )}
            </div>
          </div>
        </div>

        <Button type="submit" className="w-full h-11 rounded-xl font-semibold bg-primary mt-2" disabled={loading}>
          {loading ? "Creating account..." : "Create Patient Account"}
        </Button>

        <div className="text-center pt-3">
          <p className="text-sm text-muted-foreground">
            Already registered?{" "}
            <Link to="/login" className="text-primary font-semibold hover:underline">Sign in here</Link>
          </p>
        </div>
      </form>
    </AuthPortalLayout>
  );
}
