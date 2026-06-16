import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Mail, Lock, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Button } from "../../components/ui/button";
import { cn } from "@/lib/utils";
import { APP_ROUTES } from "../../constants/routes";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginForm = z.infer<typeof loginSchema>;

// ── Shared form inner content (used in both mobile & desktop) ──────────────
const LoginFormContent = ({
  register,
  handleSubmit,
  onSubmit,
  errors,
  showPassword,
  setShowPassword,
  isLoading,
}: {
  register: ReturnType<typeof useForm<LoginForm>>["register"];
  handleSubmit: ReturnType<typeof useForm<LoginForm>>["handleSubmit"];
  onSubmit: (data: LoginForm) => void;
  errors: ReturnType<typeof useForm<LoginForm>>["formState"]["errors"];
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  isLoading: boolean;
}) => (
  <>
    {/* Brand logo */}
    <div className="mb-5 flex flex-col items-center text-center">
      <div className="mb-2 inline-flex items-center justify-center rounded-xl bg-white px-4 py-2 shadow-sm shadow-black/5 ring-1 ring-black/10">
        <img
          src="/logo01.PNG"
          alt="FligoHR"
          draggable={false}
          className="h-8 w-auto max-h-8 max-w-[180px] object-contain object-center select-none"
        />
      </div>
      <p className="text-xs font-medium tracking-wide text-slate-500">
        Human Resource Management
      </p>
    </div>

    {/* Card */}
    <Card className="w-full border border-slate-200 bg-slate-900 shadow-xl">
      <CardHeader className="pb-3 pt-5 px-5">
        <CardTitle className="text-lg text-slate-100">Welcome back</CardTitle>
        <CardDescription className="text-slate-400 text-sm">
          Sign in to your account to continue
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          {/* Email */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                type="email"
                placeholder="you@company.com"
                className={cn(
                  "pl-10 bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500",
                  "focus-visible:ring-teal-500/50 focus-visible:border-teal-500",
                  errors.email && "border-red-500 focus-visible:ring-red-500/20",
                )}
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="text-xs text-red-400">{errors.email.message}</p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                className={cn(
                  "pl-10 pr-10 bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500",
                  "focus-visible:ring-teal-500/50 focus-visible:border-teal-500",
                  errors.password &&
                    "border-red-500 focus-visible:ring-red-500/20",
                )}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className={cn(
                  "absolute right-2.5 top-1/2 -translate-y-1/2",
                  "w-7 h-7 rounded-md flex items-center justify-center",
                  "text-slate-500 transition-all duration-200",
                  "hover:text-teal-400 hover:bg-teal-500/10 hover:scale-110",
                  "active:scale-95",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50",
                )}
              >
                <span className="relative w-4 h-4 block">
                  <Eye
                    className={cn(
                      "w-4 h-4 absolute inset-0 transition-all duration-200",
                      showPassword
                        ? "opacity-0 scale-50 rotate-90"
                        : "opacity-100 scale-100 rotate-0",
                    )}
                  />
                  <EyeOff
                    className={cn(
                      "w-4 h-4 absolute inset-0 transition-all duration-200",
                      showPassword
                        ? "opacity-100 scale-100 rotate-0"
                        : "opacity-0 scale-50 -rotate-90",
                    )}
                  />
                </span>
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-red-400">{errors.password.message}</p>
            )}
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full mt-1 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold border-0 shadow-lg shadow-teal-500/20"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {isLoading ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </CardContent>
    </Card>

    <p className="text-center text-slate-500 text-xs mt-4">
      &copy; {new Date().getFullYear()} HRMPro. All rights reserved.
    </p>
  </>
);

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(APP_ROUTES.DASHBOARD, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data.email, data.password);
      toast.success("Login successful", { duration: 1000 });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || "Login failed");
    }
  };

  const sharedProps = { register, handleSubmit, onSubmit, errors, showPassword, setShowPassword, isLoading };

  return (
    <>
      {/* ══════════════════════════════════════════════
          MOBILE VIEW (< lg):
          Solid cream background, card fully centered,
          h-screen with no scroll
          ══════════════════════════════════════════════ */}
      <div className="lg:hidden h-screen w-full overflow-hidden bg-[#f5f4f0] flex items-center justify-center px-5">
        <div className="w-full max-w-[360px] flex flex-col items-center">
          <LoginFormContent {...sharedProps} />
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          DESKTOP VIEW (≥ lg):
          Full background image, card overlaid on
          the left white zone of the image
          ══════════════════════════════════════════════ */}
      <div
        className="hidden lg:flex min-h-screen w-full bg-cover bg-left-top bg-no-repeat items-center"
        style={{ backgroundImage: "url('/login-bg.png')" }}
      >
        <div
          className="flex flex-col items-center ml-[2%]"
          style={{ width: "min(26vw, 290px)", minWidth: "240px" }}
        >
          <LoginFormContent {...sharedProps} />
        </div>
      </div>
    </>
  );
};

export default Login;
