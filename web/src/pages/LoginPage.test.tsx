import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes, createAppQueryClient } from "@/App";
import * as returnToModule from "@/lib/return-to";

function renderLogin(initialEntry: string) {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes queryClient={queryClient} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LoginPage multi-step flow, rounded MFA boxes, finish checkmark & theme toggle", () => {
  it("keeps submit button in circle loading state during transition and redirects via returnTo", async () => {
    const user = userEvent.setup();
    const redirectSpy = vi
      .spyOn(returnToModule, "redirectAfterAuth")
      .mockImplementation(() => {});

    renderLogin(
      "/login?returnTo=%2Fauthorize%3Fclient_id%3Dflarum%26response_type%3Dcode",
    );

    expect(
      await screen.findByRole("heading", { name: "登录 XDSEC SSO" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/登录成功后将重定向回/)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("用户名或邮箱"), "admin");
    await user.type(screen.getByLabelText("密码"), "Admin123456!");

    const submitBtn = screen.getByRole("button", { name: "继续" });
    await user.click(submitBtn);

    expect(
      await screen.findByRole("heading", { name: "两步验证" }),
    ).toBeInTheDocument();
    expect(submitBtn).toHaveAttribute("data-loading", "true");

    await user.type(screen.getByLabelText("两步验证动态码"), "123456");

    expect(
      await screen.findByRole("heading", { name: "登录成功" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/正在将您重定向回/)).toBeInTheDocument();
    expect(screen.getByText("XDSEC 社区论坛")).toBeInTheDocument();
    expect(screen.getByText("跳转未生效？")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "点击立即跳转" }));
    expect(redirectSpy).toHaveBeenCalledWith(
      "/authorize?client_id=flarum&response_type=code",
      expect.any(Function),
    );
    redirectSpy.mockRestore();
  });

  it("triggers fallback navigation immediately when clicking manual redirect without returnTo", async () => {
    const user = userEvent.setup();
    renderLogin("/login");

    await user.type(screen.getByLabelText("用户名或邮箱"), "admin");
    await user.type(screen.getByLabelText("密码"), "Admin123456!");
    await user.click(screen.getByRole("button", { name: "继续" }));
    await user.type(screen.getByLabelText("两步验证动态码"), "123456");

    const manualBtn = await screen.findByRole("button", {
      name: "点击立即跳转",
    });
    await user.click(manualBtn);

    expect(
      await screen.findByRole("heading", { name: "登录 XDSEC SSO" }),
    ).toBeInTheDocument();
  });

  it("recovers TOTP slots from error state back to normal idle state after shake finishes", async () => {
    const user = userEvent.setup();
    const { container } = renderLogin("/login");

    await user.type(screen.getByLabelText("用户名或邮箱"), "admin");
    await user.type(screen.getByLabelText("密码"), "Admin123456!");
    await user.click(screen.getByRole("button", { name: "继续" }));

    expect(
      await screen.findByRole("heading", { name: "两步验证" }),
    ).toBeInTheDocument();

    const totpInput = screen.getByLabelText("两步验证动态码");
    await user.type(totpInput, "000000");

    const totpAlert = await screen.findByRole("alert");
    expect(totpAlert).toHaveTextContent("动态验证码不正确");

    const boxes = Array.from(container.querySelectorAll(".totp-box"));
    expect(boxes).toHaveLength(6);
    for (const box of boxes) {
      expect(box).toHaveAttribute("data-status", "error");
    }

    // 错码抖动提示结束后应自动清空输入并恢复 idle 正常态，不再一直标红
    await waitFor(
      () => {
        expect(totpInput).toHaveValue("");
        for (const box of boxes) {
          expect(box).toHaveAttribute("data-status", "idle");
        }
      },
      { timeout: 1500 },
    );

    // 恢复正常后可立即重新输入正确动态码通过验证
    await user.type(totpInput, "123456");
    expect(
      await screen.findByRole("heading", { name: "登录成功" }),
    ).toBeInTheDocument();
  });

  it("shows MFA recommendation for legacy members without MFA and preserves returnTo on dismiss", async () => {
    const user = userEvent.setup();
    const redirectSpy = vi
      .spyOn(returnToModule, "redirectAfterAuth")
      .mockImplementation(() => {});

    renderLogin(
      "/login?returnTo=%2Fauthorize%3Fclient_id%3Dflarum%26response_type%3Dcode",
    );

    await user.type(screen.getByLabelText("用户名或邮箱"), "xiaoming");
    await user.type(screen.getByLabelText("密码"), "Member123456!");
    await user.click(screen.getByRole("button", { name: "继续" }));

    expect(
      await screen.findByRole("heading", { name: "建议开启两步验证" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "我知道了，继续前往 XDSEC 社区论坛",
      }),
    );

    expect(
      await screen.findByRole("heading", { name: "登录成功" }),
    ).toBeInTheDocument();
    expect(screen.getByText("XDSEC 社区论坛")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "点击立即跳转" }));
    expect(redirectSpy).toHaveBeenCalledWith(
      "/authorize?client_id=flarum&response_type=code",
      expect.any(Function),
    );
    redirectSpy.mockRestore();
  });

  it("toggles Delineate day/night theme state via floating crayon switch", async () => {
    const user = userEvent.setup();
    document.documentElement.dataset.theme = "day";
    document.documentElement.classList.remove("dark");

    renderLogin("/login");

    const toggleBtn = await screen.findByRole("button", {
      name: "切换至深色模式",
    });
    await user.click(toggleBtn);

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("night");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
  });

  it("shows method-specific MFA errors without '或' and verifies recovery code with synced button state", async () => {
    const user = userEvent.setup();
    renderLogin("/login");

    await user.type(screen.getByLabelText("用户名或邮箱"), "admin");
    await user.type(screen.getByLabelText("密码"), "Admin123456!");
    await user.click(screen.getByRole("button", { name: "继续" }));

    expect(
      await screen.findByRole("heading", { name: "两步验证" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("两步验证动态码"), "000000");
    const totpAlert = await screen.findByRole("alert");
    expect(totpAlert).toHaveTextContent("动态验证码不正确");
    expect(totpAlert.textContent).not.toContain("或");

    await user.click(screen.getByRole("button", { name: "一次性恢复码" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    const recoveryInput = screen.getByLabelText("一次性恢复码");
    await user.type(recoveryInput, "wrong-00000");
    const recoverySubmitBtn = screen.getByRole("button", { name: "继续" });
    await user.click(recoverySubmitBtn);

    const recoveryAlert = await screen.findByRole("alert");
    expect(recoveryAlert).toHaveTextContent("恢复码不正确");
    expect(recoveryAlert.textContent).not.toContain("或");

    await user.clear(recoveryInput);
    await user.type(recoveryInput, "recov-00001");
    await user.click(recoverySubmitBtn);

    expect(
      await screen.findByRole("heading", { name: "登录成功" }),
    ).toBeInTheDocument();
    expect(recoverySubmitBtn).toHaveAttribute("data-loading", "true");
  });
});
