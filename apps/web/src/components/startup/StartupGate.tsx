import { useGT } from "gt-react";
import { ArrowDownIcon, ArrowRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { APP_BASE_NAME } from "../../branding";
import { I18nProvider } from "../../i18n/I18nProvider";
import { cn } from "../../lib/utils";
import type { StartupScreen } from "../../startup/startupPreference";
import { Button } from "../ui/button";
import { BlendCursorStartupScene } from "./BlendCursorStartupScene";
import { LanyardStartupScene } from "./LanyardStartupScene";
import { ParticleStartupScene } from "./ParticleStartupScene";
import styles from "./startupGate.module.css";

type InteractiveStartupScreen = Exclude<StartupScreen, "standard">;

export function StartupGate({
  screen,
  children,
}: {
  readonly screen: InteractiveStartupScreen;
  readonly children: ReactNode;
}) {
  const [entered, setEntered] = useState(false);
  if (entered) return children;

  return (
    <I18nProvider>
      <StartupStage screen={screen} onEnter={() => setEntered(true)} />
    </I18nProvider>
  );
}

export function StartupStage({
  screen,
  onEnter,
  preview = false,
}: {
  readonly screen: InteractiveStartupScreen;
  readonly onEnter: () => void;
  readonly preview?: boolean;
}) {
  const gt = useGT();
  const enterLabel = preview
    ? gt("End preview")
    : gt("Enter {appName}", { appName: APP_BASE_NAME });
  const lanyardHint = preview
    ? gt("Hold the pass, pull it down, then release.")
    : gt("Hold the pass, pull it down, then release to enter.");
  const clickHint = preview ? gt("Click anywhere to end preview") : gt("Click anywhere to enter");
  const isBlendCursor = screen === "blend-cursor";
  const Element = preview ? "div" : "main";

  return (
    <Element
      aria-label={preview ? undefined : enterLabel}
      className={cn(
        "relative isolate flex min-h-0 w-full flex-col overflow-hidden",
        preview ? "h-full" : "h-dvh",
        styles.stage,
      )}
    >
      {screen === "lanyard" ? (
        <>
          <div className="relative min-h-0 flex-1">
            <LanyardStartupScene onEnter={onEnter} appName={APP_BASE_NAME} label={lanyardHint} />
          </div>
          <div
            className={cn(
              "relative z-10 flex shrink-0 flex-col items-center gap-2 px-5 pt-2 text-center sm:gap-4",
              styles.lanyardFooter,
            )}
          >
            <p
              className={cn(
                "flex items-center justify-center gap-2 text-sm font-medium",
                styles.hint,
              )}
            >
              <ArrowDownIcon aria-hidden="true" className={cn("size-4 shrink-0", styles.accent)} />
              {lanyardHint}
            </p>
            <Button size="lg" className="min-h-11" onClick={onEnter}>
              {enterLabel}
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          </div>
        </>
      ) : (
        <>
          {isBlendCursor ? (
            <BlendCursorStartupScene wordmark={APP_BASE_NAME} />
          ) : (
            <ParticleStartupScene wordmark={APP_BASE_NAME} />
          )}
          <button
            type="button"
            aria-label={enterLabel}
            data-screen={screen}
            className={cn(
              "absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-end gap-3 px-5 text-center outline-hidden",
              styles.fullScreenEntry,
            )}
            onClick={onEnter}
          >
            <span
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors motion-reduce:transition-none",
                styles.entryPrompt,
              )}
            >
              {clickHint}
              <ArrowRightIcon aria-hidden="true" className={cn("size-4", styles.accent)} />
            </span>
          </button>
        </>
      )}
    </Element>
  );
}
