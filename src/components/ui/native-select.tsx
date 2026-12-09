import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The browser's own <select>, styled like our inputs. It's accessible by default,
 * works without JavaScript and opens the phone's native picker on mobile.
 * className sizes the wrapper, so the chevron stays inside the box.
 */
export function NativeSelect({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        className={cn(
          "border-input bg-background h-9 w-full min-w-0 appearance-none rounded-lg border py-1 pr-9 pl-3 text-base max-sm:h-11 md:text-[15px]",
          "focus-visible:border-ring focus-visible:ring-ring/50 outline-none focus-visible:ring-3",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-invalid:ring-3",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="text-muted-ink pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
      />
    </div>
  );
}
