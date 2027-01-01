import { createServerFn } from "@tanstack/react-start";
import { AiModelId, AiModel, AI_MODELS, isModelAvailable, ACTIVE_MODELS } from "./ai-config";

type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type AiResponse = {
  sucesso: boolean;
  resposta?: string;
  modeloUsado?: AiModelId;
  erro?: string;
};

/**
 * Envia uma mensagem para o modelo de IA com fallback automático.
 * Tenta os modelos em ordem até obter uma resposta ou esgotar todas as opções.
 */
async function enviarComFallback(
  mensagem: string,
  historico: AiMessage[] = [],
  modelos: AiModelId[] = ACTIVE_MODELS,
): Promise<AiResponse> {
  const sistema: AiMessage = {
    role: "system",
    content: "Você é um assistente útil para um aplicativo de leitura de mangás. Ajude os usuários a encontrar mangás, capítulos, dar recomendações e responder perguntas sobre o que estão lendo. Seja conciso e útil.",
  };

  const todasMensagens = [sistema, ...historico, { role: "user", content: mensagem }];

  // Tenta cada modelo na ordem
  for (let i = 0; i < modelos.length; i++) {
    const modelId = modelos[i];
    const model = AI_MODELS[modelId];

    if (!model || !model.ativo) continue;

    try {
      const response = await fetchModel(modelId, model, todasMensagens);
      if (response.ok && response.resposta) {
        return {
          sucesso: true,
          resposta: response.resposta,
          modeloUsado: modelId,
        };
      }
    } catch (error) {
      // Continuar para o próximo modelo no fallback
      console.warn(`Modelo ${modelId} falhou, tentando próximo...`, error);
    }
  }

  // Se nenhum modelo remoto funcionou, tente resposta local
  return {
    sucesso: false,
    erro: "Não foi possível obter uma resposta da IA. Todos os modelos estão indisporos.",
    modeloUsado: "local",
  };
}

/**
 * Faz a chamada para um modelo específico usando a API correta.
 */
async function fetchModel(
  modelId: AiModelId,
  model: AiModel,
  mensagens: AiMessage[],
): Promise<{ ok: boolean; resposta?: string }> {
  switch (modelId) {
    case "primary": {
      const apiKey = model.chave;
      if (!apiKey) throw new Error("Chave API não configurada para modelo primary");

      const response = await fetch(model.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 1000,
          temperature: 0.7,
          messages: mensagens.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
        timeout: model.timeoutMs,
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
      }

      const data = await response.json();
      const texto = data?.content?.[0]?.text;
      return { ok: true, resposta: texto };
    }

    case "secondary": {
      const apiKey = model.chave;
      if (!apiKey) throw new Error("Chave API não configurada para modelo secondary");

      const response = await fetch(model.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: mensagens.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          temperature: 0.7,
        }),
        timeout: model.timeoutMs,
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
      }

      const data = await response.json();
      const texto = data?.choices?.[0]?.message?.content;
      return { ok: true, resposta: texto };
    }

    case "tertiary": {
      const apiKey = model.chave;
      if (!apiKey) throw new Error("Chave API não configurada para modelo tertiary");

      const endpoint = `${model.endpoint}?key=${apiKey}`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: mensagens.map((m) => ({
            role: m.role === "assistant" ? "model" : m.role,
            parts: [{ text: m.content }],
          })),
        }),
        timeout: model.timeoutMs,
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
      }

      const data = await response.json();
      const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return { ok: true, resposta: texto };
    }

    case "local": {
      // Simula uma resposta local baseada no contexto
      return {
        ok: true,
        resposta: "Esta é uma resposta local simulada. Para usar modelos reais, configure as chaves de API nas configurações.",
      };
    }

    default:
      throw new Error(`Modelo desconhecido: ${modelId}`);
  }
}

/**
 * Hook server-side para consultas de IA com fallback automático.
 */
export const aiChat = createServerFn({ method: "POST" })
  .handler(async ({ data }: { mensagem: string }) => {
    const { sucesso, resposta, modeloUsado, erro } = await enviarComFallback(
      data.mensagem,
      data.historico,
    );

    if (sucesso) {
      return { sucesso: true, resposta, modelo: modeloUsado };
    }
    return { sucesso: false, erro };
  });