import { promises as fs } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { defineConfig } from "@rslib/core"

const require = createRequire(import.meta.url)
const isProduction = process.env.NODE_ENV === "production"

// rslib generates JS stubs for CSS-only entries. Remove them.
const CSS_ONLY_ENTRIES = ["overrides", "material-icons"]

async function removeCSSOnlyJSStubs(distPath) {
  for (const name of CSS_ONLY_ENTRIES) {
    for (const ext of [".js", ".js.map"]) {
      await fs.unlink(join(distPath, name + ext)).catch(() => {})
    }
  }
}

const outputConfig = {
  distPath: {
    root: "django_prose_editor/static/django_prose_editor/",
    css: "",
    js: "",
    font: "",
  },
  filename: {
    js: "[name].js",
    css: "[name].css",
  },
  sourceMap: true,
  minify: isProduction,
  target: "web",
  assetPrefix: "./",
}

export default defineConfig({
  lib: [
    // Editor library + CSS: UMD exposes window.DjangoProseEditor
    {
      autoExternal: false,
      bundle: true,
      format: "umd",
      umdName: "DjangoProseEditor",
      syntax: "es2022",
      source: {
        entry: {
          editor: "./src/editor.js",
          overrides: "./src/overrides.css",
          "material-icons": "./src/material-icons.css",
        },
      },
      output: outputConfig,
    },
    // Presets: IIFE, editor external resolved to the UMD global
    {
      autoExternal: false,
      bundle: true,
      format: "iife",
      syntax: "es2022",
      source: {
        entry: {
          default: "./src/default.js",
          configurable: "./src/configurable.js",
        },
      },
      output: {
        ...outputConfig,
        externals: {
          "django-prose-editor/editor": "DjangoProseEditor",
        },
      },
    },
  ],
  tools: {
    postcss: (opts) => {
      opts.postcssOptions.plugins = [require("autoprefixer")()]
    },
    rspack: {
      optimization: {
        runtimeChunk: false,
      },
      output: {
        devtoolModuleFilenameTemplate: (info) =>
          info.resourcePath.replace(`${process.cwd()}/`, ""),
      },
      plugins: [
        {
          apply: (compiler) => {
            compiler.hooks.afterDone.tap(
              "RemoveCSSOnlyJSStubs",
              async () => {
                await removeCSSOnlyJSStubs(outputConfig.distPath.root)
              },
            )
          },
        },
      ],
    },
  },
})
