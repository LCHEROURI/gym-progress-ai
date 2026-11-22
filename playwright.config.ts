import { defineConfig } from "@playwright/test";

const PORT = 5311;

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    // Required responsive audit widths: 320, 375, 768, 1024, 1440.
    { name: "320", use: { viewport: { width: 320, height: 800 } } },
    { name: "375", use: { viewport: { width: 375, height: 812 } } },
    { name: "768", use: { viewport: { width: 768, height: 1024 } } },
    { name: "1024", use: { viewport: { width: 1024, height: 768 } } },
    { name: "1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/smoke.html`,
    reuseExistingServer: true,
    timeout: 30_000,
    env: {
      VITE_FIREBASE_API_KEY: process.env.VITE_FIREBASE_API_KEY || "demo-api-key",
      VITE_FIREBASE_AUTH_DOMAIN: process.env.VITE_FIREBASE_AUTH_DOMAIN || "demo.firebaseapp.com",
      VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID || "demo-project",
      VITE_FIREBASE_STORAGE_BUCKET: process.env.VITE_FIREBASE_STORAGE_BUCKET || "demo.appspot.com",
      VITE_FIREBASE_MESSAGING_SENDER_ID: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
      VITE_FIREBASE_APP_ID: process.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:abcdef",
    },
  },
});
