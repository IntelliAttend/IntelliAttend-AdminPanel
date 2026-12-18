"use client";

import * as React from "react";
import { useState, useId } from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Typewriter } from "./typewriter-text";
import { motion, AnimatePresence } from "framer-motion";
import logoSquare from "@/assets/logo_square.png";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
);

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> &
    VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(labelVariants(), className)}
    {...props}
  />
));
Label.displayName = LabelPrimitive.Root.displayName;

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-[#14B8A6] focus-visible:bg-white focus-visible:ring-[3px] focus-visible:ring-[#14B8A6]/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";

const PasswordInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        className={cn("pe-11 ps-11", className)}
        ref={ref}
        {...props}
      />
      <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-slate-400">
        <Lock className="size-[18px]" />
      </div>
      <button
        type="button"
        onClick={() => setShow((p) => !p)}
        className="absolute inset-y-0 end-0 flex h-full w-11 items-center justify-center text-slate-400 hover:text-slate-600 transition-colors focus-visible:outline-none"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
      </button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";

/* ═══════════════════ Illustration SVG ═══════════════════ */

function LoginIllustration({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 500 400" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Desk */}
      <rect x="80" y="220" width="340" height="8" rx="4" fill="#14B8A6" opacity="0.15" />
      <rect x="100" y="180" width="300" height="48" rx="8" fill="#14B8A6" opacity="0.12" />
      
      {/* Monitor */}
      <rect x="180" y="100" width="140" height="90" rx="8" fill="#0F766E" opacity="0.9" />
      <rect x="186" y="106" width="128" height="72" rx="4" fill="#F0FDFA" />
      <rect x="236" y="190" width="28" height="12" rx="2" fill="#14B8A6" opacity="0.3" />
      
      {/* Screen content - attendance grid lines */}
      <rect x="196" y="118" width="50" height="4" rx="2" fill="#14B8A6" opacity="0.6" />
      <rect x="196" y="128" width="108" height="3" rx="1.5" fill="#14B8A6" opacity="0.2" />
      <rect x="196" y="136" width="108" height="3" rx="1.5" fill="#14B8A6" opacity="0.2" />
      <rect x="196" y="144" width="80" height="3" rx="1.5" fill="#14B8A6" opacity="0.2" />
      <rect x="196" y="152" width="108" height="3" rx="1.5" fill="#14B8A6" opacity="0.2" />
      <rect x="196" y="160" width="60" height="3" rx="1.5" fill="#14B8A6" opacity="0.15" />
      
      {/* Check marks on screen */}
      <circle cx="296" cy="129" r="4" fill="#2DD4BF" opacity="0.8" />
      <circle cx="296" cy="137" r="4" fill="#2DD4BF" opacity="0.8" />
      <circle cx="296" cy="145" r="4" fill="#A3E635" opacity="0.7" />
      <circle cx="296" cy="153" r="4" fill="#2DD4BF" opacity="0.8" />
      
      {/* Person 1 — standing, left side */}
      <circle cx="150" cy="135" r="16" fill="#14B8A6" opacity="0.85" />
      <rect x="140" y="155" width="20" height="35" rx="8" fill="#14B8A6" opacity="0.7" />
      <rect x="136" y="190" width="12" height="30" rx="4" fill="#0F766E" opacity="0.6" />
      <rect x="152" y="190" width="12" height="30" rx="4" fill="#0F766E" opacity="0.6" />
      {/* Arm holding tablet */}
      <rect x="160" y="160" width="24" height="6" rx="3" fill="#14B8A6" opacity="0.55" />
      <rect x="178" y="152" width="14" height="20" rx="3" fill="#0D9488" opacity="0.5" />
      
      {/* Person 2 — sitting, right side */}
      <circle cx="360" cy="140" r="14" fill="#0D9488" opacity="0.8" />
      <rect x="350" y="158" width="20" height="28" rx="8" fill="#0D9488" opacity="0.6" />
      <rect x="346" y="186" width="12" height="22" rx="4" fill="#0F766E" opacity="0.5" />
      <rect x="362" y="186" width="12" height="22" rx="4" fill="#0F766E" opacity="0.5" />
      {/* Chair */}
      <rect x="344" y="200" width="36" height="6" rx="3" fill="#14B8A6" opacity="0.2" />
      <rect x="340" y="206" width="4" height="16" rx="2" fill="#14B8A6" opacity="0.15" />
      <rect x="376" y="206" width="4" height="16" rx="2" fill="#14B8A6" opacity="0.15" />
      
      {/* Plant */}
      <rect x="400" y="200" width="6" height="20" rx="3" fill="#A3E635" opacity="0.4" />
      <circle cx="403" cy="195" r="10" fill="#A3E635" opacity="0.3" />
      <circle cx="397" cy="190" r="7" fill="#2DD4BF" opacity="0.25" />
      <circle cx="410" cy="192" r="6" fill="#A3E635" opacity="0.2" />
      <rect x="396" y="220" width="14" height="8" rx="4" fill="#F59E0B" opacity="0.3" />
      
      {/* Books on desk */}
      <rect x="108" y="186" width="24" height="6" rx="1" fill="#14B8A6" opacity="0.25" />
      <rect x="110" y="180" width="20" height="6" rx="1" fill="#2DD4BF" opacity="0.2" />
      
      {/* Floor shadow */}
      <ellipse cx="250" cy="238" rx="180" ry="6" fill="#14B8A6" opacity="0.06" />
      
      {/* Floating shapes — decorative */}
      <circle cx="90" cy="100" r="6" fill="#14B8A6" opacity="0.15" />
      <circle cx="420" cy="90" r="4" fill="#A3E635" opacity="0.2" />
      <rect x="440" y="130" width="8" height="8" rx="2" fill="#14B8A6" opacity="0.1" transform="rotate(45 444 134)" />
      <circle cx="70" cy="180" r="3" fill="#2DD4BF" opacity="0.2" />
    </svg>
  );
}

/* ═══════════════════ Main AuthUI ═══════════════════ */

export interface AuthUIProps {
  onSubmitSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  error?: string;
  loading?: boolean;
  appName?: string;
  email?: string;
  onEmailChange?: (value: string) => void;
  onForgotPassword?: () => void;
  forgotLoading?: boolean;
  forgotMessage?: string;
  forgotError?: string;
}

export function AuthUI({
  onSubmitSignIn,
  error,
  loading,
  appName = 'Hostel Kitchen Management',
  email = '',
  onEmailChange,
  onForgotPassword,
  forgotLoading = false,
  forgotMessage,
  forgotError,
}: AuthUIProps) {
  const [featureIndex, setFeatureIndex] = useState(0);

  React.useEffect(() => {
    const interval = setInterval(() => {
      setFeatureIndex((prev) => (prev + 1) % 3);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const features = [
    {
      title: "Smart Attendance Management",
      text: "Multi-factor verification, real-time sessions, and unified analytics — all in one place."
    },
    {
      title: "Real-time AI Verification",
      text: "Ensure absolute accuracy with advanced facial recognition and liveness detection."
    },
    {
      title: "Comprehensive Analytics",
      text: "Actionable insights, dynamic reporting, and performance tracking for everyone."
    }
  ];

  const handleSubmit =
    onSubmitSignIn ||
    ((e) => {
      e.preventDefault();
      if (import.meta.env.DEV) console.log("UI: Sign In form submitted (demo mode)");
    });

  return (
    <div className="w-full min-h-screen md:grid md:grid-cols-5 bg-white">
      <style>{`
        input[type="password"]::-ms-reveal,
        input[type="password"]::-ms-clear { display: none; }
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        .auth-root { font-family: 'Inter', 'Roboto', system-ui, sans-serif; }
      `}</style>

      {/* ─── LEFT — Illustration Panel (3 cols) ──────────────────────────── */}
      <div className="auth-root hidden md:flex md:col-span-3 relative flex-col items-center justify-center overflow-hidden bg-[#F8FAFC]">
        {/* Decorative blob background */}
        <div className="absolute -top-20 -left-20 w-72 h-72 rounded-full bg-[#14B8A6]/[0.08] blur-3xl" />
        <div className="absolute -bottom-32 right-0 w-96 h-96 rounded-full bg-[#2DD4BF]/[0.06] blur-3xl" />
        <div className="absolute top-1/4 right-1/4 w-48 h-48 rounded-full bg-[#A3E635]/[0.05] blur-2xl" />

        {/* Top-left branding */}
        <div className="absolute top-8 left-10 flex items-center gap-2.5 z-10">
          <img src={logoSquare} alt="IntelliAttend" className="h-8 w-8 object-contain" />
          <span className="text-base font-bold text-slate-800 tracking-tight">{appName}</span>
        </div>

          {/* Center illustration + text */}
          <div className="relative z-10 flex flex-col items-center px-12 max-w-lg min-h-[160px]">
            <LoginIllustration className="w-full max-w-md h-auto mb-6" />

            <h2 className="text-xl font-bold text-slate-800 text-center mb-2 h-7 transition-all duration-300">
              {features[featureIndex].title}
            </h2>
            <p className="text-sm text-slate-500 text-center leading-relaxed max-w-sm h-10 flex items-center justify-center">
              <AnimatePresence mode="wait">
                {featureIndex === 0 ? (
                  <motion.span key="typewriter" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -10 }}>
                    <Typewriter
                      key={featureIndex}
                      text={features[featureIndex].text}
                      speed={30}
                      cursor="|"
                    />
                  </motion.span>
                ) : (
                  <motion.span
                    key={featureIndex}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                  >
                    {features[featureIndex].text}
                  </motion.span>
                )}
              </AnimatePresence>
            </p>

            {/* Dot indicators (decorative) */}
            <div className="flex items-center gap-2 mt-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`rounded-full transition-all duration-500 ${
                    featureIndex === idx
                      ? "w-6 h-1.5 bg-[#14B8A6]"
                      : "w-1.5 h-1.5 bg-slate-300"
                  }`}
                />
              ))}
            </div>
          </div>
      </div>

      {/* ─── RIGHT — Login Form (2 cols) ─────────────────────────────────── */}
      <div className="auth-root md:col-span-2 flex min-h-screen md:min-h-0 items-center justify-center p-8 md:p-12 bg-white border-l border-slate-100">
        <div className="w-full max-w-[380px]">
          {/* Mobile-only logo */}
          <div className="flex flex-col items-center mb-8 md:hidden">
            <img src={logoSquare} alt="IntelliAttend" className="h-12 w-12 object-contain mb-2" />
            <span className="text-lg font-bold text-slate-800">{appName}</span>
          </div>

          {/* Welcome header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-1">
              Welcome Back
            </h1>
            <p className="text-sm text-slate-500">
              Sign in to {appName} with your email and password.
            </p>
          </div>

          {/* Error message */}
          {error && (
            <div className="mb-5 p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 text-center font-medium">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} autoComplete="on" className="flex flex-col gap-5">
            {/* Email */}
            <div className="grid gap-2">
              <Label htmlFor="email" className="text-slate-600 text-[13px]">
                Email Address
              </Label>
              <div className="relative">
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@institution.edu"
                  required
                  autoComplete="email"
                  disabled={loading}
                  value={email}
                  onChange={(event) => onEmailChange?.(event.target.value)}
                  className="ps-11"
                />
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-slate-400">
                  <Mail className="size-[18px]" />
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label className="text-slate-600 text-[13px]">Password</Label>
                <button
                  type="button"
                  onClick={onForgotPassword}
                  disabled={loading || forgotLoading}
                  className="text-xs font-medium text-[#14B8A6] hover:text-[#0d9488] transition-colors disabled:opacity-50"
                >
                  {forgotLoading ? 'Sending…' : 'Forgot password?'}
                </button>
              </div>
              <PasswordInput
                name="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                disabled={loading}
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-1 h-12 w-full rounded-xl bg-[#14B8A6] hover:bg-[#0d9488] active:scale-[0.98] text-white text-sm font-semibold shadow-lg shadow-[#14B8A6]/20 hover:shadow-xl hover:shadow-[#14B8A6]/25 transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Authenticating…
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {forgotMessage && (
            <div role="status" className="mt-4 p-3 bg-emerald-50 text-emerald-700 text-sm rounded-xl border border-emerald-100">
              {forgotMessage}
            </div>
          )}
          {forgotError && (
            <div role="alert" className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100">
              {forgotError}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
