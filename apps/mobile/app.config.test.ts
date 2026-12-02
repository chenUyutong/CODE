import { DEFAULT_HOSTED_APP_URL } from "@t3tools/shared/connectAuth";
import { afterEach, expect, it, vi } from "vite-plus/test";

import appleAppSiteAssociation from "../web/public/.well-known/apple-app-site-association.json";
import assetLinks from "../web/public/.well-known/assetlinks.json";

// Keep config parsing independent of local env files and build credentials.
vi.mock("../../scripts/lib/public-config.ts", () => ({
  loadRepoEnv: () => ({ APP_VARIANT: process.env.APP_VARIANT }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadConfig(variant: string | undefined) {
  vi.resetModules();
  vi.stubEnv("APP_VARIANT", variant);
  return (await import("./app.config.ts")).default;
}

it.each(["prod", ""])("rejects APP_VARIANT=%j before selecting production IDs", async (value) => {
  await expect(loadConfig(value)).rejects.toThrow(
    "APP_VARIANT must be development, preview, or production.",
  );
});

it.each(["development", "preview", "production"])(
  "uses the selected launcher and splash icon for %s",
  async (value) => {
    const config = await loadConfig(value);
    const splash = config.plugins?.find(
      (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
    );
    expect(config.icon).toBe("../../assets/ccodex/ios.png");
    expect(config.ios?.icon).toBe(config.icon);
    expect(config.android?.icon).toBe(config.icon);
    expect(config.android?.adaptiveIcon?.foregroundImage).toBe("./assets/ccodex-android-icon.png");
    expect(splash).toMatchObject([
      "expo-splash-screen",
      {
        image: "../../assets/ccodex/app-icon.png",
        android: { image: config.android?.adaptiveIcon?.foregroundImage },
      },
    ]);
  },
);

it.each([
  [undefined, "CODE", "com.t3tools.t3code"],
  ["development", "CODE Dev", "com.t3tools.t3code.dev"],
  ["preview", "CODE Preview", "com.t3tools.t3code.preview"],
  ["production", "CODE", "com.t3tools.t3code"],
])(
  "uses the display name and native identifiers for APP_VARIANT=%j",
  async (value, name, identifier) => {
    const config = await loadConfig(value);
    expect(config.name).toBe(name);
    expect(config.ios?.bundleIdentifier).toBe(identifier);
    expect(config.android?.package).toBe(identifier);
    // Copied thread links open this app only while app.t3.codes lists it.
    const host = new URL(DEFAULT_HOSTED_APP_URL).host;
    expect(config.ios?.associatedDomains).toContain(`applinks:${host}`);
    expect(appleAppSiteAssociation.applinks.details[0]?.appIDs).toContain(
      `${config.ios?.appleTeamId}.${identifier}`,
    );
    expect(config.android?.intentFilters?.[0]?.data).toEqual([
      { scheme: "https", host, pathPrefix: "/threads/" },
    ]);
    expect(assetLinks.map((link) => link.target.package_name)).toContain(identifier);
  },
);
