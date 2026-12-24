import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["worker/chat.eval.ts"] } });
