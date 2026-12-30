import { cpSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The translation engine loads its own files by name, so they're copied as they are.
cpSync("node_modules/@browsermt/bergamot-translator/worker", "public/translator", { recursive: true });

// Relative paths let the same build work at a domain root or under /fine-print/ on GitHub Pages.
export default defineConfig({ base: "./", plugins: [react()], worker: { format: "es" } });
