import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import {
  type CSSProperties,
  type FormEvent,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ApiClientError } from "@/api/client";
import { authApi } from "@/api/endpoints";
import type { ChallengeMfaMethod, User } from "@/api/types";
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
import { sessionQueryKey } from "@/features/auth/session";
import { redirectAfterAuth } from "@/lib/return-to";
import { resolveReturnToTarget } from "@/lib/return-to-label";
import { useRateLimitCountdown } from "@/lib/use-rate-limit";
import { cn } from "@/lib/utils";

type LoginStage = "credentials" | "mfa" | "mfa-recommend" | "done";

const STAGES: LoginStage[] = ["credentials", "mfa", "mfa-recommend", "done"];
const STEP_OFFSET = 28;

// 仅在本地开发启用 MSW 时按需加载演示预设，生产构建与真实后端联调下完全剥离
const LoginDevPresets =
  import.meta.env.DEV &&
  import.meta.env.VITE_ENABLE_MSW !== "false" &&
  import.meta.env.MODE !== "test"
    ? lazy(() => import("@/mocks/LoginDevPresets"))
    : null;

export default function LoginPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // 读取并安全校验 returnTo，仅在登录完成阶段用于“正在将您重定向回 xxx”及整页跳转
  const rawReturnTo = searchParams.get("returnTo");
  const target = resolveReturnToTarget(rawReturnTo);

  const [stage, setStage] = useState<LoginStage>("credentials");

  // Step 1: 账号密码状态
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [formAlert, setFormAlert] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState({ identifier: 0, password: 0 });
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // Step 2: MFA 挑战状态（challengeId 仅存组件内存；动态码与恢复码独立维护错误与抖动计数）
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [availableMethods, setAvailableMethods] = useState<
    ChallengeMfaMethod[]
  >(["totp", "recoveryCode"]);
  const [mfaMethod, setMfaMethod] = useState<ChallengeMfaMethod>("totp");
  const [totpCode, setTotpCode] = useState("");
  const [totpStatus, setTotpStatus] = useState<
    "idle" | "verifying" | "success" | "error"
  >("idle");
  const [totpError, setTotpError] = useState<string | undefined>(undefined);
  const [totpShake, setTotpShake] = useState(0);

  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryError, setRecoveryError] = useState<string | undefined>(
    undefined,
  );
  const [recoveryShake, setRecoveryShake] = useState(0);
  const [submittingRecovery, setSubmittingRecovery] = useState(false);

  // Step 3/4: 已认证用户信息与预览控制
  const [authedUser, setAuthedUser] = useState<User | null>(null);
  const [pauseRedirect, setPauseRedirect] = useState(false);

  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const recoveryRef = useRef<HTMLInputElement>(null);
  const totpResetTimerRef = useRef<number | null>(null);

  const loginRateLimit = useRateLimitCountdown();
  const mfaRateLimit = useRateLimitCountdown();

  const clearTotpResetTimer = useCallback(() => {
    if (totpResetTimerRef.current !== null) {
      window.clearTimeout(totpResetTimerRef.current);
      totpResetTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTotpResetTimer, [clearTotpResetTimer]);

  const currentStageIdx = STAGES.indexOf(stage);
  const offsetOf = (panel: LoginStage) => {
    const idx = STAGES.indexOf(panel);
    if (idx === currentStageIdx) return 0;
    return idx < currentStageIdx ? -STEP_OFFSET : STEP_OFFSET;
  };

  useEffect(() => {
    if (stage !== "credentials") return;
    const timer = window.setTimeout(() => {
      const nextFocus = identifierRef.current?.value
        ? passwordRef.current
        : identifierRef.current;
      nextFocus?.focus({ preventScroll: true });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === "mfa" && mfaMethod === "recoveryCode") {
      const timer = window.setTimeout(() => {
        recoveryRef.current?.focus({ preventScroll: true });
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [stage, mfaMethod]);

  // 面板离场过渡完成（550ms）后再静默复位按钮加载态，避免离场瞬间圆形按钮弹回矩形
  useEffect(() => {
    if (stage !== "credentials" && submittingLogin) {
      const timer = window.setTimeout(() => {
        setSubmittingLogin(false);
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [stage, submittingLogin]);

  useEffect(() => {
    if (stage !== "mfa" && submittingRecovery) {
      const timer = window.setTimeout(() => {
        setSubmittingRecovery(false);
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [stage, submittingRecovery]);

  const finalizeAuthenticatedSession = useCallback(async () => {
    const session = await authApi.getSession();
    queryClient.setQueryData(sessionQueryKey, session);
    setAuthedUser(session.user);
    setChallengeId(null);
    setPauseRedirect(false);
    setStage("done");
  }, [queryClient]);

  const handleCredentialsSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingLogin || loginRateLimit.isRateLimited) return;

    const trimmedId = identifier.trim();
    const nextErrors: { identifier?: string; password?: string } = {};
    if (!trimmedId) {
      nextErrors.identifier = "请输入用户名或邮箱";
    }
    if (!password) {
      nextErrors.password = "请输入登录密码";
    }
    setFieldErrors(nextErrors);
    setFormAlert(null);

    if (nextErrors.identifier || nextErrors.password) {
      setShakeCount((prev) => ({
        identifier: nextErrors.identifier
          ? prev.identifier + 1
          : prev.identifier,
        password: nextErrors.password ? prev.password + 1 : prev.password,
      }));
      (nextErrors.identifier
        ? identifierRef.current
        : passwordRef.current
      )?.focus();
      return;
    }

    setSubmittingLogin(true);
    try {
      const outcome = await withMinMotionBeat(
        (async () => {
          const res = await authApi.login({
            identifier: trimmedId,
            password,
          });
          if (res.status === "mfaRequired") {
            return { kind: "mfa" as const, res };
          }
          const session = await authApi.getSession();
          return { kind: "authed" as const, session };
        })(),
      );

      if (outcome.kind === "mfa") {
        clearTotpResetTimer();
        setChallengeId(outcome.res.challengeId);
        const methods: ChallengeMfaMethod[] =
          outcome.res.methods.length > 0
            ? outcome.res.methods
            : ["totp", "recoveryCode"];
        setAvailableMethods(methods);
        setMfaMethod(
          methods.includes("totp") ? "totp" : (methods[0] ?? "totp"),
        );
        setTotpCode("");
        setTotpStatus("idle");
        setTotpError(undefined);
        setRecoveryCode("");
        setRecoveryError(undefined);
        setStage("mfa");
        return;
      }

      queryClient.setQueryData(sessionQueryKey, outcome.session);
      setAuthedUser(outcome.session.user);
      setChallengeId(null);
      setPauseRedirect(false);
      // 迁移老成员尚未绑定任何 MFA 时，先弹出“建议开启两步验证”提示框并保留 returnTo
      if (outcome.session.user.mfaMethods.length === 0) {
        setStage("mfa-recommend");
        return;
      }
      setStage("done");
    } catch (error) {
      setSubmittingLogin(false);
      if (loginRateLimit.captureRateLimit(error)) {
        setFormAlert("登录尝试过于频繁，请稍候再试");
      } else if (error instanceof ApiClientError) {
        setFormAlert(
          error.code === "invalid_credentials"
            ? "账号或密码不正确，请核对后重试"
            : error.detail,
        );
      } else {
        setFormAlert("网络请求异常，请检查连接后重试");
      }
      setShakeCount((prev) => ({
        identifier: prev.identifier + 1,
        password: prev.password + 1,
      }));
    }
  };

  const handleSwitchMfaMethod = (next: ChallengeMfaMethod) => {
    if (
      next === mfaMethod ||
      totpStatus === "verifying" ||
      submittingRecovery
    ) {
      return;
    }
    clearTotpResetTimer();
    setTotpError(undefined);
    setRecoveryError(undefined);
    if (totpStatus === "error") {
      setTotpStatus("idle");
      setTotpCode("");
    }
    setMfaMethod(next);
  };

  const submitTotpCode = async (codeValue: string) => {
    if (!challengeId || mfaRateLimit.isRateLimited) return;
    clearTotpResetTimer();
    setTotpStatus("verifying");
    setTotpError(undefined);

    try {
      await withMinMotionBeat(
        authApi.verifyLoginMfa({
          challengeId,
          method: "totp",
          code: codeValue,
        }),
        550,
      );
      setTotpStatus("success");
      await finalizeAuthenticatedSession();
    } catch (error) {
      setTotpStatus("error");
      setTotpShake((prev) => prev + 1);
      if (mfaRateLimit.captureRateLimit(error)) {
        setTotpError("验证尝试过于频繁，请等待倒计时结束");
      } else if (error instanceof ApiClientError) {
        setTotpError(
          error.code === "invalid_challenge" && !error.detail.includes("过期")
            ? "动态验证码不正确"
            : error.detail.includes("过期")
              ? "验证会话已失效，请返回重新登录"
              : error.detail || "动态验证码不正确",
        );
      } else {
        setTotpError("验证失败，请稍后重试");
      }
      // 错误抖动提示结束后自动清空错码并将 6 个槽位恢复为正常态，避免持续标红
      clearTotpResetTimer();
      totpResetTimerRef.current = window.setTimeout(() => {
        totpResetTimerRef.current = null;
        setTotpCode("");
        setTotpStatus("idle");
      }, TOTP_ERROR_RESET_MS);
    }
  };

  const handleRecoverySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challengeId || submittingRecovery || mfaRateLimit.isRateLimited)
      return;

    const cleaned = recoveryCode.trim();
    if (!cleaned) {
      setRecoveryError("请输入一次性恢复码");
      setRecoveryShake((prev) => prev + 1);
      recoveryRef.current?.focus();
      return;
    }

    setSubmittingRecovery(true);
    setRecoveryError(undefined);
    try {
      const session = await withMinMotionBeat(
        (async () => {
          await authApi.verifyLoginMfa({
            challengeId,
            method: "recoveryCode",
            code: cleaned,
          });
          return authApi.getSession();
        })(),
      );
      queryClient.setQueryData(sessionQueryKey, session);
      setAuthedUser(session.user);
      setChallengeId(null);
      setPauseRedirect(false);
      setStage("done");
    } catch (error) {
      setSubmittingRecovery(false);
      setRecoveryShake((prev) => prev + 1);
      if (mfaRateLimit.captureRateLimit(error)) {
        setRecoveryError("验证尝试过于频繁，请等待倒计时结束");
      } else if (error instanceof ApiClientError) {
        setRecoveryError(
          error.code === "invalid_challenge" && !error.detail.includes("过期")
            ? "恢复码不正确"
            : error.detail.includes("过期")
              ? "验证会话已失效，请返回重新登录"
              : error.detail || "恢复码不正确",
        );
      } else {
        setRecoveryError("验证失败，请稍后重试");
      }
    }
  };

  const handleBackToCredentials = () => {
    clearTotpResetTimer();
    setSubmittingLogin(false);
    setSubmittingRecovery(false);
    setChallengeId(null);
    setTotpCode("");
    setTotpStatus("idle");
    setTotpError(undefined);
    setRecoveryCode("");
    setRecoveryError(undefined);
    setStage("credentials");
  };

  const executeRedirect = useCallback(() => {
    redirectAfterAuth(rawReturnTo, () => {
      setSubmittingLogin(false);
      setSubmittingRecovery(false);
      setStage("credentials");
    });
  }, [rawReturnTo]);

  const devFooter = LoginDevPresets ? (
    <Suspense fallback={null}>
      <LoginDevPresets
        onFillCredentials={(nextIdentifier, nextPassword) => {
          setSubmittingLogin(false);
          setSubmittingRecovery(false);
          setStage("credentials");
          setIdentifier(nextIdentifier);
          setPassword(nextPassword);
          setFieldErrors({});
          setFormAlert(null);
        }}
        onSelectReturnTo={(nextReturnTo) => {
          setSearchParams({ returnTo: nextReturnTo });
        }}
        onPreviewDone={(previewUser, defaultReturnTo) => {
          setAuthedUser(previewUser);
          if (!rawReturnTo) {
            setSearchParams({ returnTo: defaultReturnTo });
          }
          setPauseRedirect(true);
          setStage("done");
        }}
        onNavigatePath={(path) => {
          navigate(path);
        }}
      />
    </Suspense>
  ) : undefined;

  return (
    <AuthShell footerSlot={devFooter}>
      {/* ─── Stage 1: 账号密码登录（无冗余提示块，保持纯粹留白） ──── */}
      <StagePanel
        active={stage === "credentials"}
        offsetX={offsetOf("credentials")}
      >
        <form onSubmit={handleCredentialsSubmit} noValidate>
          <SerifHeading ariaLabel="登录 XDSEC SSO">登录</SerifHeading>
          <HairlineRule className="mt-8 mb-9" />

          <div className="flex flex-col gap-3">
            <UnderlineField
              ref={identifierRef}
              itemIndex={0}
              label="用户名或邮箱"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onValueChange={(val) => {
                setIdentifier(val);
                if (fieldErrors.identifier) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    identifier: undefined,
                  }));
                }
                if (formAlert) setFormAlert(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !password) {
                  event.preventDefault();
                  passwordRef.current?.focus();
                }
              }}
              error={fieldErrors.identifier}
              shake={shakeCount.identifier}
            />

            <UnderlineField
              ref={passwordRef}
              itemIndex={1}
              label="密码"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onValueChange={(val) => {
                setPassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
                if (formAlert) setFormAlert(null);
              }}
              error={fieldErrors.password}
              shake={shakeCount.password}
              revealable
            />
          </div>

          {formAlert ? (
            <p
              role="alert"
              className="anim-fade-up mt-1.5 text-[14px] leading-5 text-brick"
            >
              {formAlert}
            </p>
          ) : null}

          <StageItem index={2} className="mt-7">
            <PrimaryInkButton
              type="submit"
              loading={submittingLogin}
              retryAfter={loginRateLimit.retryAfter}
            >
              继续
            </PrimaryInkButton>
          </StageItem>

          <StageItem
            index={3}
            className="mt-8 flex items-center justify-between gap-4"
          >
            <TextAction to="/forgot-password">
              忘记密码 / 重新获取激活邮件
            </TextAction>
          </StageItem>
        </form>
      </StagePanel>

      {/* ─── Stage 2: 两步验证 ───────────────────────────────────────── */}
      <StagePanel active={stage === "mfa"} offsetX={offsetOf("mfa")}>
        <SerifHeading>两步验证</SerifHeading>
        <HairlineRule className="mt-8 mb-8" />

        {availableMethods.length > 1 ? (
          <StageItem index={0} className="mb-8">
            <div className="relative inline-grid grid-cols-2 border-b border-hair text-[14.5px]">
              <button
                type="button"
                onClick={() => handleSwitchMfaMethod("totp")}
                className={cn(
                  "cursor-pointer px-4 pb-2.5 text-center transition-colors duration-300",
                  mfaMethod === "totp"
                    ? "font-medium text-ink"
                    : "text-mute hover:text-ink-2",
                )}
              >
                6 位动态口令
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMfaMethod("recoveryCode")}
                className={cn(
                  "cursor-pointer px-4 pb-2.5 text-center transition-colors duration-300",
                  mfaMethod === "recoveryCode"
                    ? "font-medium text-ink"
                    : "text-mute hover:text-ink-2",
                )}
              >
                一次性恢复码
              </button>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px left-0 h-0.5 w-1/2 bg-petrol transition-transform duration-500 ease-out-soft"
                style={{
                  transform:
                    mfaMethod === "recoveryCode"
                      ? "translateX(100%)"
                      : "translateX(0%)",
                }}
              />
            </div>
          </StageItem>
        ) : null}

        <StageItem
          index={1}
          className="grid grid-cols-1 grid-rows-1 items-center"
        >
          {/* 子面板 A：6 位动态口令 */}
          <div
            data-active={mfaMethod === "totp" ? "true" : "false"}
            aria-hidden={mfaMethod !== "totp" || undefined}
            inert={mfaMethod !== "totp" || undefined}
            style={{ "--subpanel-offset": "-14px" } as CSSProperties}
            className="mfa-subpanel py-2"
          >
            <p className="mb-9 text-[15px] leading-6 text-ink-2">
              请输入身份验证器应用中的 6 位动态验证码
            </p>
            <TotpSlotsInput
              value={totpCode}
              onChange={(val) => {
                clearTotpResetTimer();
                if (totpStatus === "error") setTotpStatus("idle");
                if (totpError) setTotpError(undefined);
                setTotpCode(val);
              }}
              onComplete={(completed) => {
                void submitTotpCode(completed);
              }}
              status={totpStatus}
              error={totpError}
              shake={totpShake}
              autoFocusWhen={stage === "mfa" && mfaMethod === "totp"}
              onEscape={handleBackToCredentials}
              ariaLabel="两步验证动态码"
            />
            {mfaRateLimit.isRateLimited && mfaMethod === "totp" ? (
              <p className="mt-2 font-en text-[14px] text-brick">
                请等待 {mfaRateLimit.retryAfter}s 后再试
              </p>
            ) : null}
          </div>

          {/* 子面板 B：一次性恢复码（主按钮与登录页 .btn-key 完全同步） */}
          <form
            onSubmit={handleRecoverySubmit}
            noValidate
            data-active={mfaMethod === "recoveryCode" ? "true" : "false"}
            aria-hidden={mfaMethod !== "recoveryCode" || undefined}
            inert={mfaMethod !== "recoveryCode" || undefined}
            style={{ "--subpanel-offset": "14px" } as CSSProperties}
            className="mfa-subpanel"
          >
            <UnderlineField
              ref={recoveryRef}
              label="一次性恢复码"
              hint="10 位，验证后自动作废"
              name="recoveryCode"
              placeholder="xxxxx-xxxxx"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono tracking-[0.05em]"
              value={recoveryCode}
              onValueChange={(val) => {
                setRecoveryCode(val);
                if (recoveryError) setRecoveryError(undefined);
              }}
              error={recoveryError}
              shake={recoveryShake}
            />

            <div className="mt-4">
              <PrimaryInkButton
                type="submit"
                loading={submittingRecovery}
                retryAfter={mfaRateLimit.retryAfter}
              >
                继续
              </PrimaryInkButton>
            </div>
          </form>
        </StageItem>

        <StageItem index={2} className="mt-7">
          <TextAction onClick={handleBackToCredentials}>
            <ArrowLeft size={14} strokeWidth={1.6} />
            <span>返回重新输入账号密码</span>
          </TextAction>
        </StageItem>
      </StagePanel>

      {/* ─── Stage 3: 老成员未绑 MFA 提示框（关闭时保留 returnTo） ──── */}
      <StagePanel
        active={stage === "mfa-recommend"}
        offsetX={offsetOf("mfa-recommend")}
      >
        <div
          role="dialog"
          aria-labelledby="mfa-recommend-title"
          aria-describedby="mfa-recommend-desc"
        >
          <SerifHeading
            ariaLabel="建议开启两步验证"
            className="text-[36px] sm:text-[40px]"
          >
            建议开启 MFA
          </SerifHeading>
          <HairlineRule className="mt-7 mb-7" />

          <StageItem index={0}>
            <div className="rounded-[12px] border border-hair bg-surface p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  size={18}
                  strokeWidth={1.7}
                  className="mt-0.5 shrink-0 text-petrol"
                  aria-hidden="true"
                />
                <div className="space-y-2 text-[14.5px] leading-6 text-ink-2">
                  <p id="mfa-recommend-title" className="font-medium text-ink">
                    当前账号尚未绑定身份验证器
                  </p>
                  <p id="mfa-recommend-desc">
                    您已成功登录，但开启两步验证（TOTP）后才能执行修改密码等敏感操作，建议尽快为账号绑定身份验证器。
                  </p>
                </div>
              </div>
            </div>
          </StageItem>

          <StageItem index={1} className="mt-7">
            <PrimaryInkButton
              type="button"
              onClick={() => {
                setPauseRedirect(false);
                setStage("done");
              }}
            >
              我知道了，继续前往 {target.appName}
            </PrimaryInkButton>
          </StageItem>
        </div>
      </StagePanel>

      {/* ─── Stage 4: Finish 对勾 + 三个跳动小点 + 正在将您重定向回 xxx ── */}
      <StagePanel active={stage === "done"} offsetX={offsetOf("done")}>
        <FinishRedirectStep
          active={stage === "done"}
          title="登录成功"
          identityLine={
            authedUser
              ? `${authedUser.nickname} · ${authedUser.email}`
              : identifier
          }
          targetName={target.appName}
          autoRedirectMs={5200}
          paused={pauseRedirect}
          onProceed={executeRedirect}
        />
      </StagePanel>
    </AuthShell>
  );
}
