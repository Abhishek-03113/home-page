// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
//
// Vite 8 supports tsconfig paths natively, so we strip the injected vite-tsconfig-paths plugin
// and enable resolve.tsconfigPaths instead (the package still peer-depends on the plugin).
import { defineConfig as defineLovableConfig } from "@lovable.dev/vite-tanstack-config";
import type { ConfigEnv, PluginOption, UserConfig } from "vite";

const lovableConfig = defineLovableConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      tsconfigPaths: true,
    },
  },
});

function withoutTsconfigPathsPlugin(plugins: PluginOption[] | undefined): PluginOption[] {
  return (plugins ?? [])
    .flat()
    .filter(
      (plugin) =>
        !(
          plugin &&
          typeof plugin === "object" &&
          "name" in plugin &&
          (plugin.name === "vite-tsconfig-paths" ||
            plugin.name === "vite-plugin-tsconfig-paths")
        ),
    );
}

export default async (env: ConfigEnv): Promise<UserConfig> => {
  const config = await lovableConfig(env);
  return {
    ...config,
    plugins: withoutTsconfigPathsPlugin(config.plugins),
    server: {
      ...config.server,
      proxy: {
        "/api": {
          target: "http://localhost:8787",
          changeOrigin: true,
        },
      },
    },
  };
};
