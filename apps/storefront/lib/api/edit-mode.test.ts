import { beforeEach, describe, expect, it, vi } from "vitest";
import { EDIT_SESSION_COOKIE } from "@/lib/edit-session-cookie";

// React cache() is an RSC-only memo: identity in unit tests.
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

const cookieValue = vi.hoisted(() => ({ current: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === EDIT_SESSION_COOKIE && cookieValue.current
        ? { name, value: cookieValue.current }
        : undefined,
  }),
}));

const verifyPost = vi.hoisted(() =>
  vi.fn(
    async (
      _path: string,
      _body: unknown,
    ): Promise<{ valid: boolean; user_id: number | null }> => ({
      valid: true,
      user_id: 7,
    }),
  ),
);
vi.mock("@/lib/api/server", () => ({
  serverApiPost: (path: string, body: unknown) => verifyPost(path, body),
}));

import { resolveEditSession } from "./edit-mode";

beforeEach(() => {
  cookieValue.current = undefined;
  verifyPost.mockReset();
  verifyPost.mockResolvedValue({ valid: true, user_id: 7 });
});

describe("resolveEditSession", () => {
  it("stays out of the way without a cookie (no backend call)", async () => {
    await expect(resolveEditSession()).resolves.toBeNull();
    expect(verifyPost).not.toHaveBeenCalled();
  });

  it("accepts a verified session token", async () => {
    cookieValue.current = "a".repeat(64);
    await expect(resolveEditSession()).resolves.toEqual({ userId: 7 });
    expect(verifyPost).toHaveBeenCalledWith(
      "/builder/public/edit-mode/verify",
      { token: "a".repeat(64) },
    );
  });

  it("fails closed on an invalid session", async () => {
    cookieValue.current = "b".repeat(64);
    verifyPost.mockResolvedValue({ valid: false, user_id: null });
    await expect(resolveEditSession()).resolves.toBeNull();
  });

  it("fails closed when the backend is unreachable", async () => {
    cookieValue.current = "c".repeat(64);
    verifyPost.mockRejectedValue(new Error("down"));
    await expect(resolveEditSession()).resolves.toBeNull();
  });
});
