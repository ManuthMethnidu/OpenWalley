import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  preview: {
    realtime: {
      allowedOrigins: [
        "https://openwalley.mteck.tech",
        "http://localhost:8419",
        "https://localhost",
      ],
    },
  },
  functions: {
    hello: {
      name: "OpenWalley ledger API",
      source: "./server/neon/handler.ts",
      env: {
        OW_VAULT_KEY: { value: process.env.OW_VAULT_KEY, required: true },
        OW_LIVE_SECRET: {
          value: process.env.NEON_REALTIME_SECRET,
          required: true,
        },
        OW_LIVE_URL: { value: process.env.NEON_REALTIME_URL, required: true },
      },
    },
  },
});
