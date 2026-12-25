import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  ChatAction,
  DisplayCurrency,
  StudentHunterProfile,
  StudentProfile,
} from "../../core/types";
import { useI18nTheme } from "../i18n";
import { getWorldLanguage } from "../world-languages";

interface ChatCitation {
  label: string;
  url: string;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  citations?: ChatCitation[];
  actions?: ChatAction[];
}

type ChatQuickIntent =
  | "europe_cs_budget"
  | "why_red"
  | "compare_selected"
  | "full_ride_profile";

interface AssistantChatboxProps {
  language: string;
  currency: DisplayCurrency;
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  selectedInstitutionIds: string[];
  onExecuteAction?: (action: ChatAction) => void;
}

export function AssistantChatbox({
  language,
  currency,
  profile,
  hunter,
  selectedInstitutionIds,
  onExecuteAction,
}: AssistantChatboxProps) {
  const { t } = useI18nTheme();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);

  const closeChat = () => {
    setOpen(false);
    window.requestAnimationFrame(() => fabRef.current?.focus());
  };

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, sending]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const sendQuestion = async (rawText: string, intent?: ChatQuickIntent) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          ...(intent ? { intent } : {}),
          language,
          currency,
          profile,
          hunter,
          selectedInstitutionIds,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        citations?: ChatCitation[];
        actions?: ChatAction[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error ?? "Chat request failed");
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: data.reply!,
          citations: Array.isArray(data.citations) ? data.citations : [],
          actions: Array.isArray(data.actions) ? data.actions : [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Could not reach assistant.",
        },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const quickPrompts: Array<{ text: string; intent: ChatQuickIntent }> = [
    { text: t("chat.q1"), intent: "europe_cs_budget" },
    { text: t("chat.q2"), intent: "why_red" },
    { text: t("chat.q3"), intent: "compare_selected" },
    { text: t("chat.q4"), intent: "full_ride_profile" },
  ];
  const actionArrow = getWorldLanguage(language).rtl ? "←" : "→";

  return (
    <div className="chat-widget-root">
      {open && (
        <section
          className="chat-panel"
          role="dialog"
          aria-label={t("chat.title")}
        >
          <header className="chat-panel-header">
            <div className="chat-panel-title-wrap">
              <span className="chat-status-dot" aria-hidden="true" />
              <div>
                <h2 className="chat-panel-title">{t("chat.title")}</h2>
                <p className="chat-panel-subtitle">{t("chat.subtitle")}</p>
              </div>
            </div>
            <button
              type="button"
              className="chat-close-btn"
              aria-label={t("chat.close")}
              onClick={closeChat}
            >
              ×
            </button>
          </header>

          <div ref={scrollRef} className="chat-messages" role="log" aria-live="polite">
            <div className="chat-bubble chat-bubble-assistant">
              <p className="chat-bubble-text">{t("chat.welcome")}</p>
            </div>

            {messages.length === 0 && (
              <div className="chat-quick-prompts">
                {quickPrompts.map((q) => (
                  <button
                    key={q.intent}
                    type="button"
                    className="chat-quick-chip"
                    onClick={() => void sendQuestion(q.text, q.intent)}
                  >
                    {q.text}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.role === "user" ? "chat-bubble-user" : "chat-bubble-assistant"}`}
              >
                <div className="chat-bubble-text">
                  {msg.text.split("\n").map((line, i) => (
                    <p key={i} className="chat-line">
                      {line.replace(/\*\*/g, "")}
                    </p>
                  ))}
                </div>
                {msg.actions && msg.actions.length > 0 && onExecuteAction && (
                  <div className="chat-actions-row">
                    {msg.actions.map((action, aIdx) => (
                      <button
                        key={`${msg.id}-act-${aIdx}`}
                        type="button"
                        className="chat-action-chip"
                        onClick={() => {
                          onExecuteAction(action);
                          if (typeof window !== "undefined" && window.innerWidth <= 900) {
                            closeChat();
                          }
                        }}
                      >
                        {action.label} {actionArrow}
                      </button>
                    ))}
                  </div>
                )}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="chat-citations">
                    <span className="chat-citations-label">{t("chat.sourcesLabel")}</span>
                    <div className="chat-citation-list">
                      {msg.citations.map((c) => (
                        <a
                          key={c.url}
                          href={c.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="chat-citation-link"
                        >
                          {c.label} ↗
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="chat-bubble chat-bubble-assistant chat-thinking">
                {t("chat.thinking")}
              </div>
            )}
          </div>

          <form className="chat-input-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="chat-input"
              maxLength={1000}
              aria-label={t("chat.placeholder")}
              placeholder={t("chat.placeholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
            />
            <button
              type="submit"
              className="btn chat-send-btn"
              disabled={sending || input.trim().length === 0}
            >
              {t("chat.send")}
            </button>
          </form>
        </section>
      )}

      <button
        ref={fabRef}
        type="button"
        className={`chat-fab ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-label={open ? t("chat.close") : t("chat.openBtn")}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          viewBox="0 0 24 24"
          width="19"
          height="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
        <span>{t("chat.openBtn")}</span>
      </button>
    </div>
  );
}
