import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

async function loadSeal(secret: string) {
  vi.resetModules();
  process.env.GUEST_QUIZ_SECRET = secret;
  return import("./seal");
}

describe("guest answer-key sealing", () => {
  beforeEach(() => {
    delete process.env.GUEST_QUIZ_SECRET;
  });

  it("round-trips the payload", async () => {
    const { seal, unseal } = await loadSeal("test-secret-one");
    const payload = { id: "guest-1", items: [{ answer: "b", accepted: ["x"] }] };
    expect(unseal(seal(payload))).toEqual(payload);
  });

  it("does not expose the answers in the token", async () => {
    const { seal } = await loadSeal("test-secret-one");
    const token = seal({ items: [{ answer: "Classical conditioning" }] });
    expect(token).not.toContain("Classical");
    expect(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).not.toContain("Classical");
  });

  it("rejects a tampered token", async () => {
    const { seal, unseal } = await loadSeal("test-secret-one");
    const token = seal({ items: [{ answer: "a" }] });
    const raw = Buffer.from(token.split(".")[1], "base64url");
    raw[raw.length - 1] ^= 1;
    expect(unseal(`v1.${raw.toString("base64url")}`)).toBeNull();
  });

  it("rejects tokens sealed with another key, and garbage", async () => {
    const first = await loadSeal("test-secret-one");
    const token = first.seal({ items: [] });
    const second = await loadSeal("test-secret-two");
    expect(second.unseal(token)).toBeNull();
    expect(second.unseal("v1.abc")).toBeNull();
    expect(second.unseal("nonsense")).toBeNull();
  });
});
