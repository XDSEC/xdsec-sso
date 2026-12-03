import { Link } from "react-router";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

/**
 * 左上角网站品牌标识：仅展示信安协会徽章 logo_used.png + XDSEC 统一登录系统，无英文小字副标
 */
export function BrandMark({
  to = "/login",
  compact = false,
  className,
}: BrandMarkProps) {
  return (
    <Link
      to={to}
      className={cn(
        "group inline-flex items-center gap-3 text-ink no-underline transition-opacity duration-300 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-petrol",
        className,
      )}
    >
      <img
        src="/brand/logo_used.png"
        alt="XDSEC 西安电子科技大学信息安全协会徽章"
        width={compact ? 32 : 36}
        height={compact ? 32 : 36}
        className={cn(
          "xdsec-seal shrink-0 select-none object-contain group-hover:scale-[1.03]",
          compact ? "h-8 w-8" : "h-9 w-9",
        )}
      />
      <span className="flex items-baseline gap-1.5 leading-none">
        <span
          className={cn(
            "font-en font-medium tracking-[0.03em] text-ink",
            compact ? "text-[15px]" : "text-[16px]",
          )}
        >
          XDSEC
        </span>
        <span
          className={cn(
            "font-normal tracking-[0.03em] text-ink",
            compact ? "text-[14.5px]" : "text-[15.5px]",
          )}
        >
          统一登录系统
        </span>
      </span>
    </Link>
  );
}
