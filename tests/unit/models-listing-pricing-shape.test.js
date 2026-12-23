import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  getProviderConnections: vi.fn(async () => [{
    id: 1,
    provider: "clinepass",
    isActive: true,
    providerSpecificData: { enabledModels: ["cline-pass/glm-5.3"] },
  }]),
  getCombos: vi.fn(async () => []),
  getCustomModels: vi.fn(async () => []),
  getModelAliases: vi.fn(async () => ({})),
  getPricingForModel: vi.fn(async () => ({ input: 1, output: 4, cached: 0.5, cache_creation: 1 })),
}));

vi.mock("@/lib/localDb", () => db);
vi.mock("@/lib/disabledModelsDb", () => ({ getDisabledModels: vi.fn(async () => ({})) }));

const { buildModelsList } = await import("../../src/app/api/v1/models/route.js");

describe("listing prices decode like OpenRouter", () => {
  it("publishes decimal strings, not numbers", async () => {
    const models = await buildModelsList(["llm"]);
    const entry = models.find((m) => m.id.includes("glm-5.3"));
    expect(entry?.pricing).toBeDefined();
    for (const v of Object.values(entry.pricing)) expect(typeof v).toBe("string");
    expect(entry.pricing).toMatchObject({
      prompt: "0.000001",
      completion: "0.000004",
      input_cache_read: "0.0000005",
      input_cache_write: "0.000001",
    });
  });

  it("keeps the pre-rename cache keys readable", async () => {
    const models = await buildModelsList(["llm"]);
    const { pricing } = models.find((m) => m.id.includes("glm-5.3"));
    expect(pricing.cache_read).toBe(pricing.input_cache_read);
    expect(pricing.cache_write).toBe(pricing.input_cache_write);
  });

  it("reads a missing rate as 0 instead of dropping the key", async () => {
    db.getPricingForModel.mockResolvedValueOnce({ input: 2, output: 8 });
    const models = await buildModelsList(["llm"]);
    const { pricing } = models.find((m) => m.id.includes("glm-5.3"));
    expect(pricing).toEqual({
      prompt: "0.000002",
      completion: "0.000008",
      input_cache_read: "0",
      input_cache_write: "0",
      cache_read: "0",
      cache_write: "0",
    });
  });
});
