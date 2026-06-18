import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { resolve } from "path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],
    define: {
      __SUPABASE_URL__: JSON.stringify(env.SUPABASE_URL ?? ""),
      __SUPABASE_ANON_KEY__: JSON.stringify(env.SUPABASE_ANON_KEY ?? "")
    },
    resolve: {
      alias: [
        {
          find: /^react-native-screens(\/.*)?$/,
          replacement: resolve(__dirname, "src/web/reactNativeScreens.tsx")
        },
        {
          find: "react-native/Libraries/Utilities/codegenNativeComponent",
          replacement: resolve(__dirname, "src/web/nativeStubs.ts")
        },
        {
          find: "react-native/Libraries/Utilities/codegenNativeCommands",
          replacement: resolve(__dirname, "src/web/nativeStubs.ts")
        },
        {
          find: "react-native",
          replacement: "react-native-web"
        }
      ],
      extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".jsx", ".js", ".json"]
    },
    optimizeDeps: {
      exclude: ["react-native-screens"],
      esbuildOptions: {
        loader: {
          ".js": "jsx"
        }
      }
    },
    server: {
      host: "127.0.0.1",
      port: 5173
    }
  };
});
