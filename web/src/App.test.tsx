import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes, createAppQueryClient } from "./App";

function renderAtRoute(initialEntry: string) {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes queryClient={queryClient} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("App routing & zero-fetch mail token security guards", () => {
  it("redirects root / and unknown routes to /login", async () => {
    renderAtRoute("/");

    expect(
      await screen.findByRole("heading", { name: "登录 XDSEC SSO" }),
    ).toBeInTheDocument();
  });

  it("does not consume mail token on mount when opening /activate", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderAtRoute("/activate?token=act_demo_token");

    expect(
      await screen.findByRole("heading", { name: "激活 XDSEC 账号" }),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("does not consume reset token on mount when opening /reset-password", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderAtRoute("/reset-password?token=rst_demo_token");

    expect(
      await screen.findByRole("heading", { name: "重置密码" }),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
