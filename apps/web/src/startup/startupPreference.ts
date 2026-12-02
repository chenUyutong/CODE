import * as Schema from "effect/Schema";

import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  writeLocalStorageValue,
} from "../hooks/useLocalStorage";

const STARTUP_SCREEN_KEY = "t3code:startup-screen";
const StartupScreenSchema = Schema.Literals(["standard", "lanyard", "particles", "blend-cursor"]);
export type StartupScreen = typeof StartupScreenSchema.Type;

export function readStartupScreen(): StartupScreen {
  return readLocalStorageValue(STARTUP_SCREEN_KEY, "standard", StartupScreenSchema);
}

export function subscribeStartupScreen(onChange: () => void): () => void {
  return subscribeLocalStorageKey(STARTUP_SCREEN_KEY, onChange);
}

export function writeStartupScreen(screen: StartupScreen): void {
  writeLocalStorageValue(STARTUP_SCREEN_KEY, screen, "standard", StartupScreenSchema);
}

// External flows should proceed directly to the link's destination.
export function isWorkspaceStartup(pathname: string): boolean {
  return !/^\/(?:pair|connect|connect-agent|approve-agent|oauth|guest|threads|projects)(?:\/|$)/.test(
    pathname,
  );
}
