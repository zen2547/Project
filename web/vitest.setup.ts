import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => cleanup());

// `server-only` throws when imported outside a React Server environment; tests run server modules directly.
vi.mock("server-only", () => ({}));
