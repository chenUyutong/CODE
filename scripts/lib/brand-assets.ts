export const CCODEX_ICON_ASSETS = {
  sourcePng: "assets/ccodex/app-icon.png",
  mobilePng: "assets/ccodex/ios.png",
  windowsIco: "assets/ccodex/windows.ico",
} as const;

export type WebAssetBrand = "development" | "nightly" | "production";

export const WEB_ASSET_CHANNELS = ["latest", "nightly"] as const;

export type WebAssetChannel = (typeof WEB_ASSET_CHANNELS)[number];

export function resolveWebAssetBrandForChannel(channel: WebAssetChannel): WebAssetBrand {
  return channel === "nightly" ? "nightly" : "production";
}

export interface IconOverride {
  readonly sourceRelativePath: string;
  readonly targetRelativePath: string;
}

export const WEB_ICON_TARGET_FILENAMES = {
  faviconIco: "favicon.ico",
  favicon16Png: "favicon-16x16.png",
  favicon32Png: "favicon-32x32.png",
  appleTouchIconPng: "apple-touch-icon.png",
  icon192Png: "icon-192x192.png",
  icon512Png: "icon-512x512.png",
} as const;

export function resolveWebIconOverrides(targetDirectory: string): ReadonlyArray<IconOverride> {
  return Object.values(WEB_ICON_TARGET_FILENAMES).map((filename) => ({
    sourceRelativePath: `apps/web/public/${filename}`,
    targetRelativePath: `${targetDirectory}/${filename}`,
  }));
}

export const DEVELOPMENT_ICON_OVERRIDES = resolveWebIconOverrides("dist/client");
