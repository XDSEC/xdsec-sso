import { ExternalLink, Smartphone, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

interface TotpGuideDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * 身份验证器（TOTP）科普、下载渠道与三步绑定指引弹窗：
 * 通过 Portal 挂载至 body，规避 StagePanel 的 transform/filter 包含块限制，同时适配日夜双主题。
 */
export function TotpGuideDialog({ open, onClose }: TotpGuideDialogProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/45 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="anim-fade-up relative z-10 flex max-h-[86dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-[14px] border border-hair bg-paper text-ink shadow-2xl"
      >
        {/* 顶栏标题 */}
        <div className="flex items-center justify-between gap-4 border-b border-hair px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Smartphone
              size={18}
              strokeWidth={1.75}
              className="shrink-0 text-petrol"
              aria-hidden="true"
            />
            <h2
              id={titleId}
              className="font-serif text-[21px] font-light tracking-[0.04em] text-ink sm:text-[23px]"
            >
              身份验证器使用指南
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="关闭身份验证器使用指南"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-surface hover:text-ink focus-visible:text-petrol focus-visible:outline-none"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        {/* 滚动正文 */}
        <div className="space-y-5 overflow-y-auto px-5 py-5 text-[14px] leading-6 text-ink-2 sm:px-6">
          {/* 1. 概念解释 */}
          <section className="space-y-2.5">
            <h3 className="text-[14.5px] font-medium text-ink">
              1. 什么是身份验证器？
            </h3>
            <p>
              身份验证器（TOTP）是一种两步验证安全工具。绑定后，它会在您的设备上
              <strong className="font-medium text-ink">
                每 30 秒离线自动刷新一组 6 位动态数字
              </strong>
              （无需联网或接收短信），防止密码泄露后账号被他人盗用。
            </p>
            <div className="rounded-[10px] border border-petrol/25 bg-petrol/7 px-3.5 py-2.5 text-[13px] leading-5 text-ink">
              注意：请勿使用微信、支付宝或普通浏览器直接扫码（会提示无法识别{" "}
              <code className="font-mono text-[12.5px]">otpauth://</code>{" "}
              链接），请先打开下方任一验证器应用再扫码。
            </div>
          </section>

          {/* 2. 下载与选择推荐 */}
          <section className="space-y-2.5">
            <h3 className="text-[14.5px] font-medium text-ink">
              2. 如何下载？（任选其一即可）
            </h3>
            <div className="space-y-3 rounded-[11px] border border-hair bg-surface p-3.5 text-[13.5px] leading-5.5">
              <div>
                <div className="font-medium text-ink">
                  iPhone / iPad / Mac 用户
                </div>
                <p className="mt-0.5 text-ink-2">
                  iOS 18 / macOS 15 及以上可直接打开系统自带的
                  <strong className="font-medium text-ink">「密码」</strong>
                  应用添加验证码，无需额外下载；也可在 App Store 搜索{" "}
                  <span className="font-en text-ink">
                    Microsoft Authenticator
                  </span>{" "}
                  或 <span className="font-en text-ink">2FAS Auth</span>。
                </p>
              </div>

              <div className="border-t border-hair pt-2.5">
                <div className="font-medium text-ink">
                  Android 手机用户（无需 Google 服务）
                </div>
                <p className="mt-0.5 text-ink-2">
                  可在手机自带应用商店搜索{" "}
                  <span className="font-en text-ink">
                    Microsoft Authenticator
                  </span>
                  ，或前往官网直接下载开源免费的{" "}
                  <a
                    href="https://ente.io/auth/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-en text-petrol hover:underline"
                  >
                    Ente Auth
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>{" "}
                  、{" "}
                  <a
                    href="https://2fas.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-en text-petrol hover:underline"
                  >
                    2FAS Auth
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                  （均提供官方 APK 安装包）。
                </p>
              </div>

              <div className="border-t border-hair pt-2.5">
                <div className="font-medium text-ink">密码管理器用户</div>
                <p className="mt-0.5 text-ink-2">
                  <span className="font-en text-ink">Bitwarden</span>、
                  <span className="font-en text-ink">1Password</span>、
                  <span className="font-en text-ink">KeePassXC</span>{" "}
                  等工具同样支持录入动态验证码密钥（更推荐使用手机独立验证器以实现双设备隔离）。
                </p>
              </div>
            </div>
          </section>

          {/* 3. 三步使用教程 */}
          <section className="space-y-2.5">
            <h3 className="text-[14.5px] font-medium text-ink">
              3. 怎么绑定与使用？
            </h3>
            <ol className="space-y-2 text-[13.5px] leading-5.5">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface font-en text-[12px] font-medium text-ink ring-1 ring-hair-strong">
                  1
                </span>
                <span>
                  <strong className="font-medium text-ink">添加账号：</strong>
                  打开验证器应用，点击「+」选择
                  <strong className="font-medium text-ink">扫描二维码</strong>
                  ；若您正在手机上打开本页面不便扫码，请点击页面上的
                  <strong className="font-medium text-ink">「复制密钥」</strong>
                  ，在验证器中选择「手动输入设置密钥」粘贴。
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface font-en text-[12px] font-medium text-ink ring-1 ring-hair-strong">
                  2
                </span>
                <span>
                  <strong className="font-medium text-ink">查看验证码：</strong>
                  添加成功后，应用内会出现{" "}
                  <span className="font-en">XDSEC</span> 条目并显示一组 6
                  位数字（旁边的圆环代表 30 秒有效倒计时）。
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface font-en text-[12px] font-medium text-ink ring-1 ring-hair-strong">
                  3
                </span>
                <span>
                  <strong className="font-medium text-ink">填入校验：</strong>
                  趁当前 6 位数字尚未刷新（若剩余不足 5
                  秒建议等下一组），回到本页下方依次输入该 6
                  位数字即可自动完成绑定。
                </span>
              </li>
            </ol>
          </section>
        </div>

        {/* 底栏确认按钮 */}
        <div className="flex justify-end border-t border-hair bg-surface/60 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[10px] bg-ink px-5 py-2 text-[14px] font-medium text-paper transition-colors hover:bg-[var(--btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol"
          >
            我知道了，去扫码绑定
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
