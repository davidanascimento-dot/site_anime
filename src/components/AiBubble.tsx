import { useState, useRef, useEffect, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { aiChat } from "@/lib/use-ai-chat";
import { SUGGESTIONS } from "@/lib/ai-config";
import { X, Send, Trash2 } from "lucide-react";

// Tomate verde — mascote do assistente IA
const GreenTomatoIcon = ({ className = "h-7 w-7" }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    {/* Corpo do tomate verde */}
    <ellipse cx="32" cy="37" rx="22" ry="20" fill="#4ade80" />
    <ellipse cx="32" cy="37" rx="22" ry="20" fill="url(#tomatoShade)" />
    {/* Folhas/ramo */}
    <path
      d="M32 17c-2-5-8-7-12-7 3 3 4 6 6 8-4-1-9 0-13 2 5 0 9 2 12 4 2-3 4-5 7-7z"
      fill="#16a34a"
    />
    <path
      d="M32 17c2-5 8-7 12-7-3 3-4 6-6 8 4-1 9 0 13 2-5 0-9 2-12 4-2-3-4-5-7-7z"
      fill="#22c55e"
    />
    <path d="M32 14c0-4 1-7 3-9-1 4-1 7-1 10z" fill="#15803d" />
    {/* Rostinho */}
    <circle cx="24" cy="36" r="2.2" fill="#14532d" />
    <circle cx="40" cy="36" r="2.2" fill="#14532d" />
    <path
      d="M25 44c2 3 5 4 7 4s5-1 7-4"
      stroke="#14532d"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <defs>
      <radialGradient id="tomatoShade" cx="0.35" cy="0.3" r="0.9">
        <stop offset="0%" stopColor="#86efac" stopOpacity="0.9" />
        <stop offset="55%" stopColor="#4ade80" stopOpacity="0" />
        <stop offset="100%" stopColor="#166534" stopOpacity="0.35" />
      </radialGradient>
    </defs>
  </svg>
);

interface AiBubbleProps {
  /** Manga atual em foco (opcional - para contexto na pergunta) */
  mangaId?: string;
  /** Capítulo atual em foco (opcional) */
  chapterId?: string;
}

type ChatMessage = { role: "user" | "assistant"; content: string };

/**
 * Bolha flutuante de IA com tema "tomate verde".
 * Fixa no canto inferior direito; abre um chat interativo.
 */
export function AiBubble({ mangaId, chapterId }: AiBubbleProps) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<ChatMessage[]>([]);
  const [texto, setTexto] = useState("");
  const [digitando, setDigitando] = useState(false);
  const [modeloAtual, setModeloAtual] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);

  const fetchAi = useServerFn(aiChat);

  useEffect(() => {
    if (aberto) inputRef.current?.focus();
  }, [aberto]);

  // Rola a conversa para a última mensagem
  useEffect(() => {
    const el = listaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensagens, digitando]);

  const enviarMensagem = useCallback(
    async (conteudo: string) => {
      const limpo = conteudo.trim();
      if (!limpo || digitando) return;

      const historico = mensagens.map((m) => ({ role: m.role, content: m.content }));
      setMensagens((antes) => [...antes, { role: "user", content: limpo }]);
      setTexto("");
      setDigitando(true);
      setErro(null);

      try {
        const response = await fetchAi({
          data: {
            mensagem: limpo,
            historico,
            contexto: { mangaId, chapterId },
          },
        });

        if (response.sucesso && response.resposta) {
          setMensagens((antes) => [
            ...antes,
            { role: "assistant", content: response.resposta as string },
          ]);
          if (response.modelo) setModeloAtual(response.modelo);
        } else {
          setErro(response.erro || "Não foi possível obter resposta da IA.");
        }
      } catch (e) {
        setErro(
          e instanceof Error && e.message
            ? `Falha ao falar com a IA: ${e.message}`
            : "Falha ao conectar com o servidor de IA. Tente novamente.",
        );
      } finally {
        setDigitando(false);
      }
    },
    [chapterId, digitando, fetchAi, mangaId, mensagens],
  );

  function limparConversa() {
    setMensagens([]);
    setModeloAtual(null);
    setErro(null);
  }

  // ---------------------------------------------------------------------
  // Botão fechado: tomate verde flutuante
  // ---------------------------------------------------------------------
  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label="Abrir assistente de IA"
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-green-400 to-green-600 shadow-[0_8px_30px_rgba(34,197,94,0.45)] ring-2 ring-green-300/40 transition hover:scale-105 active:scale-95"
      >
        <GreenTomatoIcon className="h-9 w-9" />
        <span className="absolute -top-1 -right-1 flex h-4 w-4">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-300 opacity-60" />
          <span className="relative inline-flex h-4 w-4 rounded-full bg-green-400" />
        </span>
      </button>
    );
  }

  // ---------------------------------------------------------------------
  // Painel aberto: chat interativo
  // ---------------------------------------------------------------------
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Assistente de IA"
      className="fixed bottom-5 right-5 z-50 flex max-h-[75vh] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-green-400/20 bg-background/95 shadow-2xl shadow-green-500/10 backdrop-blur-xl"
    >
      {/* Cabeçalho */}
      <div className="flex items-center gap-3 border-b border-green-400/15 bg-gradient-to-r from-green-500/15 to-emerald-500/5 px-4 py-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green-500/20 ring-1 ring-green-400/30">
          <GreenTomatoIcon className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-foreground">Tomate IA</h2>
          <p className="truncate text-[11px] text-muted-foreground">
            Assistente de mangás
            {modeloAtual ? ` · ${modeloAtual}` : ""}
          </p>
        </div>
        {mensagens.length > 0 && (
          <button
            type="button"
            onClick={limparConversa}
            aria-label="Limpar conversa"
            className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setAberto(false)}
          aria-label="Fechar assistente"
          className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Conversa */}
      <div ref={listaRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {mensagens.length === 0 && !digitando && (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <GreenTomatoIcon className="h-12 w-12 opacity-90" />
            <p className="text-sm font-semibold text-foreground">Olá! Eu sou o Tomate IA.</p>
            <p className="max-w-[240px] text-xs text-muted-foreground">
              Pergunte sobre mangás, capítulos ou peça recomendações.
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviarMensagem(s)}
                  className="rounded-full border border-green-400/25 bg-green-500/10 px-3 py-1.5 text-[11px] font-medium text-green-300 transition hover:bg-green-500/20"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {mensagens.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-snug ${
                msg.role === "user"
                  ? "rounded-br-sm bg-green-600 text-white"
                  : "rounded-bl-sm bg-white/[0.06] text-foreground ring-1 ring-white/5"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.content}</p>
            </div>
          </div>
        ))}

        {digitando && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-white/[0.06] px-3 py-2.5 ring-1 ring-white/5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400" />
            </div>
          </div>
        )}

        {erro && (
          <div className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {erro}
          </div>
        )}
      </div>

      {/* Campo de digitação */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviarMensagem(texto);
        }}
        className="flex items-end gap-2 border-t border-green-400/15 bg-background/80 p-3"
      >
        <input
          ref={inputRef}
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Digite sua mensagem..."
          aria-label="Digite sua mensagem"
          autoComplete="off"
          maxLength={2000}
          className="min-w-0 flex-1 rounded-2xl border border-green-400/20 bg-white/5 px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-green-400/60 focus:ring-2 focus:ring-green-400/25"
        />
        <button
          type="submit"
          disabled={!texto.trim() || digitando}
          aria-label="Enviar mensagem"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green-500 text-white transition hover:bg-green-400 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
