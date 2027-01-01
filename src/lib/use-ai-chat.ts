import { createServerFn } from "@tanstack/react-start";
import {
  FAILOVER_TARGETS,
  SYSTEM_PROMPT,
  type AiProviderName,
  type FailoverTarget,
} from "./ai-config";

type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

type Secrets = {
  nvidia?: string;
  openrouter?: string;
  google?: string;
  cloudflareAccountId?: string;
  cloudflareKey?: string;
};

function env(name: string): string | undefined {
  return typeof process !== "undefined" ? process.env[name] : undefined;
}

/**
 * Carrega as chaves dos provedores.
 * 1) Variáveis de ambiente (produção / Vercel).
 * 2) Arquivos locais do failover (~/.config/opencode), quando o site roda
 *    na máquina que tem o OpenCode configurado.
 * As chaves ficam sempre no servidor — nunca são enviadas ao navegador.
 */
async function loadSecrets(): Promise<Secrets> {
  const secrets: Secrets = {
    nvidia: env("NVIDIA_API_KEY"),
    openrouter: env("OPENROUTER_API_KEY"),
    google: env("GOOGLE_API_KEY") ?? env("GEMINI_API_KEY"),
    cloudflareAccountId: env("CLOUDFLARE_ACCOUNT_ID"),
    cloudflareKey: env("CLOUDFLARE_API_KEY"),
  };

  try {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const dir = path.join(os.homedir(), ".config", "opencode");

    const keysPath = path.join(dir, "failover-keys.json");
    if (fs.existsSync(keysPath)) {
      const keys = JSON.parse(fs.readFileSync(keysPath, "utf8")) as {
        nvidia?: { key?: string };
        google?: { key?: string };
      };
      secrets.nvidia ||= keys.nvidia?.key;
      secrets.google ||= keys.google?.key;
    }

    const cfgPath = path.join(dir, "opencode.json");
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as {
        providers?: {
          "openrouter-free"?: { settings?: { apiKey?: string } };
          cloudflare?: { settings?: { accountId?: string; apiKey?: string } };
        };
      };
      secrets.openrouter ||= cfg.providers?.["openrouter-free"]?.settings?.apiKey;
      secrets.cloudflareAccountId ||= cfg.providers?.cloudflare?.settings?.accountId;
      secrets.cloudflareKey ||= cfg.providers?.cloudflare?.settings?.apiKey;
    }
  } catch {
    // Sem arquivos locais (ex.: Vercel): segue só com variáveis de ambiente.
  }

  return secrets;
}

/**
 * Descobre a URL do gateway local de failover, se estiver disponível.
 * O gateway sobe em 127.0.0.1:<porta aleatória> e grava a porta em
 * ~/.config/opencode/failover-status.json.
 */
async function findLocalGatewayUrl(): Promise<string | null> {
  const configured = env("FAILOVER_GATEWAY_URL");
  if (configured) return configured.replace(/\/$/, "");

  // Na Vercel (ou outro host remoto) não existe gateway local.
  if (env("VERCEL") || env("AWS_LAMBDA_FUNCTION_NAME") || env("NETLIFY")) return null;

  try {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const statusPath = path.join(os.homedir(), ".config", "opencode", "failover-status.json");
    if (!fs.existsSync(statusPath)) return null;
    const status = JSON.parse(fs.readFileSync(statusPath, "utf8")) as { port?: number };
    const port = Number(status?.port);
    if (!Number.isFinite(port) || port <= 0) return null;
    return `http://127.0.0.1:${port}`;
  } catch {
    return null;
  }
}

/**
 * Usa o gateway local de failover (OpenAI-compatible) — ele já aplica a
 * cadeia "auto" com circuit breaker e cooldown entre os modelos grátis.
 */
async function callGateway(
  baseUrl: string,
  messages: AiMessage[],
): Promise<{ resposta: string; modelo: string } | null> {
  try {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: "auto",
        stream: false,
        temperature: 0.7,
        max_tokens: 1024,
        messages,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return null;

    const targetId = res.headers.get("x-failover-target") ?? "";
    const target = FAILOVER_TARGETS.find((t) => t.id === targetId);
    return { resposta: text.trim(), modelo: target?.label ?? "Failover Auto" };
  } catch {
    return null;
  }
}

function providerRequest(
  provider: AiProviderName,
  secrets: Secrets,
): { url: string; headers: Record<string, string> } | null {
  if (provider === "nvidia") {
    if (!secrets.nvidia) return null;
    return {
      url: "https://integrate.api.nvidia.com/v1/chat/completions",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secrets.nvidia}`,
      },
    };
  }
  if (provider === "openrouter") {
    if (!secrets.openrouter) return null;
    return {
      url: "https://openrouter.ai/api/v1/chat/completions",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secrets.openrouter}`,
        "HTTP-Referer": "https://mangahub.local",
        "X-Title": "Tomato IA",
      },
    };
  }
  if (provider === "google") {
    if (!secrets.google) return null;
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secrets.google}`,
      },
    };
  }
  if (provider === "cloudflare") {
    if (!secrets.cloudflareAccountId || !secrets.cloudflareKey) return null;
    return {
      url: `https://api.cloudflare.com/client/v4/accounts/${secrets.cloudflareAccountId}/ai/v1/chat/completions`,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secrets.cloudflareKey}`,
      },
    };
  }
  return null;
}

async function callTarget(
  target: FailoverTarget,
  secrets: Secrets,
  messages: AiMessage[],
): Promise<string | null> {
  const request = providerRequest(target.provider, secrets);
  if (!request) return null;

  try {
    const res = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify({
        model: target.model,
        stream: false,
        temperature: 0.7,
        max_tokens: 1024,
        messages,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: unknown;
    };
    if (json?.error) return null;
    const text = json?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Failover direto nos provedores (mesma cadeia "auto" do plugin local).
 * Usado quando o gateway local não está disponível (ex.: na Vercel).
 */
async function callDirectFailover(
  messages: AiMessage[],
  secrets: Secrets,
): Promise<{ resposta: string; modelo: string } | null> {
  for (const target of FAILOVER_TARGETS) {
    const resposta = await callTarget(target, secrets, messages);
    if (resposta) return { resposta, modelo: target.label };
  }
  return null;
}

function buildMessages(
  mensagem: string,
  historico: ChatTurn[],
  contexto: { mangaId: string; chapterId: string },
): AiMessage[] {
  let system = SYSTEM_PROMPT;
  if (contexto.mangaId || contexto.chapterId) {
    const partes: string[] = [];
    if (contexto.mangaId) partes.push(`mangaId=${contexto.mangaId}`);
    if (contexto.chapterId) partes.push(`chapterId=${contexto.chapterId}`);
    system += `\n\nContexto atual do usuário no site: ${partes.join(", ")}. Use isso para personalizar a resposta quando fizer sentido.`;
  }
  return [
    { role: "system", content: system },
    ...historico.map((m) => ({ role: m.role, content: m.content }) as AiMessage),
    { role: "user", content: mensagem },
  ];
}

/**
 * Server function do chat de IA.
 * Ordem: gateway local de failover → failover direto (NVIDIA/OpenRouter/
 * Cloudflare/Google) → resposta de indisponibilidade.
 */
export const aiChat = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      mensagem?: string;
      historico?: Array<{ role?: string; content?: string }>;
      contexto?: { mangaId?: string; chapterId?: string };
    }) => ({
      mensagem: String(input?.mensagem ?? "").trim().slice(0, 2000),
      historico: (Array.isArray(input?.historico) ? input.historico : [])
        .filter(
          (m): m is { role: string; content: string } =>
            !!m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0,
        )
        .slice(-10)
        .map((m) => ({
          role: m.role as ChatTurn["role"],
          content: m.content.slice(0, 2000),
        })),
      contexto: {
        mangaId: typeof input?.contexto?.mangaId === "string" ? input.contexto.mangaId.slice(0, 80) : "",
        chapterId:
          typeof input?.contexto?.chapterId === "string"
            ? input.contexto.chapterId.slice(0, 160)
            : "",
      },
    }),
  )
  .handler(async ({ data }) => {
    if (!data.mensagem) {
      return { sucesso: false as const, erro: "Digite uma mensagem para o Tomate IA." };
    }

    const messages = buildMessages(data.mensagem, data.historico, data.contexto);

    // 1) Gateway local do failover (quando rodando na máquina local)
    const gatewayUrl = await findLocalGatewayUrl();
    if (gatewayUrl) {
      const viaGateway = await callGateway(gatewayUrl, messages);
      if (viaGateway) {
        return {
          sucesso: true as const,
          resposta: viaGateway.resposta,
          modelo: viaGateway.modelo,
        };
      }
    }

    // 2) Failover direto nos provedores configurados
    const secrets = await loadSecrets();
    const direct = await callDirectFailover(messages, secrets);
    if (direct) {
      return {
        sucesso: true as const,
        resposta: direct.resposta,
        modelo: direct.modelo,
      };
    }

    // 3) Nenhum modelo disponível
    return {
      sucesso: false as const,
      erro:
        "Todos os modelos de IA estão indisponíveis no momento (ou sem chaves configuradas). Tente novamente em instantes.",
    };
  });
