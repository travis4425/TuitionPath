import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type {
  ChatAction,
  CollegeOption,
  CopilotCard,
  CopilotFollowUpChip,
  CopilotMode,
  CopilotWorkflowId,
  CopilotWorkflowState,
  DisplayCurrency,
  StudentHunterProfile,
  StudentProfile,
  WhatIfParams,
} from "../../core/types";
import { useI18nTheme, type TKey } from "../i18n";
import { getWorldLanguage } from "../world-languages";

const CopilotCardRenderer = lazy(() =>
  import("./CopilotCardRenderer").then((m) => ({ default: m.CopilotCardRenderer })),
);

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
  cards?: CopilotCard[];
  followUpChips?: CopilotFollowUpChip[];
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
  activePage?: "tuition" | "scholarships" | "simulator";
  options?: CollegeOption[];
  whatIf?: WhatIfParams;
  onExecuteAction?: (action: ChatAction) => void;
}

const THREAD_STORAGE_KEY = "uniatlas_copilot_thread_v2";
const MAX_STORED_TURNS = 30;

interface StoredThread {
  messages: ChatMessage[];
  workflowState: CopilotWorkflowState | null;
}

function loadStoredThread(): StoredThread {
  if (typeof window === "undefined") return { messages: [], workflowState: null };
  try {
    const raw = window.localStorage.getItem(THREAD_STORAGE_KEY);
    if (!raw) return { messages: [], workflowState: null };
    const parsed = JSON.parse(raw) as Partial<StoredThread>;
    const msgs = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter(
            (m): m is ChatMessage =>
              Boolean(m) &&
              typeof m.id === "string" &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.text === "string",
          )
          .slice(-MAX_STORED_TURNS)
      : [];
    const ws =
      parsed.workflowState && typeof parsed.workflowState === "object"
        ? parsed.workflowState
        : null;
    return { messages: msgs, workflowState: ws };
  } catch {
    return { messages: [], workflowState: null };
  }
}

export function AssistantChatbox({
  language,
  currency,
  profile,
  hunter,
  selectedInstitutionIds,
  activePage = "tuition",
  options = [],
  whatIf,
  onExecuteAction,
}: AssistantChatboxProps) {
  const { t } = useI18nTheme();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [copilotMode, setCopilotMode] = useState<CopilotMode>("verified_offline");
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredThread().messages);
  const [workflowState, setWorkflowState] = useState<CopilotWorkflowState | null>(
    () => loadStoredThread().workflowState,
  );
  const capsFetchedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);

  const closeChat = useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => fabRef.current?.focus());
  }, []);

  // Persist last 30 turns & active workflow state
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: StoredThread = {
        messages: messages.slice(-MAX_STORED_TURNS),
        workflowState,
      };
      window.localStorage.setItem(THREAD_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, workflowState]);

  // Global Ctrl/Cmd+K shortcut to open & expand Copilot drawer
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) {
            setExpanded(true);
            return true;
          }
          return false;
        });
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  // Fetch capabilities once when opened
  useEffect(() => {
    if (!open || capsFetchedRef.current) return;
    capsFetchedRef.current = true;
    fetch("/api/chat/capabilities")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { mode?: CopilotMode } | null) => {
        if (data?.mode === "hybrid_llm" || data?.mode === "verified_offline") {
          setCopilotMode(data.mode);
        }
      })
      .catch(() => {
        setCopilotMode("verified_offline");
      });
  }, [open]);

  useEffect(() => {
    if (open && scrollRef.current) {
      if (messages.length === 0 && !sending) {
        scrollRef.current.scrollTop = 0;
      } else {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    }
  }, [open, expanded, messages, sending]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeChat();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeChat]);

  const sendQuestion = async (
    rawText: string,
    opts?: { intent?: ChatQuickIntent; workflowId?: CopilotWorkflowId; resetWorkflow?: boolean },
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg]
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 300) }));

    setMessages((prev) => [...prev, userMsg].slice(-MAX_STORED_TURNS));
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          ...(opts?.intent ? { intent: opts.intent } : {}),
          ...(opts?.workflowId ? { workflowId: opts.workflowId } : {}),
          workflowState: opts?.resetWorkflow ? null : workflowState,
          history: nextHistory,
          activePage,
          language,
          currency,
          profile,
          hunter,
          selectedInstitutionIds,
          options: options.slice(0, 5),
          whatIf,
        }),
      });
      const data = (await res.json()) as {
        mode?: CopilotMode;
        reply?: string;
        citations?: ChatCitation[];
        actions?: ChatAction[];
        cards?: CopilotCard[];
        followUpChips?: CopilotFollowUpChip[];
        workflowState?: CopilotWorkflowState | null;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error ?? "Chat request failed");
      }
      if (data.mode === "hybrid_llm" || data.mode === "verified_offline") {
        setCopilotMode(data.mode);
      }
      setWorkflowState(data.workflowState ?? null);
      setMessages((prev) =>
        [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant" as const,
            text: data.reply!,
            citations: Array.isArray(data.citations) ? data.citations : [],
            actions: Array.isArray(data.actions) ? data.actions : [],
            cards: Array.isArray(data.cards) ? data.cards : [],
            followUpChips: Array.isArray(data.followUpChips) ? data.followUpChips : [],
          },
        ].slice(-MAX_STORED_TURNS),
      );
    } catch (err) {
      setMessages((prev) =>
        [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: "assistant" as const,
            text: err instanceof Error ? err.message : "Could not reach assistant.",
          },
        ].slice(-MAX_STORED_TURNS),
      );
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const triggerWorkflow = (wfId: CopilotWorkflowId, label: string) => {
    setExpanded(true);
    void sendQuestion(label, { workflowId: wfId, resetWorkflow: true });
  };

  const handleActionClick = (action: ChatAction) => {
    if (action.type === "start_workflow") {
      triggerWorkflow(action.workflowId, action.label);
      return;
    }
    onExecuteAction?.(action);
    if (typeof window !== "undefined" && window.innerWidth <= 900) {
      closeChat();
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setWorkflowState(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(THREAD_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    inputRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const workflowButtons: Array<{ id: CopilotWorkflowId; icon: string; labelKey: TKey }> = [
    { id: "portfolio_builder", icon: "🎯", labelKey: "copilot.wfPortfolio" },
    { id: "gap_coach", icon: "🏆", labelKey: "copilot.wfGapCoach" },
    { id: "deep_compare", icon: "⚖️", labelKey: "copilot.wfDeepCompare" },
    { id: "what_if_runner", icon: "🧪", labelKey: "copilot.wfWhatIf" },
    { id: "checklist_brief", icon: "📋", labelKey: "copilot.wfBrief" },
  ];

  const pageProactiveChip: { label: string; wfId: CopilotWorkflowId } =
    activePage === "scholarships"
      ? { label: t("copilot.pageHintScholarships"), wfId: "gap_coach" }
      : activePage === "simulator"
        ? { label: t("copilot.pageHintSimulator"), wfId: "what_if_runner" }
        : { label: t("copilot.pageHintTuition"), wfId: "portfolio_builder" };

  const quickPrompts: Array<{ text: string; intent: ChatQuickIntent }> = [
    { text: t("chat.q1"), intent: "europe_cs_budget" },
    { text: t("chat.q2"), intent: "why_red" },
    { text: t("chat.q3"), intent: "compare_selected" },
    { text: t("chat.q4"), intent: "full_ride_profile" },
  ];
  const actionArrow = getWorldLanguage(language).rtl ? "←" : "→";

  return (
    <div className={`chat-widget-root ${open && expanded ? "is-drawer-open" : ""}`}>
      {open && (
        <section
          className={`chat-panel ${expanded ? "is-expanded" : ""}`}
          role="dialog"
          aria-label={t("chat.title")}
        >
          <header className="chat-panel-header">
            <div className="chat-panel-title-wrap">
              <span className="chat-status-dot" aria-hidden="true" />
              <div className="chat-header-meta">
                <div className="chat-title-badge-row">
                  <h2 className="chat-panel-title">{t("chat.title")}</h2>
                  <span
                    className={`copilot-mode-pill ${copilotMode === "hybrid_llm" ? "is-hybrid" : ""}`}
                  >
                    {copilotMode === "hybrid_llm"
                      ? `✦ ${t("copilot.modeHybrid")}`
                      : `● ${t("copilot.modeOffline")}`}
                  </span>
                </div>
                <p className="chat-panel-subtitle">{t("chat.subtitle")}</p>
              </div>
            </div>
            <div className="chat-header-controls">
              {messages.length > 0 && (
                <button
                  type="button"
                  className="chat-ctrl-btn"
                  title={t("copilot.newChat")}
                  aria-label={t("copilot.newChat")}
                  onClick={handleNewChat}
                >
                  ↺
                </button>
              )}
              <button
                type="button"
                className="chat-ctrl-btn"
                title={expanded ? t("copilot.collapse") : t("copilot.expand")}
                aria-label={expanded ? t("copilot.collapse") : t("copilot.expand")}
                onClick={() => setExpanded((prev) => !prev)}
              >
                {expanded ? "⇥" : "⇤"}
              </button>
              <button
                type="button"
                className="chat-close-btn"
                aria-label={t("chat.close")}
                onClick={closeChat}
              >
                ×
              </button>
            </div>
          </header>

          {/* Always-Accessible 5-Workflow Quick Bar */}
          <div className="copilot-workflow-bar" role="toolbar" aria-label={t("copilot.wfBarAria")}>
            {workflowButtons.map((wf) => (
              <button
                key={wf.id}
                type="button"
                className={`copilot-wf-chip ${workflowState?.workflowId === wf.id ? "is-active" : ""}`}
                disabled={sending}
                onClick={() => triggerWorkflow(wf.id, t(wf.labelKey))}
              >
                <span aria-hidden="true">{wf.icon}</span>
                <span>{t(wf.labelKey)}</span>
              </button>
            ))}
          </div>

          <div ref={scrollRef} className="chat-messages" role="log" aria-live="polite">
            <div className="chat-bubble chat-bubble-assistant">
              <p className="chat-bubble-text">{t("chat.welcome")}</p>
            </div>

            {messages.length === 0 && (
              <div className="chat-quick-prompts">
                <button
                  type="button"
                  className="chat-quick-chip is-proactive"
                  onClick={() => triggerWorkflow(pageProactiveChip.wfId, pageProactiveChip.label)}
                >
                  ✦ {pageProactiveChip.label} {actionArrow}
                </button>
                {quickPrompts.map((q) => (
                  <button
                    key={q.intent}
                    type="button"
                    className="chat-quick-chip"
                    onClick={() => void sendQuestion(q.text, { intent: q.intent })}
                  >
                    {q.text}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg, msgIdx) => {
              const isLastAssistant =
                msg.role === "assistant" && msgIdx === messages.length - 1;
              return (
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

                  {msg.cards && msg.cards.length > 0 && (
                    <Suspense fallback={null}>
                      <CopilotCardRenderer
                        cards={msg.cards}
                        currency={currency}
                        onExecuteAction={handleActionClick}
                        onSelectPrompt={(promptText) => void sendQuestion(promptText)}
                      />
                    </Suspense>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="chat-actions-row">
                      {msg.actions.map((action, aIdx) => (
                        <button
                          key={`${msg.id}-act-${aIdx}`}
                          type="button"
                          className="chat-action-chip"
                          onClick={() => handleActionClick(action)}
                        >
                          {action.label} {actionArrow}
                        </button>
                      ))}
                    </div>
                  )}

                  {isLastAssistant && msg.followUpChips && msg.followUpChips.length > 0 && (
                    <div className="copilot-followup-row">
                      {msg.followUpChips.map((chip, cIdx) => (
                        <button
                          key={`${msg.id}-fu-${cIdx}`}
                          type="button"
                          className="copilot-followup-chip"
                          disabled={sending}
                          onClick={() =>
                            void sendQuestion(chip.message, {
                              workflowId: chip.workflowId,
                            })
                          }
                        >
                          {chip.label}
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
              );
            })}

            {sending && (
              <div className="chat-bubble chat-bubble-assistant chat-thinking" role="status">
                <span className="chat-typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>{t("chat.thinking")}</span>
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

      {!(open && expanded) && (
        <button
          ref={fabRef}
          type="button"
          className={`chat-fab ${open ? "is-open" : ""}`}
          aria-expanded={open}
          aria-label={open ? t("chat.close") : t("chat.openBtn")}
          title={open ? t("chat.close") : t("chat.openBtn")}
          onClick={() => setOpen((prev) => !prev)}
        >
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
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
      )}
    </div>
  );
}
