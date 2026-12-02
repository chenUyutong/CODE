import type { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { msg, T, useGT, useMessages } from "gt-react";
import { CheckIcon } from "lucide-react";
import { useId, useRef, useSyncExternalStore } from "react";

import { APP_BASE_NAME } from "~/branding";
import { cn } from "~/lib/utils";
import {
  readStartupScreen,
  subscribeStartupScreen,
  writeStartupScreen,
  type StartupScreen,
} from "~/startup/startupPreference";

import { Button } from "../ui/button";
import { Dialog, DialogTrigger } from "../ui/dialog";
import { RadioGroup } from "../ui/radio-group";
import { SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { StartupScreenPreview } from "./StartupScreenPreview";
import previewStyles from "./startupScreenThumbnail.module.css";

const screenOptions = [
  { value: "standard", label: msg("Standard (default)") },
  { value: "lanyard", label: msg("Lanyard") },
  { value: "particles", label: msg("Particles") },
  { value: "blend-cursor", label: msg("Blend cursor") },
] as const satisfies ReadonlyArray<{ readonly value: StartupScreen; readonly label: string }>;

function StartupScreenThumbnail({ screen }: { readonly screen: StartupScreen }) {
  return (
    <span
      aria-hidden="true"
      className={`${previewStyles.preview} relative isolate grid aspect-video w-full place-items-center overflow-hidden rounded-lg`}
      data-screen={screen}
    >
      {screen === "standard" ? (
        <img src="/apple-touch-icon.png" alt="" className="size-8 rounded-md sm:size-10" />
      ) : screen === "lanyard" ? (
        <span className={`${previewStyles.badge} text-4xs font-semibold`}>{APP_BASE_NAME}</span>
      ) : screen === "particles" ? (
        <span className={previewStyles.particleWordmark}>{APP_BASE_NAME}</span>
      ) : (
        <span className="absolute inset-0 grid place-items-center bg-zinc-25 text-black">
          <span className="text-xl font-black tracking-tight">{APP_BASE_NAME}</span>
          <span className="absolute top-1/2 left-1/2 size-10 -translate-y-1/2 rounded-full bg-white mix-blend-difference" />
        </span>
      )}
    </span>
  );
}

export function StartupScreenSettings() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const selection = useSyncExternalStore(subscribeStartupScreen, readStartupScreen);
  const descriptionId = useId();
  const previewActions = useRef<DialogPrimitive.Root.Actions>(null);
  const section = searchableSetting("startup-screen");

  return (
    <SettingsSection {...section} variant="plain">
      <Dialog<StartupScreen> actionsRef={previewActions}>
        {({ payload }) => {
          const preview = screenOptions.find((option) => option.value === payload);
          return (
            <>
              <div className="@container space-y-3">
                <p id={descriptionId} className="px-3 text-sm text-muted-foreground sm:px-4">
                  {gt("Applies the next time you open or reload the app.")}
                </p>
                <RadioGroup
                  aria-label={section.title}
                  aria-describedby={descriptionId}
                  className="grid grid-cols-1 @min-[28rem]:grid-cols-2 @min-[48rem]:grid-cols-4"
                  value={selection}
                  onValueChange={(value) => {
                    const option = screenOptions.find((option) => option.value === value);
                    if (option) writeStartupScreen(option.value);
                  }}
                >
                  {screenOptions.map(({ value, label }) => {
                    const name = m(label);
                    return (
                      <div
                        key={value}
                        className={cn(
                          "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] rounded-xl border border-border/70 bg-card/60 @min-[28rem]:grid-cols-1 @min-[28rem]:grid-rows-[1fr_auto]",
                          value === selection && "border-ring bg-accent/30",
                        )}
                      >
                        <RadioPrimitive.Root
                          value={value}
                          className="grid min-w-0 cursor-pointer grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-2.5 rounded-xl p-2 text-left outline-none transition-colors hover:bg-accent/10 active:bg-accent/40 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-solid focus-visible:outline-ring motion-reduce:transition-none @min-[28rem]:flex @min-[28rem]:flex-col @min-[28rem]:items-stretch"
                        >
                          <StartupScreenThumbnail screen={value} />
                          <span className="flex min-w-0 items-center justify-between gap-2 px-1 text-sm font-medium text-foreground">
                            <span className="min-w-0 wrap-break-word">{name}</span>
                            <span
                              aria-hidden="true"
                              className="grid size-4 shrink-0 place-items-center"
                            >
                              <RadioPrimitive.Indicator className="grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                                <CheckIcon className="size-3" />
                              </RadioPrimitive.Indicator>
                            </span>
                          </span>
                        </RadioPrimitive.Root>
                        <DialogTrigger
                          aria-label={gt("Preview {name}", { name })}
                          className="me-2 self-center @min-[28rem]:mb-2 @min-[28rem]:justify-self-end"
                          payload={value}
                          render={<Button size="sm-touch" variant="outline" />}
                          onKeyDown={(event) => {
                            if (event.key.startsWith("Arrow")) event.stopPropagation();
                          }}
                        >
                          <T>Preview</T>
                        </DialogTrigger>
                      </div>
                    );
                  })}
                </RadioGroup>
              </div>
              {preview && (
                <StartupScreenPreview
                  screen={preview.value}
                  label={m(preview.label)}
                  onExit={() => previewActions.current?.close()}
                />
              )}
            </>
          );
        }}
      </Dialog>
    </SettingsSection>
  );
}
