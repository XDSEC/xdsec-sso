import { useQueryClient } from "@tanstack/react-query";
import { Check, CircleHelp, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ApiClientError } from "@/api/client";
import { activationApi, authApi } from "@/api/endpoints";
import type { TotpSetupResponse } from "@/api/types";
import {
  AuthShell,
  FinishRedirectStep,
  HairlineRule,
  PrimaryInkButton,
  SerifHeading,
  StageItem,
  StagePanel,
  TextAction,
  TOTP_ERROR_RESET_MS,
  TotpSlotsInput,
  UnderlineField,
  withMinMotionBeat,
} from "@/components/auth-ui/primitives";
import { RecoveryCodesPanel } from "@/components/RecoveryCodesPanel";
import { TotpGuideDialog } from "@/components/TotpGuideDialog";
import { sessionQueryKey } from "@/features/auth/session";
import { useRateLimitCountdown } from "@/lib/use-rate-limit";

type ActivateStep = "password" | "totp" | "recovery" | "done";

const STEPS: ActivateStep[] = ["password", "totp", "recovery", "done"];
const STEP_OFFSET = 28;
const MIN_PASSWORD_LEN = 8;

export default function ActivatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // 防邮件扫描器预消费铁律：仅读取 URL token 参数，挂载时绝不自动请求后端
  const mailToken = searchParams.get("token")?.trim() ?? "";

  const [step, setStep] = useState<ActivateStep>("password");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwErrors, setPwErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [pwAlert, setPwAlert] = useState<string | null>(null);
  const [pwShake, setPwShake] = useState({
    newPassword: 0,
    confirmPassword: 0,
  });
  const [submittingPw, setSubmittingPw] = useState(false);

  const [activationToken, setActivationToken] = useState<string | null>(null);
  const [totpSetup, setTotpSetup] = useState<TotpSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpStatus, setTotpStatus] = useState<
    "idle" | "verifying" | "success" | "error"
  >("idle");
  const [totpError, setTotpError] = useState<string | undefined>(undefined);
  const [totpShake, setTotpShake] = useState(0);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [savedAck, setSavedAck] = useState(false);
  const [completing, setCompleting] = useState(false);

  const totpResetTimerRef = useRef<number | null>(null);

  const rateLimit = useRateLimitCountdown();

  const clearTotpResetTimer = useCallback(() => {
    if (totpResetTimerRef.current !== null) {
      window.clearTimeout(totpResetTimerRef.current);
      totpResetTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTotpResetTimer, [clearTotpResetTimer]);

  useEffect(() => {
    if (step !== "password") {
      const timer = window.setTimeout(() => {
        setSubmittingPw(false);
        setNewPassword("");
        setConfirmPassword("");
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [step]);

  useEffect(() => {
    if (step !== "recovery" && completing) {
      const timer = window.setTimeout(() => setCompleting(false), 650);
      return () => window.clearTimeout(timer);
    }
  }, [step, completing]);

  const currentIdx = STEPS.indexOf(step);
  const offsetOf = (target: ActivateStep) => {
    const idx = STEPS.indexOf(target);
    if (idx === currentIdx) return 0;
    return idx < currentIdx ? -STEP_OFFSET : STEP_OFFSET;
  };

  if (!mailToken) {
    return (
      <AuthShell>
        <StagePanel active offsetX={0}>
          <SerifHeading ariaLabel="激活 XDSEC 账号">激活链接无效</SerifHeading>
          <HairlineRule className="mt-7 mb-7" />
          <p className="text-[15px] leading-6 text-ink-2">
            当前地址缺少有效的邮件激活参数。若您的激活邮件已过期，可通过找回密码入口重新发送激活邮件。
          </p>
          <div className="mt-8 flex items-center gap-6">
            <TextAction to="/forgot-password">重新获取激活邮件</TextAction>
            <TextAction to="/login">返回登录</TextAction>
          </div>
        </StagePanel>
      </AuthShell>
    );
  }

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingPw || rateLimit.isRateLimited) return;

    const errors: { newPassword?: string; confirmPassword?: string } = {};
    if (newPassword.length < MIN_PASSWORD_LEN) {
      errors.newPassword = `密码长度至少需要 ${MIN_PASSWORD_LEN} 位`;
    }
    if (confirmPassword !== newPassword) {
      errors.confirmPassword = "两次输入的密码不一致";
    }
    setPwErrors(errors);
    setPwAlert(null);

    if (errors.newPassword || errors.confirmPassword) {
      setPwShake((prev) => ({
        newPassword: errors.newPassword
          ? prev.newPassword + 1
          : prev.newPassword,
        confirmPassword: errors.confirmPassword
          ? prev.confirmPassword + 1
          : prev.confirmPassword,
      }));
      return;
    }

    setSubmittingPw(true);
    try {
      const { pwRes, setupRes } = await withMinMotionBeat(
        (async () => {
          const pw = await activationApi.setInitialPassword({
            token: mailToken,
            newPassword,
          });
          const setup = await activationApi.setupTotp({
            activationToken: pw.activationToken,
          });
          return { pwRes: pw, setupRes: setup };
        })(),
      );
      clearTotpResetTimer();
      setActivationToken(pwRes.activationToken);
      setTotpSetup(setupRes);
      setTotpCode("");
      setTotpStatus("idle");
      setTotpError(undefined);
      setStep("totp");
    } catch (error) {
      setSubmittingPw(false);
      if (rateLimit.captureRateLimit(error)) {
        setPwAlert("操作过于频繁，请稍候重试");
      } else if (error instanceof ApiClientError) {
        setPwAlert(
          error.detail || "激活链接无效或已过期，请重新申请发送激活邮件",
        );
      } else {
        setPwAlert("网络请求异常，请稍后重试");
      }
      setPwShake((prev) => ({
        newPassword: prev.newPassword + 1,
        confirmPassword: prev.confirmPassword + 1,
      }));
    }
  };

  const handleVerifyTotp = async (codeValue: string) => {
    if (!activationToken || rateLimit.isRateLimited) return;
    clearTotpResetTimer();
    setTotpStatus("verifying");
    setTotpError(undefined);

    try {
      const res = await withMinMotionBeat(
        activationApi.verifyTotp({
          activationToken,
          code: codeValue,
        }),
        550,
      );
      setTotpStatus("success");
      setActivationToken(null);
      setTotpSetup(null);
      setRecoveryCodes(res.recoveryCodes);
      setSavedAck(false);
      setStep("recovery");
    } catch (error) {
      setTotpStatus("error");
      setTotpShake((prev) => prev + 1);
      if (rateLimit.captureRateLimit(error)) {
        setTotpError("尝试次数过多，请等待倒计时结束");
      } else if (error instanceof ApiClientError) {
        setTotpError(error.detail || "验证码校验未通过，请核对后重试");
      } else {
        setTotpError("验证失败，请稍后重试");
      }
      // 错误抖动提示结束后自动清空错码并恢复正常态，避免输入框一直标红
      clearTotpResetTimer();
      totpResetTimerRef.current = window.setTimeout(() => {
        totpResetTimerRef.current = null;
        setTotpCode("");
        setTotpStatus("idle");
      }, TOTP_ERROR_RESET_MS);
    }
  };

  const handleFinishActivation = async () => {
    if (!savedAck || completing) return;
    setCompleting(true);
    try {
      const session = await withMinMotionBeat(authApi.getSession());
      queryClient.setQueryData(sessionQueryKey, session);
    } catch {
      // 会话刷新异常不阻塞激活完成跳转
    }
    setRecoveryCodes([]);
    setStep("done");
  };

  const copySecret = async () => {
    if (!totpSetup?.secret) return;
    try {
      await navigator.clipboard.writeText(totpSetup.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 1800);
    } catch {}
  };

  return (
    <AuthShell maxWidthClass="max-w-[420px]">
      <StagePanel active={step === "password"} offsetX={offsetOf("password")}>
        <form onSubmit={handlePasswordSubmit} noValidate>
          <SerifHeading ariaLabel="激活 XDSEC 账号">账号激活</SerifHeading>
          <HairlineRule className="mt-7 mb-7" />

          <StageItem
            index={0}
            className="mb-5 text-[15px] leading-6 text-ink-2"
          >
            欢迎加入
            XDSEC。请先设置您的统一身份认证初始密码，下一步将引导您绑定两步验证器。
          </StageItem>

          <UnderlineField
            itemIndex={1}
            label="设置新密码（至少 8 位）"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onValueChange={(val) => {
              setNewPassword(val);
              if (pwErrors.newPassword) {
                setPwErrors((prev) => ({ ...prev, newPassword: undefined }));
              }
              if (pwAlert) setPwAlert(null);
            }}
            error={pwErrors.newPassword}
            shake={pwShake.newPassword}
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
              if (pwErrors.confirmPassword) {
                setPwErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }
              if (pwAlert) setPwAlert(null);
            }}
            error={pwErrors.confirmPassword}
            shake={pwShake.confirmPassword}
            revealable
          />

          {pwAlert ? (
            <div className="mt-2 space-y-2">
              <p role="alert" className="text-[14px] leading-5 text-brick">
                {pwAlert}
              </p>
              <TextAction to="/forgot-password">
                链接已过期？重新发送激活邮件
              </TextAction>
            </div>
          ) : null}

          <StageItem index={3} className="mt-7">
            <PrimaryInkButton
              type="submit"
              loading={submittingPw}
              retryAfter={rateLimit.retryAfter}
            >
              下一步：绑定验证器
            </PrimaryInkButton>
          </StageItem>
        </form>
      </StagePanel>

      <StagePanel active={step === "totp"} offsetX={offsetOf("totp")}>
        <SerifHeading>绑定验证器</SerifHeading>
        <HairlineRule className="mt-7 mb-6" />

        {totpSetup ? (
          <StageItem index={0} className="mb-7 space-y-4">
            <div className="space-y-2">
              <p className="text-[15px] leading-6 text-ink-2">
                请使用身份验证器应用扫描下方二维码，并输入生成的 6
                位动态验证码。
              </p>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] leading-5 text-petrol transition-colors hover:underline focus-visible:underline focus-visible:outline-none"
              >
                <CircleHelp size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>不知道什么是身份验证器？查看下载与绑定指南</span>
              </button>
            </div>

            <div className="flex flex-col items-start gap-4 rounded-[12px] border border-hair bg-surface p-4 sm:flex-row sm:items-center">
              <div className="shrink-0 rounded-lg bg-white p-2.5 shadow-xs">
                <QRCodeSVG value={totpSetup.otpauthUri} size={128} level="M" />
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-[14px]">
                <div className="text-mute">手动输入密钥：</div>
                <div className="break-all font-mono text-[14px] tracking-[0.05em] text-ink select-all">
                  {totpSetup.secret}
                </div>
                <button
                  type="button"
                  onClick={copySecret}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[14px] text-petrol hover:underline"
                >
                  {copiedSecret ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSecret ? "已复制密钥" : "复制密钥"}</span>
                </button>
              </div>
            </div>
          </StageItem>
        ) : null}

        <StageItem index={1}>
          <TotpSlotsInput
            value={totpCode}
            onChange={(val) => {
              clearTotpResetTimer();
              if (totpStatus === "error") setTotpStatus("idle");
              if (totpError) setTotpError(undefined);
              setTotpCode(val);
            }}
            onComplete={(completed) => {
              void handleVerifyTotp(completed);
            }}
            status={totpStatus}
            error={totpError}
            shake={totpShake}
            autoFocusWhen={step === "totp" && !guideOpen}
            ariaLabel="激活验证器 6 位动态码"
          />
          {rateLimit.isRateLimited ? (
            <p className="mt-2 font-en text-[14px] text-brick">
              请等待 {rateLimit.retryAfter}s 后再试
            </p>
          ) : null}
        </StageItem>

        <TotpGuideDialog
          open={step === "totp" && guideOpen}
          onClose={() => setGuideOpen(false)}
        />
      </StagePanel>

      <StagePanel active={step === "recovery"} offsetX={offsetOf("recovery")}>
        <SerifHeading>保存恢复码</SerifHeading>
        <HairlineRule className="mt-7 mb-6" />

        <StageItem index={0} className="mb-5 text-[15px] leading-6 text-ink-2">
          当您的手机遗失或验证器不可用时，一次性恢复码是登录账号与执行敏感操作的唯一凭证。请立即离线保存：
        </StageItem>

        <StageItem index={1}>
          <RecoveryCodesPanel
            codes={recoveryCodes}
            requireAcknowledgement
            acknowledged={savedAck}
            onAcknowledgedChange={setSavedAck}
          />
        </StageItem>

        <StageItem index={2} className="mt-7">
          <PrimaryInkButton
            type="button"
            disabled={!savedAck}
            loading={completing}
            onClick={handleFinishActivation}
          >
            完成激活
          </PrimaryInkButton>
        </StageItem>
      </StagePanel>

      <StagePanel active={step === "done"} offsetX={offsetOf("done")}>
        <FinishRedirectStep
          active={step === "done"}
          title="账号已激活"
          identityLine="两步验证与恢复码均已就绪"
          targetName="XDSEC 业务系统"
          autoRedirectMs={4500}
          onProceed={() => navigate("/login", { replace: true })}
        />
      </StagePanel>
    </AuthShell>
  );
}
