import { type FormEvent, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ApiClientError } from "@/api/client";
import { passwordResetApi } from "@/api/endpoints";
import {
  AuthShell,
  FinishRedirectStep,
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

const MIN_PASSWORD_LEN = 8;

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const resetToken = searchParams.get("token")?.trim() ?? "";

  const [stage, setStage] = useState<"form" | "done">("form");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [shake, setShake] = useState({ newPassword: 0, confirmPassword: 0 });
  const [submitting, setSubmitting] = useState(false);

  const rateLimit = useRateLimitCountdown();

  if (!resetToken) {
    return (
      <AuthShell>
        <StagePanel active offsetX={0}>
          <SerifHeading>重置链接无效</SerifHeading>
          <HairlineRule className="mt-7 mb-7" />
          <p className="text-[15px] leading-6 text-ink-2">
            当前页面缺少有效的密码重置令牌。请前往找回密码页面重新发起申请。
          </p>
          <div className="mt-8 flex items-center gap-6">
            <TextAction to="/forgot-password">重新申请重置链接</TextAction>
            <TextAction to="/login">返回登录</TextAction>
          </div>
        </StagePanel>
      </AuthShell>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || rateLimit.isRateLimited) return;

    const nextErrors: { newPassword?: string; confirmPassword?: string } = {};
    if (newPassword.length < MIN_PASSWORD_LEN) {
      nextErrors.newPassword = `新密码长度至少需要 ${MIN_PASSWORD_LEN} 位`;
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "两次输入的密码不一致";
    }
    setErrors(nextErrors);
    setAlertMsg(null);

    if (nextErrors.newPassword || nextErrors.confirmPassword) {
      setShake((prev) => ({
        newPassword: nextErrors.newPassword
          ? prev.newPassword + 1
          : prev.newPassword,
        confirmPassword: nextErrors.confirmPassword
          ? prev.confirmPassword + 1
          : prev.confirmPassword,
      }));
      return;
    }

    setSubmitting(true);
    try {
      await withMinMotionBeat(
        passwordResetApi.confirmReset({
          token: resetToken,
          newPassword,
        }),
      );
      setStage("done");
    } catch (error) {
      setSubmitting(false);
      if (rateLimit.captureRateLimit(error)) {
        setAlertMsg("请求过于频繁，请稍候再试");
      } else if (error instanceof ApiClientError) {
        setAlertMsg(error.detail || "重置令牌无效或已过期，请重新申请");
      } else {
        setAlertMsg("网络异常，请稍后重试");
      }
      setShake((prev) => ({
        newPassword: prev.newPassword + 1,
        confirmPassword: prev.confirmPassword + 1,
      }));
    }
  };

  return (
    <AuthShell>
      <StagePanel
        active={stage === "form"}
        offsetX={stage === "form" ? 0 : -28}
      >
        <form onSubmit={handleSubmit} noValidate>
          <SerifHeading>重置密码</SerifHeading>
          <HairlineRule className="mt-7 mb-7" />

          <StageItem
            index={0}
            className="mb-5 text-[15px] leading-6 text-ink-2"
          >
            设置新密码后，所有设备上的旧登录会话将自动吊销，您已绑定的两步验证器保持不变。
          </StageItem>

          <UnderlineField
            itemIndex={1}
            label="新密码（至少 8 位）"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onValueChange={(val) => {
              setNewPassword(val);
              if (errors.newPassword) {
                setErrors((prev) => ({ ...prev, newPassword: undefined }));
              }
              if (alertMsg) setAlertMsg(null);
            }}
            error={errors.newPassword}
            shake={shake.newPassword}
            revealable
          />

          <UnderlineField
            itemIndex={2}
            label="确认新密码"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onValueChange={(val) => {
              setConfirmPassword(val);
              if (errors.confirmPassword) {
                setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
              if (alertMsg) setAlertMsg(null);
            }}
            error={errors.confirmPassword}
            shake={shake.confirmPassword}
            revealable
          />

          {alertMsg ? (
            <div className="mt-2 space-y-2">
              <p role="alert" className="text-[14px] leading-5 text-brick">
                {alertMsg}
              </p>
              <TextAction to="/forgot-password">
                重新申请密码重置邮件
              </TextAction>
            </div>
          ) : null}

          <StageItem index={3} className="mt-7">
            <PrimaryInkButton
              type="submit"
              loading={submitting}
              retryAfter={rateLimit.retryAfter}
            >
              确认重置密码
            </PrimaryInkButton>
          </StageItem>
        </form>
      </StagePanel>

      <StagePanel active={stage === "done"} offsetX={stage === "done" ? 0 : 28}>
        <FinishRedirectStep
          active={stage === "done"}
          title="密码已更新"
          identityLine="请使用新密码与两步验证重新登录"
          targetName="统一登录页"
          autoRedirectMs={4500}
          onProceed={() => navigate("/login", { replace: true })}
        />
      </StagePanel>
    </AuthShell>
  );
}
