import { ArrowLeft } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ApiClientError } from "@/api/client";
import { passwordResetApi } from "@/api/endpoints";
import {
  AuthShell,
  HairlineRule,
  PrimaryInkButton,
  SerifHeading,
  StageItem,
  StagePanel,
  TextAction,
  UnderlineField,
  withMinMotionBeat,
} from "@/components/auth-ui/primitives";
import { useRateLimitCountdown } from "@/lib/use-rate-limit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [stage, setStage] = useState<"request" | "accepted">("request");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [shake, setShake] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const rateLimit = useRateLimitCountdown();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || rateLimit.isRateLimited) return;

    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("请输入格式正确的邮箱地址");
      setShake((prev) => prev + 1);
      return;
    }

    setSubmitting(true);
    setError(undefined);
    try {
      await withMinMotionBeat(
        passwordResetApi.requestReset({ email: trimmed }),
      );
      setStage("accepted");
    } catch (err) {
      setSubmitting(false);
      setShake((prev) => prev + 1);
      if (rateLimit.captureRateLimit(err)) {
        setError("请求过于频繁，请等待倒计时结束后再试");
      } else if (err instanceof ApiClientError) {
        setError(err.detail || "请求提交失败，请稍后重试");
      } else {
        setError("网络请求异常，请稍后重试");
      }
    }
  };

  return (
    <AuthShell>
      <StagePanel
        active={stage === "request"}
        offsetX={stage === "request" ? 0 : -28}
      >
        <form onSubmit={handleSubmit} noValidate>
          <SerifHeading>找回密码</SerifHeading>
          <HairlineRule className="mt-7 mb-7" />

          <StageItem
            index={0}
            className="mb-6 text-[14.5px] leading-6 text-ink-2"
          >
            输入您注册时绑定的协会邮箱。若账号已激活将发送密码重置链接；若账号处于待激活状态，将为您重新发送激活邮件。
          </StageItem>

          <UnderlineField
            itemIndex={1}
            label="绑定邮箱"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onValueChange={(val) => {
              setEmail(val);
              if (error) setError(undefined);
            }}
            error={error}
            shake={shake}
          />

          <StageItem index={2} className="mt-7">
            <PrimaryInkButton
              type="submit"
              loading={submitting}
              retryAfter={rateLimit.retryAfter}
            >
              发送验证邮件
            </PrimaryInkButton>
          </StageItem>

          <StageItem index={3} className="mt-8">
            <TextAction to="/login">
              <ArrowLeft size={14} strokeWidth={1.6} />
              <span>返回登录</span>
            </TextAction>
          </StageItem>
        </form>
      </StagePanel>

      <StagePanel
        active={stage === "accepted"}
        offsetX={stage === "accepted" ? 0 : 28}
      >
        <div className="py-4">
          {stage === "accepted" ? (
            <svg
              width="72"
              height="72"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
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
          ) : null}

          <h2 className="mt-10 font-serif text-[38px] font-light tracking-[0.05em] text-ink">
            邮件请求已受理
          </h2>

          <p className="mt-5 text-[15px] leading-7 text-ink-2">
            若 <span className="font-en text-ink">{email.trim()}</span>{" "}
            已在系统中登记且状态正常，您将在数分钟内收到密码重置或账号激活指引邮件，请留意收件箱及垃圾邮件箱。
          </p>

          <div className="mt-11">
            <TextAction to="/login">
              <ArrowLeft size={14} strokeWidth={1.6} />
              <span>返回统一登录页</span>
            </TextAction>
          </div>
        </div>
      </StagePanel>
    </AuthShell>
  );
}
