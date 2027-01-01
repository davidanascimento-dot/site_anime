/**
 * Configuração de modelos de IA com fallback e failover.
 * Ordem de prioridade: Primary -> Secondary -> Tertiary -> Local
 *
 * Cada modelo tem:
 * - id: identificador único
 * - nome: nome para exibição
 * - endpoint: URL da API
 * - chave: chave de API (será injetada via ambiente)
 * - timeoutMs: tempo máximo de espera
 * - fallbackPara: quais modelos tentar em caso de erro
 * - ativo: se o modelo está disponível
 */

export type AiModelId = "primary" | "secondary" | "tertiary" | "local";

export interface AiModel {
  id: AiModelId;
  nome: string;
  endpoint: string;
  chave?: string;
  timeoutMs: number;
  fallbackPara: AiModelId[];
  ativo: boolean;
}

// Modelos configurados em ordem de preferência
export const AI_MODELS: Record<AiModelId, AiModel> = {
  primary: {
    id: "primary",
    nome: "Claude 3.5 Sonnet",
    endpoint: "https://api.anthropic.com/v1/messages",
    timeoutMs: 15000,
    fallbackPara: ["secondary", "tertiary"],
    ativo: true,
  },
  secondary: {
    id: "secondary",
    nome: "GPT-4o",
    endpoint: "https://api.openai.com/v1/chat/completions",
    timeoutMs: 15000,
    fallbackPara: ["tertiary"],
    ativo: true,
  },
  tertiary: {
    id: "tertiary",
    nome: "Gemini 1.5 Flash",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
    timeoutMs: 15000,
    fallbackPara: [],
    ativo: true,
  },
  local: {
    id: "local",
    nome: "Resposta Local",
    endpoint: "",
    timeoutMs: 0,
    fallbackPara: [],
    ativo: true,
  },
};

/**
 * Verifica se um modelo está disponível (tem chave de API configurada)
 */
export function isModelAvailable(modelId: AiModelId): boolean {
  const model = AI_MODELS[modelId];
  if (!model) return false;
  // Modelo local sempre está disponível
  if (model.id === "local") return true;
  // Modelos remotos precisam de chave de API
  return !!model.chave;
}

/**
 * Todos os modelos ativos em ordem de prioridade
 */
export const ACTIVE_MODELS: AiModelId[] = [
  "primary",
  "secondary",
  "tertiary",
  "local",
];