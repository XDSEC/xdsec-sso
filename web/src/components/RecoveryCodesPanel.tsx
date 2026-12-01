import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface RecoveryCodesPanelProps {
  codes: string[];
  username?: string;
  requireAcknowledgement?: boolean;
  acknowledged?: boolean;
  onAcknowledgedChange?: (checked: boolean) => void;
  className?: string;
}

export function RecoveryCodesPanel({
  codes,
  username,
  requireAcknowledgement = false,
  acknowledged = false,
  onAcknowledgedChange,
  className,
}: RecoveryCodesPanelProps) {
  const [copied, setCopied] = useState(false);

  const formattedText = [
    "XDSEC 统一登录系统 (account.xdsec.org) — 一次性两步验证恢复码",
    username ? `关联账号: ${username}` : undefined,
    `生成时间: ${new Date().toISOString()}`,
    "重要提示: 每个恢复码仅可使用一次，请离线妥善保管。",
    "",
    ...codes.map((code, idx) => `${String(idx + 1).padStart(2, "0")}. ${code}`),
    "",
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownload = () => {
    const blob = new Blob([formattedText], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `xdsec-sso-recovery-codes${username ? `-${username}` : ""}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div className="rounded-[12px] border border-hair bg-surface p-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          {codes.map((code) => (
            <div
              key={code}
              className="border-b border-hair/70 py-1.5 font-mono text-[14px] tracking-[0.04em] text-ink select-all"
            >
              {code}
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-hair pt-3.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hair px-3.5 py-2 text-[14px] text-ink-2 transition-colors hover:border-hair-strong hover:text-ink"
          >
            {copied ? (
              <Check size={14} className="text-pine" />
            ) : (
              <Copy size={14} />
            )}
            <span>{copied ? "已复制全部恢复码" : "复制恢复码"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-hair px-3.5 py-2 text-[14px] text-ink-2 transition-colors hover:border-hair-strong hover:text-ink"
          >
            <Download size={14} />
            <span>下载 .txt 备份</span>
          </button>
        </div>
      </div>

      {requireAcknowledgement && onAcknowledgedChange ? (
        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-[14px] leading-6 text-ink-2 select-none hover:text-ink">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => onAcknowledgedChange(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-petrol"
          />
          <span>我已妥善保存恢复码，知晓关闭此页面后将无法再次查看明文</span>
        </label>
      ) : null}
    </div>
  );
}
