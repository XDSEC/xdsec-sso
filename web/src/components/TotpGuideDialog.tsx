import { ArrowUpRight, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PrimaryInkButton } from "@/components/auth-ui/primitives";
import { cn } from "@/lib/utils";

interface TotpGuideDialogProps {
  open: boolean;
  onClose: () => void;
}

type GuidePlatform = "apple" | "android" | "manager";

const GUIDE_EXIT_MS = 260;

const PLATFORM_TABS: { key: GuidePlatform; label: string }[] = [
  { key: "apple", label: "iPhone / Mac" },
  { key: "android", label: "Android" },
  { key: "manager", label: "密码管理器" },
];

function detectInitialPlatform(): GuidePlatform {
  if (typeof navigator === "undefined") return "apple";
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  return "apple";
}

function ExternalSlideLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative inline-flex items-center gap-0.5 font-en text-petrol no-underline focus-visible:outline-none"
    >
      <span>{children}</span>
      <ArrowUpRight
        size={13}
        strokeWidth={1.75}
        aria-hidden="true"
        className="transition-transform duration-300 ease-out-soft group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-px h-px origin-right scale-x-0 bg-petrol transition-[scale] duration-500 ease-out-soft group-hover:origin-left group-hover:scale-x-100 group-focus-visible:origin-left group-focus-visible:scale-x-100"
      />
    </a>
  );
}

/**
 * 身份验证器（TOTP）答疑、分平台获取方式与三步绑定引导弹窗：
 * - 视觉与动效对齐整站衬线纸墨体系：双向模糊浮现/收拢、自左向右舒展细分割线、滑动蓝条平台切换与滑动细线外链；
 * - 通过 Portal 挂载至 body，规避 StagePanel 的 transform/filter 包含块限制。
 */
export function TotpGuideDialog({ open, onClose }: TotpGuideDialogProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [prevOpen, setPrevOpen] = useState(open);
  const [exiting, setExiting] = useState(false);
  const [visualOpen, setVisualOpen] = useState(false);
  const [platform, setPlatform] = useState<GuidePlatform>(
    detectInitialPlatform,
  );

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setExiting(false);
      setVisualOpen(false);
    } else {
      setExiting(true);
      setVisualOpen(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setVisualOpen(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [open]);

  useEffect(() => {
    if (open || !exiting) return;
    const timer = window.setTimeout(() => {
      setExiting(false);
    }, GUIDE_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, exiting]);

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

  const shouldRender = open || exiting;
  if (!shouldRender) {
    return null;
  }

  const activeTabIndex = PLATFORM_TABS.findIndex((tab) => tab.key === platform);

  return createPortal(
    <div
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6",
        !open && "pointer-events-none",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-active={visualOpen ? "true" : "false"}
        onClick={onClose}
        className="guide-backdrop fixed inset-0 cursor-default bg-black/42 backdrop-blur-[3px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-active={visualOpen ? "true" : "false"}
        className="guide-card relative z-10 flex max-h-[88dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-[14px] border border-hair bg-paper px-6 pt-6 pb-6 text-ink shadow-2xl sm:px-7 sm:pt-7 sm:pb-6"
      >
        {/* 衬线主标题 + 关闭按钮 + 舒展细分割线 */}
        <div className="flex items-start justify-between gap-4">
          <h2
            id={titleId}
            className="font-serif text-[26px] font-light leading-tight tracking-[0.04em] text-ink sm:text-[28px]"
          >
            身份验证器使用指南
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="关闭身份验证器使用指南"
            className="-mt-0.5 -mr-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors duration-200 hover:bg-surface hover:text-ink focus-visible:text-petrol focus-visible:outline-none"
          >
            <X size={18} strokeWidth={1.6} />
          </button>
        </div>

        <div
          aria-hidden="true"
          className="guide-rule mt-4 mb-5 h-px w-full shrink-0 bg-hair"
        />

        {/* 可滚动主体（常规桌面与手机屏幕下无需出现滚动条即可一屏尽览） */}
        <div className="space-y-5 overflow-y-auto pr-0.5 text-[14px] leading-6 text-ink-2">
          {/* 1. 一句话原理 + 防微信误扫边线注记 */}
          <section className="space-y-2.5">
            <p>
              身份验证器会在您的设备上
              <span className="font-medium text-ink">
                每 30 秒离线生成一组 6 位动态码
              </span>
              （无需联网或短信），在密码之外提供第二重登录保护。
            </p>
            <p className="border-l-2 border-petrol/65 pl-3 text-[13px] leading-5 text-mute">
              微信、支付宝或系统相机无法直接识别此二维码，请先打开下方任一验证器应用。
            </p>
          </section>

          {/* 2. 分平台获取方式（同款滑动蓝条切换） */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[13.5px] font-medium tracking-[0.02em] text-ink">
                如何获取验证器
              </h3>
              <span className="text-[12.5px] text-mute">任选其一即可</span>
            </div>

            <div className="relative grid grid-cols-3 border-b border-hair text-[13.5px]">
              {PLATFORM_TABS.map((tab) => {
                const isSelected = tab.key === platform;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPlatform(tab.key)}
                    className={cn(
                      "cursor-pointer pb-2 text-center transition-colors duration-300 focus-visible:text-petrol focus-visible:outline-none",
                      isSelected
                        ? "font-medium text-ink"
                        : "text-mute hover:text-ink-2",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px left-0 h-0.5 w-1/3 bg-petrol transition-transform duration-500 ease-out-soft"
                style={{
                  transform: `translateX(${Math.max(0, activeTabIndex) * 100}%)`,
                }}
              />
            </div>

            <div className="min-h-[88px] rounded-[11px] border border-hair bg-surface px-4 py-3 text-[13.5px] leading-6 text-ink-2">
              {platform === "apple" ? (
                <p>
                  <span className="font-en text-ink">iOS 18 / macOS 15</span>{" "}
                  及以上可直接打开系统自带的
                  <span className="font-medium text-ink">「密码」</span>
                  应用扫码，无需下载；旧版系统可在{" "}
                  <span className="font-en text-ink">App Store</span> 搜索安装{" "}
                  <ExternalSlideLink href="https://www.microsoft.com/zh-cn/security/mobile-authenticator-app">
                    Microsoft Authenticator
                  </ExternalSlideLink>{" "}
                  或{" "}
                  <ExternalSlideLink href="https://2fas.com/">
                    2FAS Auth
                  </ExternalSlideLink>
                  。
                </p>
              ) : null}

              {platform === "android" ? (
                <p>
                  可在手机应用商店搜索{" "}
                  <ExternalSlideLink href="https://www.microsoft.com/zh-cn/security/mobile-authenticator-app">
                    Microsoft Authenticator
                  </ExternalSlideLink>
                  ；若手机无 <span className="font-en">Google</span>{" "}
                  服务，推荐前往官网直接下载开源免费的{" "}
                  <ExternalSlideLink href="https://ente.io/auth/">
                    Ente Auth
                  </ExternalSlideLink>{" "}
                  或{" "}
                  <ExternalSlideLink href="https://2fas.com/">
                    2FAS Auth
                  </ExternalSlideLink>{" "}
                  官方 <span className="font-en">APK</span> 安装包。
                </p>
              ) : null}

              {platform === "manager" ? (
                <p>
                  若您已在使用{" "}
                  <span className="font-en text-ink">Bitwarden</span>、
                  <span className="font-en text-ink">1Password</span> 或{" "}
                  <span className="font-en text-ink">KeePassXC</span>
                  ，可在对应账号条目中直接粘贴「手动输入密钥」生成动态码（安全上更推荐用手机独立验证器实现双端隔离）。
                </p>
              ) : null}
            </div>
          </section>

          {/* 3. 三步绑定流程（衬线等宽序号） */}
          <section className="space-y-2.5">
            <h3 className="text-[13.5px] font-medium tracking-[0.02em] text-ink">
              三步完成绑定
            </h3>
            <ol className="space-y-2 text-[13.5px] leading-5.5">
              <li className="flex items-baseline gap-3">
                <span className="font-serif text-[14px] font-medium tabular-nums text-petrol">
                  01
                </span>
                <span>
                  打开验证器点击「+」选择
                  <span className="font-medium text-ink">扫描二维码</span>
                  ；若正在手机上浏览，点击页内
                  <span className="font-medium text-ink">「复制密钥」</span>
                  后选择手动输入密钥。
                </span>
              </li>
              <li className="flex items-baseline gap-3">
                <span className="font-serif text-[14px] font-medium tabular-nums text-petrol">
                  02
                </span>
                <span>
                  添加成功后，列表中会出现{" "}
                  <span className="font-en text-ink">XDSEC</span> 条目并实时显示
                  6 位数字与 30 秒倒计时圆环。
                </span>
              </li>
              <li className="flex items-baseline gap-3">
                <span className="font-serif text-[14px] font-medium tabular-nums text-petrol">
                  03
                </span>
                <span>
                  趁当前数字未刷新（剩余不足 5
                  秒可等下一组），回到页面下方输入这 6 位数字即可自动完成校验。
                </span>
              </li>
            </ol>
          </section>
        </div>

        {/* 主行动按钮（对齐整站 .btn-key 质感） */}
        <div className="mt-6 shrink-0">
          <PrimaryInkButton
            type="button"
            onClick={onClose}
            className="h-11 text-[14.5px] tracking-[0.18em]"
          >
            我知道了，去扫码绑定
          </PrimaryInkButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
