# Brand icons

The CODE app uses [the selected PNG](ccodex/app-icon.png) as its icon source.

- `vp run icons:export` generates the iOS and Android assets, Windows ICO, and web icons.
- `vp run icons:export:android` regenerates the Android launcher and splash artwork only.
- `vp run icons:check` verifies the generated files against the source.

The macOS launcher generates its ICNS from the same PNG when it builds the app bundle.
