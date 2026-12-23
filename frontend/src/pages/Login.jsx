import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, ShieldAlert } from "lucide-react";
import api from "@/services/api";
import AuthPortalLayout from "@/components/auth/AuthPortalLayout";
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE, getConfirmPasswordMismatchError } from "@/utils/passwordValidation";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [requirePasswordChange, setRequirePasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [tempUser, setTempUser] = useState(null);

  const { user, setUser, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const confirmMismatchError = getConfirmPasswordMismatchError(newPassword, confirmPassword);
  const location = useLocation();
  const { toast } = useToast();
  const redirectFrom = typeof location.state?.from === "string" ? location.state.from : "";

  useEffect(() => {
    if (user?.role === "doctor" && user?.mustChangePassword) {
      setTempUser(user);
      setRequirePasswordChange(true);
    }
  }, [user]);

  const getPostLoginPath = (userRole) => {
    if (userRole === "patient" && redirectFrom.startsWith("/patient")) {
      return redirectFrom;
    }
    if (userRole === "admin" && redirectFrom.startsWith("/admin")) {
      return redirectFrom;
    }
    if (userRole === "doctor" && redirectFrom.startsWith("/doctor")) {
      return redirectFrom;
    }
    return userRole === "admin" ? "/admin" : userRole === "doctor" ? "/doctor" : "/patient";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userData = await signIn(email.trim().toLowerCase(), password);

      if (userData.role === "doctor" && userData.mustChangePassword) {
        setTempUser(userData);
        setRequirePasswordChange(true);
        toast({
          title: "Set New Password Required",
          description: "Please set your new personal password before accessing the doctor portal.",
        });
        return;
      }

      toast({ title: "Welcome back!" });
      navigate(getPostLoginPath(userData.role));
    } catch (err) {
      toast({
        title: "Login failed",
        description: typeof err === "string" ? err : err?.message || "Invalid email or password",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(newPassword)) {
      toast({ title: "Weak password", description: PASSWORD_REQUIREMENTS_MESSAGE, variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await api.put("/auth/change-password", { newPassword });
      const activeUser = res.data?.user || tempUser || user;
      const updatedUser = activeUser ? { ...activeUser, mustChangePassword: false } : null;
      if (updatedUser) {
        setUser(updatedUser);
        localStorage.setItem("user", JSON.stringify(updatedUser));
      }
      setRequirePasswordChange(false);
      toast({ title: "Password Updated", description: "Welcome to your Carenova Doctor Portal." });
      navigate(getPostLoginPath(updatedUser?.role || "doctor"));
    } catch (err) {
      toast({
        title: "Update failed",
        description: err?.response?.data?.message || err?.message || "Failed to update password",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOut();
    setRequirePasswordChange(false);
    setTempUser(null);
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <AuthPortalLayout
      title={requirePasswordChange ? "Set Your New Password" : "Portal Sign In"}
      subtitle={
        requirePasswordChange
          ? "Please update your temporary credentials before entering your clinical portal."
          : "Sign in to manage appointments, prescriptions, and clinical records."
      }
    >
      {!requirePasswordChange ? (
        <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs font-semibold">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                className="rounded-xl h-11 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full h-11 rounded-xl font-semibold bg-primary mt-2" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </Button>

          <div className="text-center pt-3">
            <p className="text-sm text-muted-foreground">
              New patient at Carenova?{" "}
              <Link to="/register" className="text-primary font-semibold hover:underline">Create an account</Link>
            </p>
          </div>
        </form>
      ) : (
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="bg-amber-50 dark:bg-amber-950/30 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 flex gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              Please set a new secure password to activate your account.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword" className="text-xs font-semibold">New Password</Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoFocus
                placeholder="Min. 8 characters"
                className="rounded-xl h-11 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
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
                  setConfirmPassword(newPassword ? val.slice(0, newPassword.length) : val);
                }}
                required
                minLength={8}
                maxLength={newPassword ? newPassword.length : undefined}
                placeholder="Repeat new password"
                className={`rounded-xl h-11 pr-10 ${confirmMismatchError ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {confirmMismatchError && (
              <p className="text-xs font-medium text-destructive">{confirmMismatchError}</p>
            )}
          </div>
          <Button type="submit" className="w-full h-11 rounded-xl font-semibold bg-amber-500 hover:bg-amber-600 text-white" disabled={loading}>
            {loading ? "Saving..." : "Update & Continue"}
          </Button>
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline"
            >
              Sign out &amp; use another account
            </button>
          </div>
        </form>
      )}
    </AuthPortalLayout>
  );
}
