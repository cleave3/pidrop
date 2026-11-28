import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { authenticateWithPiSdk, isPiNetEnvironment, startPiSdkPayment } from "./services/piSdk";

describe("PiDrop App", () => {
  afterEach(() => {
    delete window.Pi;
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

  it("awaits Pi.init({ version: '2.0' }) without sandbox flag and returns only accessToken", async () => {
    const initMock = vi.fn().mockResolvedValue(undefined);
    const authMock = vi.fn().mockResolvedValue({
      accessToken: "pi_token_abc",
      user: { uid: "spoof_uid", username: "spoof_name" },
    });

    window.Pi = {
      init: initMock,
      authenticate: authMock,
      createPayment: vi.fn(),
    };

    const token = await authenticateWithPiSdk();
    expect(initMock).toHaveBeenCalledWith({ version: "2.0" });
    expect(authMock).toHaveBeenCalled();
    expect(token).toBe("pi_token_abc");
  });

  it("detects PiNet referrer and blocks startPiSdkPayment with a clear Pi Browser message", async () => {
    const referrerSpy = vi.spyOn(document, "referrer", "get").mockReturnValue("https://app5828.pinet.com/");
    expect(isPiNetEnvironment()).toBe(true);

    await expect(
      startPiSdkPayment(
        { amount: 1, memo: "Test", metadata: {} },
        {
          onReadyForServerApproval: vi.fn(),
          onReadyForServerCompletion: vi.fn(),
          onCancel: vi.fn(),
          onError: vi.fn(),
        }
      )
    ).rejects.toThrow(/Pi Payments are unsupported inside PiNet/i);

    referrerSpy.mockRestore();
  });
});
