import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

describe("PiDrop App", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders storefront headline and drops returned by the API", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/drops")) {
        return new Response(
          JSON.stringify({
            success: true,
            message: "OK",
            data: {
              categories: ["All", "Guides"],
              items: [
                {
                  id: 1,
                  slug: "test-drop",
                  title: "Test Pi Guide",
                  tagline: "Starter guide for Pi Sandbox testing",
                  description: "Detailed guide description",
                  category: "Guides",
                  pricePi: 1.5,
                  creatorUsername: "pidrop_studio",
                  previewExcerpt: "Includes CSP presets",
                  fileName: "guide.md",
                  fileSizeBytes: 120,
                  downloadCount: 3,
                  createdAt: "2026-11-28T00:00:00Z",
                  unlocked: false,
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, message: "OK", data: { items: [] } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    );

    expect(screen.getByText(/Digital drops & creator tips/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Test Pi Guide")).toBeInTheDocument();
    });
  });
});
