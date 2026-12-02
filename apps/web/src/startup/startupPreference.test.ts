import { describe, expect, it, vi } from "vite-plus/test";

import {
  isWorkspaceStartup,
  readStartupScreen,
  subscribeStartupScreen,
  writeStartupScreen,
} from "./startupPreference";

describe("startup screen preference", () => {
  it("defaults to standard and persists an interactive screen", () => {
    const values = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage }));
    try {
      expect(readStartupScreen()).toBe("standard");
      const notify = vi.fn();
      const unsubscribe = subscribeStartupScreen(notify);
      writeStartupScreen("lanyard");
      writeStartupScreen("particles");
      expect(readStartupScreen()).toBe("particles");
      writeStartupScreen("blend-cursor");
      expect(notify).toHaveBeenCalledTimes(3);

      unsubscribe();
      vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage }));
      expect(readStartupScreen()).toBe("blend-cursor");
      writeStartupScreen("standard");
      expect(readStartupScreen()).toBe("standard");
      expect(notify).toHaveBeenCalledTimes(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not interrupt pairing, authorization, or shared links", () => {
    expect(isWorkspaceStartup("/")).toBe(true);
    expect(isWorkspaceStartup("/settings/appearance")).toBe(true);
    expect(isWorkspaceStartup("/pair")).toBe(false);
    expect(isWorkspaceStartup("/connect-agent")).toBe(false);
    expect(isWorkspaceStartup("/guest")).toBe(false);
    expect(isWorkspaceStartup("/threads/environment/thread")).toBe(false);
  });
});
