import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { AppRoutes, createAppQueryClient } from "@/App";

describe("ActivatePage 3-step mandatory recovery code acknowledgement", () => {
  it("recovers TOTP slots from error and requires recovery code acknowledgement before completion", async () => {
    const user = userEvent.setup();
    const queryClient = createAppQueryClient();

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/activate?token=act_demo_token"]}>
          <AppRoutes queryClient={queryClient} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "激活 XDSEC 账号" }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("设置新密码（至少 8 位）"),
      "NewPass12345!",
    );
    await user.type(screen.getByLabelText("确认新密码"), "NewPass12345!");
    await user.click(
      screen.getByRole("button", { name: "下一步：绑定验证器" }),
    );

    expect(
      await screen.findByRole("heading", { name: "绑定验证器" }),
    ).toBeInTheDocument();

    // 离场过渡结束后，上一步的隐藏密码输入框应彻底从 DOM 卸载，避免 Bitwarden 等扩展继续挂载浮层
    await waitFor(
      () => {
        expect(
          screen.queryByLabelText("设置新密码（至少 8 位）"),
        ).not.toBeInTheDocument();
        expect(screen.queryByLabelText("确认新密码")).not.toBeInTheDocument();
      },
      { timeout: 1500 },
    );

    // 可打开并切换分平台验证器指南标签页，关闭后立即退出无障碍树
    await user.click(
      screen.getByRole("button", {
        name: "不知道什么是身份验证器？查看下载与绑定指南",
      }),
    );
    expect(
      screen.getByRole("dialog", { name: "身份验证器使用指南" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Android" }));
    expect(screen.getByRole("link", { name: /Ente Auth/ })).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "我知道了，去扫码绑定" }),
    );
    expect(
      screen.queryByRole("dialog", { name: "身份验证器使用指南" }),
    ).not.toBeInTheDocument();

    // 输入错误动态码后先标红提示，抖动结束后自动清空并恢复正常态
    const totpInput = screen.getByLabelText("激活验证器 6 位动态码");
    await user.type(totpInput, "000000");
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    const boxes = Array.from(container.querySelectorAll(".totp-box"));
    for (const box of boxes) {
      expect(box).toHaveAttribute("data-status", "error");
    }

    await waitFor(
      () => {
        expect(totpInput).toHaveValue("");
        for (const box of boxes) {
          expect(box).toHaveAttribute("data-status", "idle");
        }
      },
      { timeout: 1500 },
    );

    await user.type(totpInput, "123456");

    expect(
      await screen.findByRole("heading", { name: "保存恢复码" }),
    ).toBeInTheDocument();

    const finishBtn = screen.getByRole("button", { name: "完成激活" });
    expect(finishBtn).toBeDisabled();

    const ackCheckbox = screen.getByRole("checkbox", {
      name: /我已妥善保存恢复码/,
    });
    await user.click(ackCheckbox);
    expect(finishBtn).toBeEnabled();

    await user.click(finishBtn);
    expect(
      await screen.findByRole("heading", { name: "账号已激活" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "点击立即跳转" }));
    expect(
      await screen.findByRole("heading", { name: "登录 XDSEC SSO" }),
    ).toBeInTheDocument();
  });
});
