/**
 * Configuração dos modelos de IA do Tomate IA.
 *
 * Espelha a cadeia "auto" do failover configurado em ~/.config/opencode
 * (plugins/failover.ts). A ordem abaixo é a ordem de tentativa (fallback):
 * se um provedor falhar ou estiver em cooldown, o próximo da lista assume.
 *
 * As chaves NUNCA ficam no código: são lidas no servidor a partir das
 * variáveis de ambiente (produção/Vercel) ou dos arquivos locais de
 * configuração do failover (~/.config/opencode/failover-keys.json e
 * opencode.json) quando o site roda na máquina local.
 */

export type AiProviderName = "nvidia" | "openrouter" | "google" | "cloudflare";

export type FailoverTarget = {
  id: string;
  provider: AiProviderName;
  /** ID do modelo no provedor (formato OpenAI-compatible). */
  model: string;
  /** Nome amigável exibido no chat. */
  label: string;
};

/** Alvos da cadeia "auto", na ordem de prioridade do failover. */
export const FAILOVER_TARGETS: FailoverTarget[] = [
  {
    id: "nv-ultra",
    provider: "nvidia",
    model: "nvidia/nemotron-3-ultra-550b-a55b",
    label: "NVIDIA Nemotron 3 Ultra 550B",
  },
  {
    id: "or-glm",
    provider: "openrouter",
    model: "z-ai/glm-5.3:free",
    label: "GLM 5.3 (OpenRouter Free)",
  },
  {
    id: "nv-qwen4",
    provider: "nvidia",
    model: "qwen/qwen4-35b-a3b",
    label: "Qwen4 35B-A3B (NVIDIA)",
  },
  {
    id: "nv-super-vl",
    provider: "nvidia",
    model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    label: "NVIDIA Nemotron 3.5 Super VL 120B",
  },
  {
    id: "or-particle",
    provider: "openrouter",
    model: "particle-ai/particle-1:free",
    label: "Particle-1 (OpenRouter Free)",
  },
  {
    id: "or-nemotron-super-vl",
    provider: "openrouter",
    model: "nvidia/nemotron-3.5-super-vl:free",
    label: "Nemotron 3.5 Super VL (OpenRouter Free)",
  },
  {
    id: "cf-oss120b",
    provider: "cloudflare",
    model: "@cf/openai/gpt-oss-120b",
    label: "GPT-OSS 120B (Cloudflare)",
  },
  {
    id: "or-gemma31",
    provider: "openrouter",
    model: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B (OpenRouter Free)",
  },
  {
    id: "gg-gemma31",
    provider: "google",
    model: "gemma-4-31b-it",
    label: "Gemma 4 31B (Google AI Studio)",
  },
  {
    id: "cf-glm47",
    provider: "cloudflare",
    model: "@cf/zai-org/glm-4.7-flash",
    label: "GLM 4.7 Flash (Cloudflare)",
  },
  {
    id: "nv-inkling-small",
    provider: "nvidia",
    model: "thinkingmachines/inkling-2-small",
    label: "Inkling 2 Small (NVIDIA)",
  },
  {
    id: "or-flint",
    provider: "openrouter",
    model: "recursive/flint-v1.1:free",
    label: "Flint 1.1 (OpenRouter Free)",
  },
  {
    id: "cf-qwen38",
    provider: "cloudflare",
    model: "@cf/qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B (Cloudflare)",
  },
  {
    id: "nv-lightning",
    provider: "nvidia",
    model: "nvidia/nemotron-3.5-lightning-30b-a3b",
    label: "NVIDIA Nemotron 3.5 Lightning 30B",
  },
  {
    id: "or-router",
    provider: "openrouter",
    model: "openrouter/free",
    label: "OpenRouter Free Router",
  },
];

export const SYSTEM_PROMPT = `Você é o Tomate IA, o assistente oficial do Tomato, um site de leitura de mangás em português.
Ajude o usuário de forma simpática, direta e concisa (no máximo alguns parágrafos), sempre em português do Brasil.
Você pode:
- recomendar mangás por gênero, humor ou obras parecidas;
- explicar como usar o site (busca, categorias, favoritos, leitor, modos de leitura: Padrão, Direita para esquerda e Webtoon);
- tirar dúvidas sobre mangás, capítulos, scanlations e termos do mundo dos mangás;
- ajudar a entender o que está acontecendo na obra/capítulo atual, quando o contexto for informado.
Se não souber algo específico (como o conteúdo exato de um capítulo que você não leu), seja honesto e ofereça ajuda alternativa.
Não invente links, capítulos ou informações que você não tem certeza.`;

export const SUGGESTIONS = [
  "Recomende um mangá de ação",
  "Como funciona o leitor?",
  "O que é um webtoon?",
];
