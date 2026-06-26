"use client";

import * as React from "react";
import { useState, useId } from "react";
import { Slot } from "@radix-ui/react-slot";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import { Eye, EyeOff } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Typewriter } from "./typewriter-text";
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

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input dark:border-input/50 bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary-foreground/60 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-12 rounded-md px-6",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-lg border border-input dark:border-input/50 bg-background px-3 py-3 text-sm text-foreground shadow-sm shadow-black/5 transition-shadow placeholder:text-muted-foreground/70 focus-visible:border-teal-500 focus-visible:ring-1 focus-visible:ring-teal-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}
const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, label, ...props }, ref) => {
    const id = useId();
    const [showPassword, setShowPassword] = useState(false);
    const togglePasswordVisibility = () => setShowPassword((prev) => !prev);
    return (
      <div className="grid w-full items-center gap-2">
        {label && <Label htmlFor={id}>{label}</Label>}
        <div className="relative">
          <Input id={id} type={showPassword ? "text" : "password"} className={cn("pe-10", className)} ref={ref} {...props} />
          <button type="button" onClick={togglePasswordVisibility} className="absolute inset-y-0 end-0 flex h-full w-10 items-center justify-center text-muted-foreground/80 transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50" aria-label={showPassword ? "Hide password" : "Show password"}>
            {showPassword ? (<EyeOff className="size-4" aria-hidden="true" />) : (<Eye className="size-4" aria-hidden="true" />)}
          </button>
        </div>
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";

interface SignInFormProps {
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  error?: string;
  loading?: boolean;
}

function SignInForm({ onSubmit, error, loading }: SignInFormProps) {
  return (
    <form onSubmit={onSubmit} autoComplete="on" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Sign in to your account</h1>
        <p className="text-balance text-sm text-muted-foreground">Enter your email below to sign in</p>
      </div>

      {error && (
        <div className="p-3 bg-red-500/15 text-red-500 text-sm rounded-lg border border-red-500/20 text-center font-medium">
          {error}
        </div>
      )}

      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" placeholder="Enter your email" required autoComplete="email" disabled={loading} />
        </div>
        <PasswordInput name="password" label="Password" required autoComplete="current-password" placeholder="Password" disabled={loading} />
        <Button type="submit" className="mt-2 bg-[#14b8a6] hover:bg-[#0f766e] text-white font-semibold transition-all shadow-md shadow-teal-500/10 active:scale-[0.98] border-none" disabled={loading}>
          {loading ? "Authenticating..." : "Sign In"}
        </Button>
      </div>
    </form>
  );
}

function AuthFormContainer({
  onSubmitSignIn,
  error,
  loading
}: {
  onSubmitSignIn: (event: React.FormEvent<HTMLFormElement>) => void;
  error?: string;
  loading?: boolean;
}) {
  return (
    <div className="mx-auto grid w-[350px] gap-2">
      <SignInForm onSubmit={onSubmitSignIn} error={error} loading={loading} />
    </div>
  )
}

interface AuthContentProps {
  image?: {
    src: string;
    alt: string;
  };
  quote?: {
    text: string;
    author: string;
  }
}

interface AuthUIProps {
  signInContent?: AuthContentProps;
  onSubmitSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  error?: string;
  loading?: boolean;
}

const defaultSignInContent = {
  image: {
    src: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200",
    alt: "Modern college admin space"
  },
  quote: {
    text: "Welcome back to IntelliAttend administration portal.",
    author: "IntelliAttend System"
  }
};

export function AuthUI({ signInContent = {}, onSubmitSignIn, error, loading }: AuthUIProps) {
  const finalSignInContent = {
    image: { ...defaultSignInContent.image, ...signInContent.image },
    quote: { ...defaultSignInContent.quote, ...signInContent.quote },
  };

  const currentContent = finalSignInContent;
  const activeSubmit = onSubmitSignIn || ((e) => { e.preventDefault(); console.log("UI: Sign In form submitted (demo mode)"); });

  return (
    <div className="w-full min-h-screen md:grid md:grid-cols-2 bg-background">
      <style>{`
        input[type="password"]::-ms-reveal,
        input[type="password"]::-ms-clear {
          display: none;
        }
      `}</style>
      <div className="flex h-screen items-center justify-center p-6 md:h-auto md:p-0 md:py-12">
        <AuthFormContainer onSubmitSignIn={activeSubmit} error={error} loading={loading} />
      </div>

      <div className="hidden md:flex relative flex-col items-center justify-between p-12 bg-[#050505] border-l border-neutral-900 overflow-hidden">
        {/* Decorative Grid & Glow Effects */}
        <div className="absolute inset-0 bg-[radial-gradient(#14b8a6_1px,transparent_1px)] [background-size:32px_32px] opacity-[0.06]" />
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#14b8a6]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-[#a3e635]/8 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-[#14b8a6]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex-grow flex flex-col items-center justify-center relative z-10">
          {/* Logo Container with Orbit Rings */}
          <div className="relative flex items-center justify-center w-72 h-72">
            <div className="absolute inset-0 border border-[#14b8a6]/10 rounded-full animate-[spin_40s_linear_infinite] opacity-60" />
            <div className="absolute inset-4 border border-dashed border-[#a3e635]/20 rounded-full animate-[spin_30s_linear_infinite_reverse] opacity-40" />
            <div className="absolute inset-12 border border-[#14b8a6]/25 rounded-full animate-[spin_20s_linear_infinite] opacity-80" />
            <div className="absolute w-56 h-56 rounded-full bg-neutral-950/50 backdrop-blur-md border border-[#14b8a6]/20 shadow-[0_0_50px_rgba(20,184,166,0.1)] flex items-center justify-center">
              <img src={logoSquare} alt="IntelliAttend Logo" className="h-36 w-36 object-contain" />
            </div>
          </div>
        </div>
        
        <div className="w-full text-center pb-8 relative z-10 max-w-md">
            <blockquote className="space-y-3">
              <p className="text-lg font-medium text-neutral-100 leading-relaxed tracking-wide">
                “<Typewriter
                    key={currentContent.quote.text}
                    text={currentContent.quote.text}
                    speed={60}
                    cursor="|"
                  />”
              </p>
              <cite className="block text-sm font-bold text-[#2dd4bf] not-italic uppercase tracking-widest text-[11px]">
                  — {currentContent.quote.author}
              </cite>
            </blockquote>
        </div>
      </div>
    </div>
  );
}
