#!/usr/bin/env node

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { Command, Flag } from "effect/cli";
import sharp, { type Sharp } from "sharp";

import { CCODEX_ICON_ASSETS, WEB_ICON_TARGET_FILENAMES } from "./lib/brand-assets.ts";
import { encodePngIco, WINDOWS_ICON_SIZES } from "./lib/icon-export.ts";

class IconRenderError extends Schema.TaggedError<
  IconRenderError,
  { readonly brand: unique symbol }
>()("IconRenderError", {
  rendition: Schema.String,
  cause: Schema.Defect(),
}) {}

class IconExportAssetsStaleError extends Schema.TaggedError<
  IconExportAssetsStaleError,
  { readonly brand: unique symbol }
>()("IconExportAssetsStaleError", { paths: Schema.Array(Schema.String) }) {
  override get message() {
    return `Stale CODE icons: ${this.paths.join(", ")}`;
  }
}

const render = (rendition: string, image: Sharp) =>
  Effect.tryPromise({
    try: () => image.toBuffer(),
    catch: (cause) => new IconRenderError({ rendition, cause }),
  });

const renderIcons = Effect.fn("iconExport.renderIcons")(function* (
  source: Uint8Array,
  androidOnly: boolean,
) {
  // Keep the visible tile inside the adaptive and splash icon masks.
  const android = yield* render(
    "Android",
    sharp(source)
      .resize(760, 760)
      .extend({
        top: 196,
        bottom: 196,
        left: 196,
        right: 196,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png(),
  );
  const androidOutput = ["apps/mobile/assets/ccodex-android-icon.png", android] as const;
  if (androidOnly) return [androidOutput];

  const png = (size: number) =>
    render(`${size}×${size}`, sharp(source).resize(size, size).png({ compressionLevel: 9 }));
  const windowsRenditions = yield* Effect.forEach(
    WINDOWS_ICON_SIZES,
    (size) => png(size).pipe(Effect.map((contents) => ({ size, contents }))),
    { concurrency: "unbounded" },
  );
  const windows = encodePngIco(windowsRenditions);
  const bySize = new Map<number, Buffer>(
    windowsRenditions.map(({ size, contents }) => [size, contents]),
  );
  const webPng = (size: number) => {
    const shared = bySize.get(size);
    return shared === undefined ? png(size) : Effect.succeed(shared);
  };

  const ios = yield* render(
    "iOS",
    sharp(source)
      .resize(1024, 1024)
      .flatten({ background: "#151719" })
      .png({ compressionLevel: 9 }),
  );
  const webDirectory = "apps/web/public";
  return [
    [CCODEX_ICON_ASSETS.mobilePng, ios],
    [CCODEX_ICON_ASSETS.windowsIco, windows],
    androidOutput,
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.faviconIco}`, windows],
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.favicon16Png}`, yield* webPng(16)],
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.favicon32Png}`, yield* webPng(32)],
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.appleTouchIconPng}`, yield* webPng(180)],
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.icon192Png}`, yield* webPng(192)],
    [`${webDirectory}/${WEB_ICON_TARGET_FILENAMES.icon512Png}`, yield* webPng(512)],
  ] as const;
});

const exportBrandIcons = Effect.fn("exportBrandIcons")(function* (
  checkOnly: boolean,
  androidOnly: boolean,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = path.resolve(import.meta.dirname, "..");
  const source = yield* fs.readFile(path.join(root, CCODEX_ICON_ASSETS.sourcePng));
  const outputs = yield* renderIcons(source, androidOnly);
  const stale: string[] = [];

  for (const [relativePath, contents] of outputs) {
    const target = path.join(root, relativePath);
    if (checkOnly) {
      const matches = yield* fs.readFile(target).pipe(
        Effect.map((current) => contents.equals(current)),
        Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed(false)),
      );
      if (!matches) stale.push(relativePath);
    } else {
      const directory = path.dirname(target);
      yield* fs.makeDirectory(directory, { recursive: true });
      const temporary = yield* fs.makeTempFileScoped({
        directory,
        prefix: ".code-icon-export-",
        suffix: ".tmp",
      });
      yield* fs.writeFile(temporary, contents);
      yield* fs.rename(temporary, target);
    }
  }

  if (stale.length > 0) return yield* new IconExportAssetsStaleError({ paths: stale });
  yield* Console.log(
    checkOnly
      ? `All ${outputs.length} generated CODE icons are current.`
      : `Updated ${outputs.length} generated CODE icons.`,
  );
});

const exportBrandIconsCommand = Command.make(
  "export-brand-icons",
  {
    check: Flag.Boolean("check").pipe(
      Flag.withDescription("Verify generated icon assets without modifying files."),
      Flag.withDefault(false),
    ),
    androidOnly: Flag.Boolean("android-only").pipe(
      Flag.withDescription("Only export or check the Android app icon."),
      Flag.withDefault(false),
    ),
  },
  ({ check, androidOnly }) => exportBrandIcons(check, androidOnly).pipe(Effect.scoped),
).pipe(Command.withDescription("Export the CODE icons from the selected app artwork."));

if (import.meta.main) {
  Command.run(exportBrandIconsCommand, { version: "0.0.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
