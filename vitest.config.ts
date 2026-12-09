import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { dedupe: ["react", "react-dom"] },
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
    // Bundle the linked UI packages so their transitive hooks resolve the app's React.
    deps: {
      optimizer: {
        client: {
          enabled: true,
          include: ["@javaabu/onu", "@javaabu/onu/editor", "@javaabu/i18n", "@javaabu/i18n/react"],
          exclude: ["react", "react-dom"],
        },
      },
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/types.ts"],
      reporter: ["text-summary", "lcov", "json-summary"],
      // Onu's maps adapter needs Google Maps, so it is only typechecked.
      thresholds: { lines: 85, statements: 82, functions: 82, branches: 68 },
    },
  },
})
