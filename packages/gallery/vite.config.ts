import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 3210 },
  build: {
    rollupOptions: {
      input: { index: "index.html", showcase: "showcase.html", plain: "plain.html" },
    },
  },
});
