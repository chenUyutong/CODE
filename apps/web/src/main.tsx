import React from "react";
import ReactDOM from "react-dom/client";

import "@fontsource-variable/inter";
import "./index.css";

import { trackKeyboardLayout } from "./keyboardLayout";
import { hasCloudPublicConfig } from "./cloud/publicConfig";
import { isElectron } from "./env";
import { startAppServices } from "./appInit";
import { AppRoot } from "./AppRoot";
import { whenLocaleReady } from "./i18n/runtime";
import { chunkLoadState } from "./lib/chunkReloadGuard";
import { isWorkspaceStartup, readStartupScreen } from "./startup/startupPreference";

const stopTrackingKeyboardLayout = trackKeyboardLayout();
import.meta.hot?.dispose(stopTrackingKeyboardLayout);

const router = startAppServices();

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

const app = <AppRoot router={router} />;
const startupScreen = readStartupScreen();
const startupGateModule =
  startupScreen !== "standard" && isWorkspaceStartup(router.history.location.pathname)
    ? import("./components/startup/StartupGate").catch(() => null)
    : null;

// Split by runtime to keep Clerk out of local startup and clerk-js out of browser builds.
const managedAuthShellModule =
  clerkPublishableKey && hasCloudPublicConfig()
    ? isElectron
      ? import("./components/clerk/ElectronManagedAuthShell")
      : import("./components/clerk/BrowserManagedAuthShell")
    : null;

export const startup = Promise.all([
  managedAuthShellModule?.then((module) => module.default) ?? null,
  // Chained so settings have usually hydrated; English resolves without a chunk load.
  router.load().then(whenLocaleReady),
  startupGateModule,
])
  .then(([ManagedAuthShell, , startupGate]) => {
    // Route chunk failures resolve router.load() and surface later through the error boundary.
    if (chunkLoadState.reloadScheduled) return;
    const content =
      ManagedAuthShell && clerkPublishableKey ? (
        <ManagedAuthShell publishableKey={clerkPublishableKey}>{app}</ManagedAuthShell>
      ) : (
        app
      );
    const launch =
      startupGate && startupScreen !== "standard" ? (
        <startupGate.StartupGate screen={startupScreen}>{content}</startupGate.StartupGate>
      ) : (
        content
      );
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <React.StrictMode>{launch}</React.StrictMode>,
    );
  })
  .catch((error: unknown) => {
    if (chunkLoadState.reloadScheduled) return;
    throw error;
  });
