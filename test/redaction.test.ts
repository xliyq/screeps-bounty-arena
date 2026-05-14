import { describe, expect, it } from "vitest";
import { sanitizeUrlForDisplay, buildRedactions, redact } from "../scripts/redaction.mjs";

describe("redaction helper", () => {
  describe("sanitizeUrlForDisplay", () => {
    it("strips username and password from URL", () => {
      const url = "http://user:pass@localhost:21025/path";
      const result = sanitizeUrlForDisplay(url);
      expect(result).toBe("http://localhost:21025/path");
      expect(result).not.toContain("user");
      expect(result).not.toContain("pass");
    });

    it("returns URL without userinfo when none present", () => {
      const result = sanitizeUrlForDisplay("http://localhost:21025");
      expect(result).toBe("http://localhost:21025");
    });

    it("handles invalid URLs gracefully", () => {
      const result = sanitizeUrlForDisplay("not-a-url");
      expect(result).toBe("invalid URL");
    });

    it("strips percent-encoded userinfo", () => {
      const url = "http://user%40domain:p%40ss@localhost:21025";
      const result = sanitizeUrlForDisplay(url);
      expect(result).toBe("http://localhost:21025");
    });

    it("removes trailing slash", () => {
      const result = sanitizeUrlForDisplay("http://localhost:21025/");
      expect(result).toBe("http://localhost:21025");
    });
  });

  describe("buildRedactions", () => {
    it("collects SCREEPS_TOKEN", () => {
      const env = { SCREEPS_TOKEN: "secret-token" };
      const result = buildRedactions(env);
      expect(result).toContain("secret-token");
    });

    it("collects URL username and password", () => {
      const env = { SCREEPS_SERVER_URL: "http://myuser:mypass@localhost:21025" };
      const result = buildRedactions(env);
      expect(result).toContain("myuser");
      expect(result).toContain("mypass");
    });

    it("collects both token and URL credentials", () => {
      const env = {
        SCREEPS_TOKEN: "my-token",
        SCREEPS_SERVER_URL: "http://user:pass@localhost:21025",
      };
      const result = buildRedactions(env);
      expect(result).toContain("my-token");
      expect(result).toContain("user");
      expect(result).toContain("pass");
    });

    it("deduplicates values", () => {
      const env = {
        SCREEPS_TOKEN: "secret",
        SCREEPS_SERVER_URL: "http://secret:secret@localhost:21025",
      };
      const result = buildRedactions(env);
      // "secret" should appear only once
      expect(result.filter((v) => v === "secret").length).toBe(1);
    });

    it("handles empty env gracefully", () => {
      const result = buildRedactions({});
      expect(result).toEqual([]);
    });

    it("handles percent-encoded credentials", () => {
      const env = { SCREEPS_SERVER_URL: "http://u%40ser:p%40ss@localhost:21025" };
      const result = buildRedactions(env);
      expect(result).toContain("u%40ser");
      expect(result).toContain("p%40ss");
      expect(result).toContain("u@ser");
      expect(result).toContain("p@ss");
    });
  });

  describe("redact", () => {
    it("replaces known secrets with [redacted]", () => {
      const text = "Connecting to http://user:pass@localhost with token secret-token";
      const redactions = ["user", "pass", "secret-token"];
      const result = redact(text, redactions);
      expect(result).toBe("Connecting to http://[redacted]:[redacted]@localhost with token [redacted]");
    });

    it("handles empty redactions", () => {
      const result = redact("no secrets here", []);
      expect(result).toBe("no secrets here");
    });

    it("handles empty input", () => {
      const result = redact("", ["secret"]);
      expect(result).toBe("");
    });

    it("handles non-string input", () => {
      const result = redact(undefined as unknown as string, ["secret"]);
      expect(result).toBe("");
    });
  });
});
