import { useState, useRef, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { aiChat } from "@/lib/use-ai-chat";

// Ícone do bubble - usar um símbolo de mensagem/bola
const BubbleIcon = () => {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" />
      <line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  );
};

interface AiBubbleProps {
  /** Manga atual em foco (opcional - para contexto na pergunta) */
  mangaId?: string;
  /** Capítulo atual em foco (opcional) */
  chapterId?: string;
}

/**
 * Flutuante bubble de IA que fica fixo no canto inferior direito.
 * Quando clicado, abre um diálogo de chat com o assistente de IA.
 */
export function AiBubble({ mangaId, chapterId }: AiBubbleProps) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<Array<{ role: string; content: string }>>([]);
  const [digitando, setDigitando] = useState(false);
  const [modeloAtual, setModeloAtual] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const fetchAi = useServerFn(aiChat);

  // Focar no input quando o bubble abrir
  useEffect(() => {
    if (aberto && bubbleRef.current) {
      const input = bubbleRef.current.querySelector("input") as HTMLInputElement;
      if (input) {
        input.focus();
      }
    }
  }, [aberto]);

  const enviarMensagem = async (conteudo: string) => {
    if (!conteudo.trim()) return;

    // Adicionar mensagem do usuário
    setMensagens((antes) => [...antes, { role: "user", content: conteudo }]);
    setDigitando(true);
    setErro(null);

    const response = await fetchAi({ mensagem: conteudo });

    setDigitando(false);

    if (response.sucesso && response.resposta) {
      setMensagens((antes) => [...antes, { role: "assistant", content: response.resposta }]);
      setModeloAtual(response.modelo);
    } else {
      setErro(response.erro || "Erro desconhecido ao obter resposta da IA");
    }
  };

  const limparConversa = () => {
    setMensagens([]);
    setModeloAtual(null);
    setErro(null);
  };

  if (!aberto) {
    return (
      <div
        ref={bubbleRef}
        className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-2 pointer-events-auto"
        aria-label="Assistente de IA"
      >
        <button
          onClick={() => setAberto(true)}
          className="relative rounded-full bg-primary p-2 hover:bg-primary/90 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-background"
          aria-expanded="false"
        >
          <BubbleIcon className="h-5 w-5 text-primary" />
          <span className="sr-only">Assistente de IA</span>
        </button>
        <span className="text-[10px] text-muted-foreground opacity-80">
          IA
        </span>
      </div>
    );
  }

  // Bubble aberto - mostrar diálogo de chat
  return (
    <div
      ref={bubbleRef}
      className="fixed bottom-6 right-6 z-50 w-[340px] max-w-full flex flex-col bg-background border-t border-white/5 backdrop-blur-xl shadow-2xl pointer-events-auto"
      aria-modal="true"
      aria-label="Dialogo de assistente de IA"
    >
      <div className="flex items-center justify-between p-4 border-b border-white/5 bg-background/90">
        <h2 className="text-xl font-semibold text-foreground">Assistente IA</h2>
        <button
          onClick={() => setAberto(false)}
          className="p-1 rounded-full hover:bg-white/10 transition-colors"
          aria-label="Fechar assistente"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <line x1="18" y1="6" x2="24" y2="12" />
            <line x1="24" y1="6" x2="18" y2="12" />
          </svg>
        </button>
      </div>

      <div
        className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-rounded-md"
      >
        {mensagens.map((msg, idx) => (
          <div
            key={idx}
            className={`px-2 py-1.5 rounded text-sm ${
              msg.role === "user"
                ? "self-end bg-primary/20 text-primary"
                : "self-start bg-white/5 text-foreground"
            }`}
          >
            <div className="flex gap-2">
              <span className="text-xs font-medium opacity-70">
                {msg.role === "user" ? "Você" : "IA"}
              </span>
              {digitando && msg.role === "assistant" && idx === mensagens.length - 1 && (
                <div className="h-2 w-1/2 rounded-full bg-muted animate-bounce" />
              )}
            </div>
            <p className="break-words whitespace-pre-wrap max-w-full">{msg.content}</p>
          </div>
        ))}

        {digitando && mensagens.some((m) => m.role === "user") && (
          <div className="p-2 text-xs text-muted-foreground">
            <span className="animate-bounce">IA está pensando...</span>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/5 bg-background/90">
        <div className="flex gap-2">
          <input
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const input = e.target as HTMLInputElement;
                enviarMensagem(input.value);
                input.value = "";
              }
            }}
            value=""
            placeholder="Digite sua pergunta sobre o mangá..."
            className="flex-1 rounded-border px-3 py-2 bg-white/5 border border-white/10 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            aria-label="Digite sua mensagem"
          />
          <button
            onClick={() => {
              const input = bubbleRef.current?.querySelector("input") as HTMLInputElement;
              if (input && input.value) {
                enviarMensagem(input.value);
                input.value = "";
              }
            }}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 transition-colors"
            disabled={digitando}
          >
            Enviar
          </button>
        </div>
      </div>

      {erro && (
        <div className="p-3 rounded-xl bg-red-100 text-red-800 text-sm mt-2">
          {erro}
        </div>
      )}

      {modeloAtual && (
        <p className="p-2 text-xs text-muted-foreground mt-1">
          Resposta usando: {modeloAtual === "primary" ? "Claude 3.5 Sonnet" : modeloAtual === "secondary" ? "GPT-4o" : "Gemini 1.5 Flash"}
        </p>
      )}
    </div>
  );
}