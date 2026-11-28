import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app";
import { Config } from "../core/config";
import { initDatabase, setDatabaseForTesting } from "../models/database";
import { setPiA2UClientForTesting } from "../modules/payouts/payouts.client";

const APP_STUDIO_LOGIN_PATH = "/pi/auth/v1/login";

describe("PiDrop API", () => {
  let tmpDir: string;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pidrop-test-"));
    const dbPath = path.join(tmpDir, "test.sqlite");
    const storageDir = path.join(tmpDir, "uploads");
    (Config as { storageDir: string }).storageDir = storageDir;
    (Config as { piNetworkApiKey: string }).piNetworkApiKey = "test_pi_api_key";
    (Config as { piWalletSeed: string }).piWalletSeed = "S_TEST_WALLET_SEED_FOR_MOCKED_UNIT_TESTS";
    const db = initDatabase(dbPath, storageDir);
    setDatabaseForTesting(db);
    setPiA2UClientForTesting(null);
    app = createApp();
  });

  afterEach(() => {
    setPiA2UClientForTesting(null);
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns health status and starter drops from SQLite", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe("ok");
    expect(health.headers["x-frame-options"]).toBeUndefined();
    expect(health.headers["content-security-policy"]).toContain("https://*.pinet.com");
    expect(health.headers["content-security-policy"]).toContain("https://socialchain.app");

    const list = await request(app).get("/api/v1/drops");
    expect(list.status).toBe(200);
    expect(list.body.data.items.length).toBeGreaterThanOrEqual(4);
  });

  it("rejects malformed auth payload via owi-validator", async () => {
    const res = await request(app).post("/api/v1/auth/pi").send({ accessToken: "short" });
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it("ignores browser-supplied uid/username and stores only App Studio identity", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          sessionToken: "appstudio_session_01",
          user: { uid: "verified_uid_from_studio", username: "verified_pioneer" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await request(app).post("/api/v1/auth/pi").send({
      accessToken: "valid_pi_access_token_spoof_test",
      uid: "attacker_spoofed_uid",
      username: "attacker_spoofed_user",
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user.piUid).toBe("verified_uid_from_studio");
    expect(res.body.data.user.username).toBe("verified_pioneer");

    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(Config.piAppStudioAuthUrl);
    expect(JSON.parse(String(calledInit?.body))).toEqual({
      accessToken: "valid_pi_access_token_spoof_test",
    });
  });

  it("authenticates Pioneer via App Studio, blocks unpurchased download, and unlocks atomically after U2A payment", async () => {
    let lastIntentRef = "";
    let lastAmount = 0;

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes(APP_STUDIO_LOGIN_PATH)) {
        return new Response(
          JSON.stringify({
            sessionToken: "appstudio_sess_alice",
            user: { uid: "pi_uid_123", username: "pioneer_alice" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/payments/pi_pay_001") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            identifier: "pi_pay_001",
            user_uid: "pi_uid_123",
            amount: lastAmount,
            direction: "user_to_app",
            metadata: { intentReference: lastIntentRef },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const authRes = await request(app).post("/api/v1/auth/pi").send({ accessToken: "valid_pi_access_token_123" });
    expect(authRes.status).toBe(200);
    const jwt = authRes.body.data.token as string;
    expect(authRes.body.data.user.username).toBe("pioneer_alice");

    const listRes = await request(app).get("/api/v1/drops");
    const firstDrop = listRes.body.data.items[0];
    lastAmount = firstDrop.pricePi;

    const blockedDownload = await request(app)
      .get(`/api/v1/drops/${firstDrop.id}/download`)
      .set("Authorization", `Bearer ${jwt}`);
    expect(blockedDownload.status).toBe(403);

    const intentRes = await request(app)
      .post("/api/v1/payments/intent")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ kind: "drop", dropId: firstDrop.id });
    expect(intentRes.status).toBe(201);
    const { intentReference } = intentRes.body.data;
    lastIntentRef = intentReference;

    const approveRes = await request(app)
      .post("/api/v1/payments/approve")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ paymentId: "pi_pay_001", intentReference });
    expect(approveRes.status).toBe(200);

    const completeRes = await request(app)
      .post("/api/v1/payments/complete")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ paymentId: "pi_pay_001", txid: "stellar_tx_001" });
    expect(completeRes.status).toBe(200);

    // Idempotent replay should not fail or duplicate entitlements
    const replayRes = await request(app)
      .post("/api/v1/payments/complete")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ paymentId: "pi_pay_001", txid: "stellar_tx_001" });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.status).toBe("completed");

    const downloadRes = await request(app)
      .get(`/api/v1/drops/${firstDrop.id}/download`)
      .set("Authorization", `Bearer ${jwt}`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.text.length).toBeGreaterThan(10);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it("credits creator balance from U2A sale and completes + reconciles A2U payouts safely", async () => {
    let buyerIntentRef = "";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes(APP_STUDIO_LOGIN_PATH)) {
        const body = JSON.parse(String(init?.body || "{}")) as { accessToken?: string };
        if (body.accessToken?.includes("creator_token")) {
          return new Response(
            JSON.stringify({ sessionToken: "s1", user: { uid: "pi_uid_creator", username: "pioneer_creator" } }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ sessionToken: "s2", user: { uid: "pi_uid_buyer", username: "pioneer_buyer" } }),
          { status: 200 }
        );
      }
      if (url.includes("/payments/pi_pay_sale_1") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            identifier: "pi_pay_sale_1",
            user_uid: "pi_uid_buyer",
            amount: 2.5,
            direction: "user_to_app",
            metadata: { intentReference: buyerIntentRef },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const creatorAuth = await request(app).post("/api/v1/auth/pi").send({ accessToken: "creator_token_12345" });
    const creatorJwt = creatorAuth.body.data.token as string;
    const buyerAuth = await request(app).post("/api/v1/auth/pi").send({ accessToken: "buyer_token_12345" });
    const buyerJwt = buyerAuth.body.data.token as string;

    const createDropRes = await request(app)
      .post("/api/v1/drops")
      .set("Authorization", `Bearer ${creatorJwt}`)
      .send({
        title: "Creator Pro Pack",
        tagline: "Practical toolkit for Pi creators",
        description: "Full markdown template and deployment notes for Pi creators.",
        category: "Templates",
        pricePi: 2.5,
        previewExcerpt: "Includes markdown templates and checklists.",
        fileName: "creator-pack.md",
        fileContent: "# Creator Pro Pack\nReady to use.\n",
      });
    expect(createDropRes.status).toBe(201);
    const dropId = createDropRes.body.data.id as number;

    const intentRes = await request(app)
      .post("/api/v1/payments/intent")
      .set("Authorization", `Bearer ${buyerJwt}`)
      .send({ kind: "drop", dropId });
    buyerIntentRef = intentRes.body.data.intentReference;

    await request(app)
      .post("/api/v1/payments/approve")
      .set("Authorization", `Bearer ${buyerJwt}`)
      .send({ paymentId: "pi_pay_sale_1", intentReference: buyerIntentRef });
    await request(app)
      .post("/api/v1/payments/complete")
      .set("Authorization", `Bearer ${buyerJwt}`)
      .send({ paymentId: "pi_pay_sale_1", txid: "tx_sale_1" });

    const summaryBefore = await request(app)
      .get("/api/v1/payouts/summary")
      .set("Authorization", `Bearer ${creatorJwt}`);
    expect(summaryBefore.status).toBe(200);
    expect(summaryBefore.body.data.availableBalancePi).toBe(2.5);

    const mockClient = {
      createPayment: vi.fn().mockResolvedValue("a2u_pay_001"),
      submitPayment: vi.fn().mockRejectedValueOnce(new Error("horizon_timeout")).mockResolvedValueOnce("a2u_tx_001"),
      completePayment: vi.fn().mockResolvedValue({
        identifier: "a2u_pay_001",
        status: { developer_completed: true },
      }),
      getPayment: vi.fn().mockResolvedValue({
        identifier: "a2u_pay_001",
        user_uid: "pi_uid_creator",
        amount: 2.5,
        memo: "Creator payout",
        metadata: {},
        from_address: "GAPP",
        to_address: "GUSER",
        direction: "app_to_user",
        status: {
          developer_approved: true,
          transaction_verified: false,
          developer_completed: false,
          cancelled: false,
          user_cancelled: false,
        },
        transaction: null,
        created_at: "2026-11-28T00:00:00Z",
        network: "Pi Testnet",
      }),
      cancelPayment: vi.fn(),
      getIncompleteServerPayments: vi.fn().mockResolvedValue([]),
    };
    setPiA2UClientForTesting(mockClient);

    const withdrawAttempt = await request(app)
      .post("/api/v1/payouts/withdraw")
      .set("Authorization", `Bearer ${creatorJwt}`)
      .send({ amountPi: 2.5, idempotencyKey: "withdraw_key_001" });
    expect(withdrawAttempt.status).toBe(502);
    const payoutId = withdrawAttempt.body.data.payoutId as number;

    const retrySameKey = await request(app)
      .post("/api/v1/payouts/withdraw")
      .set("Authorization", `Bearer ${creatorJwt}`)
      .send({ amountPi: 2.5, idempotencyKey: "withdraw_key_001" });
    expect(retrySameKey.status).toBe(200);
    expect(retrySameKey.body.data.piPaymentId).toBe("a2u_pay_001");

    const reconcileRes = await request(app)
      .post(`/api/v1/payouts/${payoutId}/reconcile`)
      .set("Authorization", `Bearer ${creatorJwt}`);
    expect(reconcileRes.status).toBe(200);
    expect(reconcileRes.body.data.status).toBe("completed");
    expect(reconcileRes.body.data.txid).toBe("a2u_tx_001");

    const summaryAfter = await request(app)
      .get("/api/v1/payouts/summary")
      .set("Authorization", `Bearer ${creatorJwt}`);
    expect(summaryAfter.body.data.availableBalancePi).toBe(0);
  });

  it("returns 503 explicitly when PI_NETWORK_API_KEY or PI_WALLET_SEED is missing", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ sessionToken: "s_999", user: { uid: "pi_uid_999", username: "pioneer_bob" } }),
        { status: 200 }
      )
    );

    const authRes = await request(app).post("/api/v1/auth/pi").send({ accessToken: "valid_pi_access_token_999" });
    const jwt = authRes.body.data.token as string;
    const listRes = await request(app).get("/api/v1/drops");
    const dropId = listRes.body.data.items[0].id as number;

    const intentRes = await request(app)
      .post("/api/v1/payments/intent")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ kind: "drop", dropId });

    (Config as { piNetworkApiKey: string }).piNetworkApiKey = "";
    const approveRes = await request(app)
      .post("/api/v1/payments/approve")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ paymentId: "pi_pay_missing_key", intentReference: intentRes.body.data.intentReference });
    expect(approveRes.status).toBe(503);

    (Config as { piNetworkApiKey: string }).piNetworkApiKey = "test_pi_api_key";
    (Config as { piWalletSeed: string }).piWalletSeed = "";
    const withdrawRes = await request(app)
      .post("/api/v1/payouts/withdraw")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ amountPi: 1 });
    expect(withdrawRes.status).toBe(503);
  });
});
