import { sanitizeReturnTo } from "./return-to";

export interface ReturnToTargetInfo {
  /** 面向用户展示的目标业务系统名称（如“XDSEC 社区论坛”） */
  appName: string;
  /** 经安全校验后的同源回跳路径；不合法或缺失时为 null */
  safePath: string | null;
}

const KNOWN_OIDC_CLIENTS: Record<string, string> = {
  flarum: "XDSEC 社区论坛",
  wiki: "XDSEC 知识库",
  ctf: "XDSEC CTF 平台",
  gzctf: "XDSEC CTF 平台",
  git: "XDSEC 代码托管平台",
};

/**
 * 根据合法化后的 returnTo 路径解析回跳业务系统的可读名称，
 * 供登录完成对勾后的“正在将您重定向回 xxx”展示。
 */
export function resolveReturnToTarget(
  rawReturnTo: string | null | undefined,
): ReturnToTargetInfo {
  const safePath = sanitizeReturnTo(rawReturnTo);
  if (!safePath) {
    return {
      appName: "XDSEC 业务系统",
      safePath: null,
    };
  }

  try {
    const parsed = new URL(safePath, "https://account.xdsec.org");

    if (
      parsed.pathname === "/authorize" ||
      parsed.pathname.startsWith("/authorize/")
    ) {
      const clientId = parsed.searchParams
        .get("client_id")
        ?.trim()
        .toLowerCase();
      if (clientId) {
        return {
          appName: KNOWN_OIDC_CLIENTS[clientId] ?? clientId,
          safePath,
        };
      }
      return {
        appName: "授权应用",
        safePath,
      };
    }

    if (parsed.pathname.startsWith("/api/v1/legacy/weekly")) {
      return {
        appName: "XDSEC 周报系统",
        safePath,
      };
    }
  } catch {
    // 解析兜底
  }

  return {
    appName: "XDSEC 业务系统",
    safePath,
  };
}
