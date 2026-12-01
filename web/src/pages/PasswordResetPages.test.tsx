import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { AppRoutes, createAppQueryClient } from "@/App";

function renderAt(initialEntry: string) {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes queryClient={queryClient} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ForgotPasswordPage & ResetPasswordPage", () => {
  it("accepts password reset request with neutral non-enumerating feedback", async () => {
    const user = userEvent.setup();
    renderAt("/forgot-password");

    expect(
      await screen.findByRole("heading", { name: "找回密码" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("绑定邮箱"), "xiaoming@xdsec.org");
    await user.click(screen.getByRole("button", { name: "发送验证邮件" }));

    expect(
      await screen.findByRole("heading", { name: "邮件请求已受理" }),
    ).toBeInTheDocument();
  });

  it("shows invalid link notice when /reset-password lacks token", async () => {
    renderAt("/reset-password");

    expect(
      await screen.findByRole("heading", { name: "重置链接无效" }),
    ).toBeInTheDocument();
  });

  it("completes password reset upon explicit form submission", async () => {
    const user = userEvent.setup();
    renderAt("/reset-password?token=rst_demo_token");

    expect(
      await screen.findByRole("heading", { name: "重置密码" }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("新密码（至少 8 位）"),
      "ResetPass123!",
    );
    await user.type(screen.getByLabelText("确认新密码"), "ResetPass123!");
    await user.click(screen.getByRole("button", { name: "确认重置密码" }));

    expect(
      await screen.findByRole("heading", { name: "密码已更新" }),
    ).toBeInTheDocument();
  });
});
