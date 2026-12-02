import { PRODUCT_NAME } from "@t3tools/shared/productName";
import { cn } from "~/lib/utils";

export function CodeWordmark({ className }: { readonly className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        className,
        "inline-flex w-6 shrink-0 items-center justify-center text-4xs leading-none font-extrabold tracking-tight",
      )}
    >
      {PRODUCT_NAME}
    </span>
  );
}
