import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useGT } from "gt-react";
import { XIcon } from "lucide-react";
import { lazy, Suspense, type CSSProperties } from "react";

import { APP_BASE_NAME } from "~/branding";
import { useNativeTitlebarHeight } from "~/lib/windowControlsOverlay";
import type { StartupScreen } from "~/startup/startupPreference";

import { Button } from "../ui/button";
import { DialogBackdrop, DialogClose, DialogPortal, DialogTitle } from "../ui/dialog";

const InteractiveStartupPreview = lazy(() =>
  import("../startup/StartupGate").then(
    ({ StartupStage }) => ({ default: StartupStage }),
    () => ({ default: UnavailableStartupPreview }),
  ),
);

function UnavailableStartupPreview() {
  const gt = useGT();
  return (
    <div className="grid size-full place-items-center px-4 text-center text-sm text-muted-foreground">
      {gt("Could not load the startup preview.")}
    </div>
  );
}

export function StartupScreenPreview({
  screen,
  label,
  onExit,
}: {
  readonly screen: StartupScreen;
  readonly label: string;
  readonly onExit: () => void;
}) {
  const gt = useGT();
  const nativeTitlebarHeight = useNativeTitlebarHeight();
  return (
    <DialogPortal>
      <DialogBackdrop variant="media" className="z-[60]" />
      <DialogPrimitive.Viewport
        className="fixed inset-0 z-[60] flex items-center justify-center pt-(--startup-preview-top) [-webkit-app-region:no-drag] sm:px-4 sm:pb-4 lg:px-8 lg:pb-8"
        style={
          {
            "--startup-preview-top": `max(env(safe-area-inset-top), ${nativeTitlebarHeight}px)`,
          } as CSSProperties
        }
      >
        <DialogPrimitive.Popup
          data-slot="dialog-popup"
          className="relative flex size-full min-h-0 min-w-0 max-w-6xl flex-col overflow-hidden bg-popover text-popover-foreground outline-none transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none sm:rounded-2xl sm:border sm:shadow-2xl"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-1 sm:px-5">
            <DialogTitle className="min-w-0">{gt("Preview {name}", { name: label })}</DialogTitle>
            <DialogClose
              aria-label={gt("Close", { $context: "button, closes the dialog" })}
              render={<Button variant="ghost" size="icon-lg" />}
            >
              <XIcon aria-hidden="true" />
            </DialogClose>
          </header>
          <div className="min-h-0 flex-1 overflow-hidden">
            {screen === "standard" ? (
              <div className="grid size-full place-items-center bg-background">
                <img
                  src="/apple-touch-icon.png"
                  alt={APP_BASE_NAME}
                  className="size-16 object-contain"
                />
              </div>
            ) : (
              <Suspense
                fallback={
                  <div
                    role="status"
                    className="grid size-full place-items-center text-sm text-muted-foreground"
                  >
                    {gt("Loading…")}
                  </div>
                }
              >
                <InteractiveStartupPreview screen={screen} onEnter={onExit} preview />
              </Suspense>
            )}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPortal>
  );
}
