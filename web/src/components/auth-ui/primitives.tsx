import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { BrandMark } from "@/components/BrandMark";
import { DelineateThemeFab } from "@/features/theme/ThemeContext";
import { cn } from "@/lib/utils";

/**
 * 独立认证页骨架（登录 / 激活 / 找回密码 / 重置密码）：
 * 左上角信安协会徽章 + XDSEC 统一登录系统，右下角 Delineate 蜡笔日月切换。
 */
export function AuthShell({
  children,
  topRight,
  footerSlot,
  maxWidthClass = "max-w-[380px]",
}: {
  children: ReactNode;
  topRight?: ReactNode;
  footerSlot?: ReactNode;
  maxWidthClass?: string;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col justify-between bg-paper px-6 py-6 text-ink selection:bg-petrol/20 sm:px-10 sm:py-8">
      <header className="flex h-9 items-center justify-between gap-4">
        <BrandMark to="/login" />
        {topRight ? (
          <div className="flex items-center gap-4">{topRight}</div>
        ) : null}
      </header>

      <main className="my-auto flex w-full flex-col items-center justify-center pt-4 pb-[14vh]">
        <div
          className={cn(
            "grid w-full grid-cols-1 grid-rows-1 items-center",
            maxWidthClass,
          )}
        >
          {children}
        </div>
      </main>

      {footerSlot ? (
        <footer className="flex h-9 flex-wrap items-center gap-4 pr-14 text-[14px] text-mute">
          {footerSlot}
        </footer>
      ) : (
        <div className="h-9" aria-hidden="true" />
      )}

      <DelineateThemeFab />
    </div>
  );
}

const STAGE_EXIT_MS = 600;
const SUBPANEL_EXIT_MS = 400;

/**
 * 管理面板进出场与 DOM 卸载的通用状态钩子：
 * - 未激活且不在离场过渡中的面板不挂载到 DOM，彻底杜绝密码管理器（如 Bitwarden）扫描残留隐藏 input 并错位渲染浮层；
 * - 切入激活态时先以 data-active="false" 挂载首帧，再经双帧 rAF 切为 "true"，完整保留逐字浮现与位移过渡；
 * - 切入离场态时立即将面板内聚焦控件失焦，待 CSS 离场动画播放完毕后再静默卸载子树。
 */
function useAnimatedPresence(
  active: boolean,
  offsetX: number,
  defaultOffset: number,
  exitDurationMs: number,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [prevActive, setPrevActive] = useState(active);
  const [exiting, setExiting] = useState(false);
  const [visualActive, setVisualActive] = useState(active);
  const [cachedOffset, setCachedOffset] = useState(
    offsetX !== 0 ? offsetX : defaultOffset,
  );

  if (!active && offsetX !== 0 && offsetX !== cachedOffset) {
    setCachedOffset(offsetX);
  }

  if (active !== prevActive) {
    setPrevActive(active);
    if (active) {
      setExiting(false);
      setVisualActive(false);
    } else {
      if (offsetX !== 0) {
        setCachedOffset(offsetX);
      }
      setExiting(true);
      setVisualActive(false);
    }
  }

  useEffect(() => {
    if (!active) return;
    if (visualActive) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setVisualActive(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [active, visualActive]);

  useEffect(() => {
    if (active || !exiting) return;
    const activeEl = document.activeElement;
    if (
      activeEl instanceof HTMLElement &&
      containerRef.current?.contains(activeEl)
    ) {
      activeEl.blur();
    }
    const timer = window.setTimeout(() => {
      setExiting(false);
    }, exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [active, exiting, exitDurationMs]);

  const shouldRender = active || exiting;
  const effectiveOffset = active ? cachedOffset : offsetX;

  return { containerRef, shouldRender, visualActive, effectiveOffset };
}

/**
 * 共享网格单元的多步切换面板
 */
export function StagePanel({
  active,
  offsetX,
  children,
  className,
}: {
  active: boolean;
  offsetX: number;
  children: ReactNode;
  className?: string;
}) {
  const { containerRef, shouldRender, visualActive, effectiveOffset } =
    useAnimatedPresence(active, offsetX, 28, STAGE_EXIT_MS);

  if (!shouldRender) {
    return null;
  }

  const style = {
    "--stage-offset": `${effectiveOffset}px`,
  } as CSSProperties;

  return (
    <div
      ref={containerRef}
      data-active={visualActive ? "true" : "false"}
      aria-hidden={!active || undefined}
      inert={!active || undefined}
      style={style}
      className={cn("stage-panel col-start-1 row-start-1 w-full", className)}
    >
      {children}
    </div>
  );
}

/**
 * 两步验证内部子面板（动态口令 / 恢复码切换）：离场动画结束后同样卸载隐藏表单控件
 */
export function MfaSubpanel({
  active,
  offsetX,
  children,
  className,
}: {
  active: boolean;
  offsetX: number;
  children: ReactNode;
  className?: string;
}) {
  const { containerRef, shouldRender, visualActive, effectiveOffset } =
    useAnimatedPresence(active, offsetX, 14, SUBPANEL_EXIT_MS);

  if (!shouldRender) {
    return null;
  }

  const style = {
    "--subpanel-offset": `${effectiveOffset}px`,
  } as CSSProperties;

  return (
    <div
      ref={containerRef}
      data-active={visualActive ? "true" : "false"}
      aria-hidden={!active || undefined}
      inert={!active || undefined}
      style={style}
      className={cn("mfa-subpanel", className)}
    >
      {children}
    </div>
  );
}

/**
 * 逐字模糊浮现的思源宋体细体主标题
 */
export function SerifHeading({
  children,
  ariaLabel,
  immediate = false,
  className,
}: {
  children: string;
  ariaLabel?: string;
  immediate?: boolean;
  className?: string;
}) {
  return (
    <h1
      aria-label={ariaLabel ?? children}
      className={cn(
        "font-serif text-[42px] font-light leading-[1.16] tracking-[0.05em] text-ink sm:text-[46px]",
        immediate && "glyph-immediate",
        className,
      )}
    >
      <span aria-hidden="true">
        {Array.from(children).map((glyph, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 静态标题字形序列按字符下标编排错峰延迟
            key={index}
            style={{ "--glyph-i": index } as CSSProperties}
            className="stage-glyph"
          >
            {glyph === " " ? "\u00A0" : glyph}
          </span>
        ))}
      </span>
    </h1>
  );
}

/**
 * 自左向右舒展的 1px 细分割线
 */
export function HairlineRule({
  immediate = false,
  className,
}: {
  immediate?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "stage-rule h-px w-full bg-hair",
        immediate && "rule-immediate",
        className,
      )}
    />
  );
}

/**
 * 面板内部按序错峰上浮的内容块
 */
export function StageItem({
  index = 0,
  children,
  className,
}: {
  index?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      style={{ "--item-i": index } as CSSProperties}
      className={cn("stage-item", className)}
    >
      {children}
    </div>
  );
}

export type UnderlineFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> & {
  label: string;
  hint?: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
  shake?: number;
  revealable?: boolean;
  itemIndex?: number;
};

/**
 * 圆角框输入框（保留 UnderlineField 导出名以兼容全站引用）：
 * 顶部清晰标签 + 10px 圆角框 + 聚焦环绕扩张光晕与顶缘掠光动效。
 */
export const UnderlineField = forwardRef<HTMLInputElement, UnderlineFieldProps>(
  function UnderlineField(
    {
      label,
      hint,
      value,
      onValueChange,
      error,
      shake = 0,
      revealable = false,
      itemIndex = 0,
      type = "text",
      id,
      className,
      onFocus,
      onBlur,
      ...rest
    },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [focused, setFocused] = useState(false);
    const [revealed, setRevealed] = useState(false);
    const boxRef = useRef<HTMLDivElement>(null);
    const prevShakeRef = useRef(shake);

    useEffect(() => {
      if (shake <= prevShakeRef.current) {
        prevShakeRef.current = shake;
        return;
      }
      prevShakeRef.current = shake;
      const element = boxRef.current;
      if (!element || typeof element.animate !== "function") return;
      element.animate(
        [
          { transform: "translateX(0px)" },
          { transform: "translateX(-7px)" },
          { transform: "translateX(6px)" },
          { transform: "translateX(-4px)" },
          { transform: "translateX(3px)" },
          { transform: "translateX(0px)" },
        ],
        { duration: 480, easing: "ease-out" },
      );
    }, [shake]);

    const hasError = Boolean(error);
    const hasValue = value.length > 0;

    const labelTone = hasError
      ? "text-brick"
      : focused
        ? "translate-x-0.5 text-petrol"
        : "text-ink-2";

    return (
      <div
        style={{ "--item-i": itemIndex } as CSSProperties}
        className="stage-item"
      >
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <label
            htmlFor={inputId}
            className={cn(
              "block text-[14.5px] font-medium leading-5 transition-[color,translate] duration-300 ease-out-soft",
              labelTone,
            )}
          >
            {label}
          </label>
          {hint ? (
            <span className="text-[14px] leading-5 text-mute">{hint}</span>
          ) : null}
        </div>

        <div
          ref={boxRef}
          data-focused={focused ? "true" : "false"}
          data-filled={hasValue ? "true" : "false"}
          data-error={hasError ? "true" : "false"}
          className="field-shell"
        >
          <span aria-hidden="true" className="field-focus-ring" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[9px]"
          >
            <span className="field-sheen" />
          </span>

          <input
            {...rest}
            ref={ref}
            id={inputId}
            type={revealable && revealed ? "text" : type}
            value={value}
            aria-invalid={hasError || undefined}
            onChange={(event) => onValueChange(event.target.value)}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            className={cn(
              "relative z-10 h-full min-w-0 flex-1 rounded-[10px] bg-transparent px-3.5 text-[16px] leading-none text-ink caret-petrol outline-none placeholder:text-mute/70",
              revealable && "pr-1",
              className,
            )}
          />

          {revealable && (
            <button
              type="button"
              aria-label={revealed ? "隐藏密码" : "显示密码"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setRevealed((prev) => !prev)}
              className="relative z-10 mr-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors duration-200 hover:bg-surface hover:text-ink focus-visible:text-petrol focus-visible:outline-none"
            >
              <EyeIcon open={revealed} />
            </button>
          )}
        </div>

        <div className="relative mt-1.5 min-h-5">
          {error ? (
            <p
              role="alert"
              className="anim-fade-up text-[14px] leading-5 text-brick"
            >
              {error}
            </p>
          ) : null}
        </div>
      </div>
    );
  },
);

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 12C4.5 8.2 7.9 6 12 6s7.5 2.2 9.5 6c-2 3.8-5.4 6-9.5 6s-7.5-2.2-9.5-6Z" />
      <circle cx="12" cy="12" r="2.6" />
      <path
        d="M4 4l16 16"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={open ? 0 : 1}
        className="transition-[stroke-dashoffset,opacity] duration-400 ease-out-soft"
        style={{ opacity: open ? 1 : 0 }}
      />
    </svg>
  );
}

/**
 * 为按钮加载收缩动效预留完整视觉节拍（900ms：700ms 缩圆 + 200ms 旋转留白；单测环境零延迟直接放行）
 */
export async function withMinMotionBeat<T>(
  promise: Promise<T>,
  minMs = 900,
): Promise<T> {
  if (import.meta.env.MODE === "test") {
    return promise;
  }
  const [result] = await Promise.all([
    promise,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, minMs);
    }),
  ]);
  return result;
}

/**
 * 主登录按钮（.btn-key）：
 * 点击提交时由全宽圆角矩形平滑收缩为 48px 圆形并浮现细旋转弧线，同时支持 429 Retry-After 倒计时禁用。
 */
export function PrimaryInkButton({
  children,
  loading = false,
  retryAfter = 0,
  disabled,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  retryAfter?: number;
}) {
  const isRateLimited = retryAfter > 0;
  const isDisabled = Boolean(disabled || loading || isRateLimited);

  return (
    <button
      {...props}
      data-loading={loading ? "true" : "false"}
      disabled={isDisabled}
      className={cn("btn-key", isRateLimited && "tracking-[0.05em]", className)}
    >
      <span
        className={cn(
          "btn-key-label",
          isRateLimited && "mr-0 font-en text-[14.5px]",
        )}
      >
        {isRateLimited ? `请求过于频繁，请等待 ${retryAfter}s` : children}
      </span>
      <span className="btn-key-spinner" aria-hidden="true" />
    </button>
  );
}

/**
 * 静谧文字操作按钮/链接
 */
export function TextAction({
  to,
  tone = "ink",
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  to?: string;
  tone?: "ink" | "petrol" | "pine";
}) {
  const toneClass =
    tone === "petrol"
      ? "text-petrol/90 hover:text-petrol focus-visible:text-petrol"
      : tone === "pine"
        ? "text-pine hover:text-pine focus-visible:text-pine"
        : "text-ink-2 hover:text-ink focus-visible:text-ink";

  const underlineToneClass =
    tone === "petrol" ? "bg-petrol" : tone === "pine" ? "bg-pine" : "bg-ink";

  const sharedClass = cn(
    "group relative inline-flex cursor-pointer items-center gap-1.5 py-1 text-[14.5px] leading-6 no-underline transition-colors duration-300 focus-visible:outline-none",
    toneClass,
    className,
  );

  const underline = (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 -bottom-0.5 h-px origin-right scale-x-0 transition-[scale,background-color] duration-500 ease-out-soft group-hover:origin-left group-hover:scale-x-100 group-focus-visible:origin-left group-focus-visible:scale-x-100",
        underlineToneClass,
      )}
    />
  );

  if (to) {
    return (
      <Link to={to} className={sharedClass}>
        {children}
        {underline}
      </Link>
    );
  }

  return (
    <button type="button" {...props} className={sharedClass}>
      {children}
      {underline}
    </button>
  );
}

const TOTP_LENGTH = 6;

/** TOTP 输错后抖动（560ms）结束并自动清空恢复正常态的时长 */
export const TOTP_ERROR_RESET_MS = 620;

/**
 * 6 位动态验证码槽：单一隐形 input 托管粘贴与系统自动填充，6 枚衬线数字独立模糊浮现，无倒计时压迫感
 */
export function TotpSlotsInput({
  value,
  onChange,
  onComplete,
  status = "idle",
  error,
  shake = 0,
  autoFocusWhen = false,
  onEscape,
  ariaLabel = "6 位动态验证码",
}: {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  status?: "idle" | "verifying" | "success" | "error";
  error?: string;
  shake?: number;
  autoFocusWhen?: boolean;
  onEscape?: () => void;
  ariaLabel?: string;
}) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const prevShakeRef = useRef(shake);

  useEffect(() => {
    if (!autoFocusWhen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [autoFocusWhen]);

  useEffect(() => {
    if (shake <= prevShakeRef.current) {
      prevShakeRef.current = shake;
      return;
    }
    prevShakeRef.current = shake;
    const element = groupRef.current;
    if (!element || typeof element.animate !== "function") return;
    element.animate(
      [
        { transform: "translateX(0px)" },
        { transform: "translateX(-10px)" },
        { transform: "translateX(9px)" },
        { transform: "translateX(-7px)" },
        { transform: "translateX(5px)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(0px)" },
      ],
      { duration: 560, easing: "ease-out" },
    );
  }, [shake]);

  const handleRawChange = (raw: string) => {
    if (status === "verifying" || status === "success") return;
    const cleaned = raw.replace(/\D/g, "").slice(0, TOTP_LENGTH);
    onChange(cleaned);
    if (cleaned.length === TOTP_LENGTH) {
      onComplete?.(cleaned);
    }
  };

  const digits = Array.from({ length: TOTP_LENGTH }, (_, idx) =>
    value.charAt(idx),
  );
  // 错误抖动期间暂不叠加聚焦蓝框，待抖动结束恢复 idle 后自动点亮第 1 槽位光标
  const canFocusSlot =
    focused &&
    status !== "verifying" &&
    status !== "success" &&
    status !== "error";
  const activeSlotIndex = canFocusSlot
    ? value.length < TOTP_LENGTH
      ? value.length
      : TOTP_LENGTH - 1
    : -1;
  const caretIndex =
    canFocusSlot && value.length < TOTP_LENGTH ? value.length : -1;

  return (
    <div>
      <div ref={groupRef} className="relative">
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => handleRawChange(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && onEscape) {
              onEscape();
              return;
            }
            // 允许用户在错误抖动尚未完全结束时直接键入新验证码，立即覆盖旧错码并恢复正常态
            if (
              status === "error" &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey
            ) {
              if (/^\d$/.test(event.key)) {
                event.preventDefault();
                onChange(event.key);
                return;
              }
              if (event.key === "Backspace" || event.key === "Delete") {
                event.preventDefault();
                onChange("");
              }
            }
          }}
          onPaste={(event) => {
            if (status !== "error") return;
            const pasted = event.clipboardData?.getData("text") ?? "";
            const cleaned = pasted.replace(/\D/g, "").slice(0, TOTP_LENGTH);
            if (!cleaned) return;
            event.preventDefault();
            handleRawChange(cleaned);
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={TOTP_LENGTH}
          aria-label={ariaLabel}
          className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        />

        <div className="grid grid-cols-6 gap-2.5 sm:gap-3">
          {digits.map((digit, index) => {
            const isCaret = index === caretIndex;
            const isActive = index === activeSlotIndex;

            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: 固定 6 槽位验证码布局
                key={index}
                style={{ "--slot-i": index } as CSSProperties}
                data-active={isActive ? "true" : "false"}
                data-filled={digit ? "true" : "false"}
                data-status={status}
                className="totp-box"
              >
                {digit ? (
                  <span
                    key={digit}
                    className="totp-digit-in font-en text-[25px] font-medium tabular-nums leading-none"
                  >
                    {digit}
                  </span>
                ) : isCaret ? (
                  <span
                    aria-hidden="true"
                    className="totp-caret h-6 w-[1.5px] rounded-full bg-petrol"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-full bg-hair-strong/75 transition-opacity duration-200"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="relative mt-3 min-h-5">
        {error ? (
          <p
            role="alert"
            className="anim-fade-up text-[14px] leading-5 text-brick"
          >
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * 登录完成对勾描边完成态 + 三个跳动小点 + “正在将您重定向回 xxx”
 * 默认等待 4.8 秒，留出充裕时间展示完整对勾描边与跳动点过渡。
 */
export function FinishRedirectStep({
  active,
  title = "登录成功",
  identityLine,
  targetName,
  autoRedirectMs = 4800,
  paused = false,
  onProceed,
}: {
  active: boolean;
  title?: string;
  identityLine?: string;
  targetName: string;
  autoRedirectMs?: number;
  paused?: boolean;
  onProceed: () => void;
}) {
  const proceededRef = useRef(false);

  useEffect(() => {
    if (!active) {
      proceededRef.current = false;
      return;
    }
    if (paused) return;

    const timer = window.setTimeout(() => {
      if (!proceededRef.current) {
        proceededRef.current = true;
        onProceed();
      }
    }, autoRedirectMs);

    return () => window.clearTimeout(timer);
  }, [active, autoRedirectMs, onProceed, paused]);

  const handleManualProceed = () => {
    proceededRef.current = true;
    onProceed();
  };

  if (!active) {
    return <div className="min-h-[340px]" aria-hidden="true" />;
  }

  return (
    <div className="flex flex-col items-start py-4">
      <svg
        width="72"
        height="72"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          className="draw-circle"
          cx="32"
          cy="32"
          r="26"
          stroke="var(--pine)"
          strokeWidth="1.5"
        />
        <path
          className="draw-check"
          d="M21 33.5 L29 41 L44 25"
          stroke="var(--pine)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <h2
        className="anim-fade-up mt-11 font-serif text-[40px] font-light leading-[1.18] tracking-[0.05em] text-ink sm:text-[42px]"
        style={{ animationDelay: "0.35s" }}
      >
        {title}
      </h2>

      {identityLine ? (
        <p
          className="anim-fade-up mt-5 font-en text-[15.5px] leading-7 text-ink-2"
          style={{ animationDelay: "0.48s" }}
        >
          {identityLine}
        </p>
      ) : null}

      <div
        className="anim-fade-up mt-12 flex items-center gap-3.5 text-[15.5px] leading-7 text-ink-2"
        style={{ animationDelay: "0.62s" }}
      >
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          <span className="bouncing-dot" style={{ animationDelay: "0ms" }} />
          <span className="bouncing-dot" style={{ animationDelay: "160ms" }} />
          <span className="bouncing-dot" style={{ animationDelay: "320ms" }} />
        </span>
        <span>
          正在将您重定向回{" "}
          <span className="font-medium text-ink">{targetName}</span>
        </span>
      </div>

      <div
        className="anim-fade-up mt-8 flex items-center gap-1.5 text-[14.5px] leading-6 text-mute"
        style={{ animationDelay: "0.82s" }}
      >
        <span>跳转未生效？</span>
        <button
          type="button"
          onClick={handleManualProceed}
          className="group relative inline-flex cursor-pointer items-center pb-0.5 text-[14.5px] leading-6 text-ink-2 transition-colors duration-300 hover:text-ink focus-visible:text-petrol focus-visible:outline-none"
        >
          <span>点击立即跳转</span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-hair-strong"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-right scale-x-0 bg-ink transition-[scale] duration-500 ease-out-soft group-hover:origin-left group-hover:scale-x-100 group-focus-visible:origin-left group-focus-visible:scale-x-100"
          />
        </button>
      </div>
    </div>
  );
}
