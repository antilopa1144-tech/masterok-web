import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://ortharis.com",
  output: "static",
  trailingSlash: "never",
  integrations: [svelte(), mdx()],
  vite: {
    plugins: [tailwindcss()],
  },
});
