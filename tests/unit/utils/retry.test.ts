import { describe, expect, it, vi } from "vitest";
import { retryWithBackoff } from "@/lib/utils/retry";

describe("retryWithBackoff", () => {
  it("resolves immediately when operation succeeds on first attempt", async () => {
    const fn = vi.fn().mockResolvedValue("success");
    const result = await retryWithBackoff(fn, { maxRetries: 3, initialDelayMs: 10 });

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1);
  });

  it("retries recursively on failure until operation succeeds", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("Fail 1"))
      .mockRejectedValueOnce(new Error("Fail 2"))
      .mockResolvedValue("recovered");

    const result = await retryWithBackoff(fn, {
      maxRetries: 3,
      initialDelayMs: 10,
      jitter: false,
    });

    expect(result).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(fn).toHaveBeenNthCalledWith(1, 1);
    expect(fn).toHaveBeenNthCalledWith(2, 2);
    expect(fn).toHaveBeenNthCalledWith(3, 3);
  });

  it("throws last error when maxRetries is exceeded", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("Persistent failure"));

    await expect(
      retryWithBackoff(fn, { maxRetries: 3, initialDelayMs: 10, jitter: false }),
    ).rejects.toThrow("Persistent failure");

    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("stops retrying early when shouldRetry returns false", async () => {
    const fatalError = new Error("Fatal unrecoverable error");
    const fn = vi.fn().mockRejectedValue(fatalError);

    await expect(
      retryWithBackoff(fn, {
        maxRetries: 5,
        initialDelayMs: 10,
        shouldRetry: () => false,
      }),
    ).rejects.toThrow("Fatal unrecoverable error");

    expect(fn).toHaveBeenCalledTimes(1);
  });
});
