import { Sparkles } from "lucide-react";
import { useState } from "react";
import type { User } from "@/api/types";

export interface LoginDevPresetsProps {
  onFillCredentials: (identifier: string, password: string) => void;
  onSelectReturnTo: (returnTo: string) => void;
  onPreviewDone: (user: User, defaultReturnTo: string) => void;
  onNavigatePath: (path: string) => void;
}

const PREVIEW_ADMIN_USER: User = {
  id: "preview",
  username: "admin",
  nickname: "系统管理员",
  email: "admin@xdsec.org",
  emailVerified: true,
  avatarUrl: null,
  status: "active",
  role: "admin",
  mfaMethods: ["totp"],
};

/**
 * 仅在本地 MSW 演示环境按需懒加载的交互预设浮层，避免 mock 账号凭据混入正式页面源码
 */
export default function LoginDevPresets({
  onFillCredentials,
  onSelectReturnTo,
  onPreviewDone,
  onNavigatePath,
}: LoginDevPresetsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-[14px] text-mute transition-colors hover:text-ink"
      >
        <Sparkles size={14} />
        <span>演示预设</span>
      </button>

      {open ? (
        <div className="anim-fade-up absolute bottom-9 left-0 z-30 w-[310px] rounded-[12px] border border-hair bg-surface p-4 text-[14px] text-ink shadow-lg">
          <div className="mb-3 flex items-center justify-between border-b border-hair pb-2.5">
            <span className="font-medium text-ink">交互演示预设</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer text-mute hover:text-ink"
            >
              关闭
            </button>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                onFillCredentials("admin", "Admin123456!");
                setOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              填入管理员（动态码 123456 / 恢复码 recov-00001）
            </button>
            <button
              type="button"
              onClick={() => {
                onFillCredentials("xiaoming", "Member123456!");
                setOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              填入无验证器老成员
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectReturnTo(
                  "/authorize?client_id=flarum&response_type=code",
                );
                setOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              模拟回跳：XDSEC 社区论坛
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectReturnTo("/api/v1/legacy/weekly/callback?next=%2F");
                setOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              模拟回跳：XDSEC 周报系统
            </button>
            <button
              type="button"
              onClick={() => {
                onPreviewDone(
                  PREVIEW_ADMIN_USER,
                  "/authorize?client_id=flarum&response_type=code",
                );
                setOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-pine/50 bg-pine/8 px-3 py-2 text-left text-pine transition-colors hover:border-pine"
            >
              常驻预览：对勾与重定向动效
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigatePath("/activate?token=act_demo_token");
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              切换流程：新成员账号激活页
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigatePath("/reset-password?token=rst_demo_token");
              }}
              className="cursor-pointer rounded-lg border border-hair/80 px-3 py-2 text-left transition-colors hover:border-petrol hover:text-petrol"
            >
              切换流程：密码重置落地页
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
