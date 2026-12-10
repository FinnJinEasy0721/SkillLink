import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Flag,
  ImagePlus,
  Inbox,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Star,
  Undo2,
  X,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import UserAvatarLink from "../components/UserAvatarLink";
import ReviewModal from "../components/ReviewModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { conversationApi, resolveMediaUrl, uploadApi } from "../api";
import { useReviewable } from "../hooks/useReviewable";
import { formatRelativeTime } from "../utils/format";

const POLL_MS = 8000;

const CONTEXT_LABEL = {
  SKILL: "来自技能的合作",
  DEMAND: "来自需求的合作",
  PROJECT: "来自项目的合作",
  DIRECT: "私聊",
};

const COOPERATION_LABEL = {
  PENDING: "合作待确认",
  CONFIRMED: "合作已确认",
  COMPLETED: "合作已完成",
  TERMINATED: "合作已终止",
  CANCELLED: "合作已取消",
};

const COOPERATION_TONE = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  COMPLETED: "completed",
  TERMINATED: "terminated",
  CANCELLED: "cancelled",
};

/** 每个动作触发前的二次确认文案；确认合作不需要额外打断。 */
const CONFIRM_TEXT = {
  CANCEL: "确定要取消本次合作吗？取消后仍可以继续聊天。",
  COMPLETE: "确定将本次合作标记为已完成吗？完成后双方可以互评，且不可撤销。",
  REQUEST_TERMINATE: "确定要请求终止合作吗？需要对方确认后才会生效。",
  WITHDRAW_TERMINATE: "确定撤回终止合作请求，继续本次合作吗？",
  CONFIRM_TERMINATE: "确认终止本次合作？终止后不可恢复。",
  REJECT_TERMINATE: "确定驳回对方的终止合作请求，继续本次合作吗？",
};

const TOAST_TEXT = {
  CONFIRM: "合作已确认，可以开始协作了。",
  CANCEL: "已取消本次合作。",
  COMPLETE: "合作已完成，现在可以互评本次合作了。",
  REQUEST_TERMINATE: "终止合作请求已发出，等待对方确认。",
  WITHDRAW_TERMINATE: "已撤回终止合作请求，合作继续。",
  CONFIRM_TERMINATE: "本次合作已终止。",
  REJECT_TERMINATE: "已驳回终止合作请求，合作继续。",
};

/** 顶栏状态条的一句话说明，按当前用户角色与终止请求状态区分。 */
function cooperationHint(status, role, { hasTermination = false, isRequester = false } = {}) {
  if (status === "PENDING") {
    if (role === "RECEIVER") return "对方发起了合作邀请，确认后即可开始协作";
    if (role === "INITIATOR") return "邀请已发出，等待对方确认";
    return "等待双方确认合作";
  }
  if (status === "CONFIRMED") {
    if (hasTermination) {
      return isRequester
        ? "已请求终止合作，等待对方确认，也可以主动撤回"
        : "对方请求终止合作，请确认或驳回该请求";
    }
    return "双方已确认合作，可以开始协作了";
  }
  if (status === "COMPLETED") return "合作已完成，可以给伙伴留下评价";
  if (status === "TERMINATED") return "双方已确认终止本次合作，仍可继续聊天沟通";
  if (status === "CANCELLED") return "本次合作已取消，仍可继续聊天沟通";
  return "";
}

function peerOf(conversation) {
  return conversation?.participants?.[0] ?? null;
}

function previewOf(message) {
  if (!message) return "还没有消息，先打个招呼吧";
  if (message.type === "IMAGE") return "[图片]";
  if (message.type === "FILE") return "[文件]";
  if (message.type === "SYSTEM") return message.content ?? "系统消息";
  return message.content ?? "";
}

export default function MessagesPage() {
  const { id: activeId } = useParams();
  const navigate = useNavigate();
  const { user, isLoggedIn, restoring } = useAuth();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState("");

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cooperationBusy, setCooperationBusy] = useState(false);

  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    document.title = "合作消息 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, []);

  // 未登录回到登录页；token 恢复期间先等待
  useEffect(() => {
    if (restoring || isLoggedIn) return;
    navigate("/login", {
      state: { notice: "登录后即可查看合作消息，和同学私聊合作细节。" },
      replace: true,
    });
  }, [restoring, isLoggedIn, navigate]);

  const loadConversations = useCallback(
    async ({ silent = false } = {}) => {
      if (!isLoggedIn) return;
      if (!silent) setListLoading(true);
      try {
        const page = await conversationApi.listConversations({ pageSize: 50 });
        setConversations(page?.items ?? []);
        setListError("");
      } catch (error) {
        if (!silent) setListError(error?.message ?? "会话列表加载失败，请稍后再试。");
      } finally {
        if (!silent) setListLoading(false);
      }
    },
    [isLoggedIn]
  );

  const loadMessages = useCallback(async (conversationId, { silent = false } = {}) => {
    if (!conversationId) return;
    if (!silent) setMessagesLoading(true);
    try {
      const page = await conversationApi.listMessages(conversationId, { limit: 40 });
      // 接口按时间倒序返回，气泡需要正序展示
      setMessages([...(page?.items ?? [])].reverse());
      setMessagesError("");
    } catch (error) {
      if (!silent) setMessagesError(error?.message ?? "消息加载失败，请稍后再试。");
    } finally {
      if (!silent) setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // 进入会话：拉历史消息、对方资料，并标记已读
  useEffect(() => {
    if (!activeId) {
      setActiveConversation(null);
      setMessages([]);
      return undefined;
    }

    let active = true;
    setMessages([]);
    setMessagesError("");
    loadMessages(activeId);

    const cached = conversations.find((item) => item.id === activeId);
    if (cached) setActiveConversation(cached);

    conversationApi
      .getConversation(activeId)
      .then((dto) => {
        if (active) setActiveConversation(dto);
      })
      .catch(() => {
        // 详情失败时保留列表里的摘要
      });

    conversationApi
      .markRead(activeId)
      .then(() => {
        if (active) loadConversations({ silent: true });
      })
      .catch(() => {
        // 标记已读失败不打断阅读
      });

    return () => {
      active = false;
    };
    // conversations 只在首次进入时用于预填，不参与依赖避免重复请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, loadMessages, loadConversations]);

  // 定时轮询：会话列表、当前会话的新消息以及合作状态
  useEffect(() => {
    if (!isLoggedIn) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadConversations({ silent: true });
      if (activeId) {
        loadMessages(activeId, { silent: true });
        // 对方确认、完成或处理终止请求后，本地状态条也要跟着更新
        conversationApi
          .getConversation(activeId)
          .then((dto) => setActiveConversation(dto))
          .catch(() => {
            // 轮询失败不打断当前阅读
          });
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isLoggedIn, activeId, loadConversations, loadMessages]);

  useEffect(() => {
    if (!activeId) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, activeId]);

  const activePeer = useMemo(() => {
    const fromState = peerOf(activeConversation);
    if (fromState) return fromState;
    const cached = conversations.find((item) => item.id === activeId);
    return peerOf(cached);
  }, [activeConversation, conversations, activeId]);

  const cooperation = activeConversation?.cooperation ?? null;
  const cooperationStatus = cooperation?.status ?? null;
  const cooperationRole = cooperation?.myRole ?? null;
  const termination = cooperation?.termination ?? null;
  const hasTermination = Boolean(termination);
  const isTerminationRequester = termination?.requestedBy === user?.id;

  // 合作完成后的待评价清单，供状态条上的「评价伙伴」按钮使用
  const review = useReviewable({
    enabled: cooperationStatus === "COMPLETED" && Boolean(activeId),
    targetType: "CONVERSATION",
    targetId: activeId ?? null,
  });

  const send = async (event) => {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || sending || !activeId) return;

    setSending(true);
    try {
      await conversationApi.sendMessage(activeId, { type: "TEXT", content });
      setDraft("");
      await loadMessages(activeId, { silent: true });
      loadConversations({ silent: true });
    } catch (error) {
      showToast(error?.message ?? "消息发送失败，请稍后再试。", "error");
    } finally {
      setSending(false);
    }
  };

  const onComposerKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const sendImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !activeId) return;

    setUploading(true);
    try {
      const uploaded = await uploadApi.uploadFile(file);
      await conversationApi.sendMessage(activeId, {
        type: "IMAGE",
        content: "",
        attachmentId: uploaded.id,
      });
      await loadMessages(activeId, { silent: true });
      loadConversations({ silent: true });
    } catch (error) {
      showToast(error?.message ?? "图片发送失败，请稍后再试。", "error");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  /**
   * 一次合作动作：确认 / 取消 / 完成 / 请求终止 / 撤回 / 确认终止 / 驳回。
   * 后端按角色与当前状态做权限校验，前端负责二次确认与结果提示。
   */
  const changeCooperation = async (action) => {
    if (!activeId || cooperationBusy) return;
    if (CONFIRM_TEXT[action] && !window.confirm(CONFIRM_TEXT[action])) return;

    setCooperationBusy(true);
    try {
      const dto = await conversationApi.updateCooperation(activeId, action);
      setActiveConversation(dto);
      await loadMessages(activeId, { silent: true });
      loadConversations({ silent: true });
      showToast(TOAST_TEXT[action] ?? "合作状态已更新。", "success");
    } catch (error) {
      showToast(error?.message ?? "操作失败，请稍后再试。", "error");
    } finally {
      setCooperationBusy(false);
    }
  };

  const barTone = hasTermination ? "warning" : COOPERATION_TONE[cooperationStatus] ?? "pending";
  const barLabel = hasTermination
    ? isTerminationRequester
      ? "终止请求待确认"
      : "对方请求终止合作"
    : COOPERATION_LABEL[cooperationStatus] ?? "合作状态";

  return (
    <div className="app-page messages-page">
      <Header activeNav="" onNavigate={() => navigate("/")} />

      <main className="container messages-container">
        <div className={`messages-shell ${activeId ? "has-active" : ""}`}>
          <aside className="messages-list" aria-label="会话列表">
            <header className="messages-list__head">
              <h1>合作消息</h1>
              <button
                type="button"
                className="messages-list__refresh"
                onClick={() => loadConversations()}
                aria-label="刷新会话列表"
              >
                <RefreshCw size={16} />
              </button>
            </header>

            {listLoading ? (
              <div className="messages-state" role="status">
                <Loader2 size={18} className="messages-spin" />
                <span>正在加载会话…</span>
              </div>
            ) : listError ? (
              <div className="messages-state messages-state--error">
                <AlertCircle size={18} />
                <span>{listError}</span>
                <button type="button" onClick={() => loadConversations()}>
                  重试
                </button>
              </div>
            ) : conversations.length === 0 ? (
              <div className="messages-state">
                <Inbox size={22} />
                <strong>还没有会话</strong>
                <span>在技能或需求详情里点「发起合作」，就能和对方私聊。</span>
              </div>
            ) : (
              <ul className="conversation-list">
                {conversations.map((conversation) => {
                  const peer = peerOf(conversation);
                  return (
                    <li key={conversation.id}>
                      <div
                        className={`conversation-item ${
                          activeId === conversation.id ? "is-active" : ""
                        }`}
                      >
                        {/* 头像单独可点进对方主页，点会话正文才进入会话 */}
                        <UserAvatarLink
                          userId={peer?.id}
                          variant={peer?.avatarKey ?? "lin"}
                          name={peer?.name ?? conversation.title ?? "同学"}
                          size={42}
                        />
                        <button
                          type="button"
                          className="conversation-item__open"
                          onClick={() => navigate(`/messages/${conversation.id}`)}
                          aria-label={`打开与 ${peer?.name ?? conversation.title ?? "同学"} 的会话`}
                        >
                          <span className="conversation-item__body">
                            <span className="conversation-item__top">
                              <strong>{peer?.name ?? conversation.title ?? "同学"}</strong>
                              <time>
                                {formatRelativeTime(conversation.lastMessageAt ?? conversation.createdAt)}
                              </time>
                            </span>
                            <span className="conversation-item__preview">
                              {previewOf(conversation.lastMessage)}
                            </span>
                          </span>
                          {conversation.unreadCount > 0 && (
                            <span className="conversation-item__badge">{conversation.unreadCount}</span>
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <section className="messages-chat" aria-label="聊天">
            {activeId ? (
              <>
                <header className="messages-chat__head">
                  <button
                    type="button"
                    className="messages-chat__back"
                    onClick={() => navigate("/messages")}
                    aria-label="返回会话列表"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <UserAvatarLink
                    userId={activePeer?.id}
                    variant={activePeer?.avatarKey ?? "lin"}
                    name={activePeer?.name ?? "同学"}
                    size={34}
                  />
                  <div className="messages-chat__title">
                    <strong>{activePeer?.name ?? "会话"}</strong>
                    <span>
                      {CONTEXT_LABEL[activeConversation?.contextType] ?? "私聊"} · 消息每 8 秒自动刷新
                    </span>
                  </div>
                </header>

                {cooperationStatus && (
                  <div className={`messages-coop messages-coop--${barTone}`}>
                    <span className="messages-coop__state">
                      <span className="messages-coop__dot" aria-hidden="true" />
                      <strong>{barLabel}</strong>
                      <span className="messages-coop__hint">
                        {cooperationHint(cooperationStatus, cooperationRole, {
                          hasTermination,
                          isRequester: isTerminationRequester,
                        })}
                      </span>
                    </span>

                    <div className="messages-coop__actions">
                      {/* 待确认：发起方等待并可取消；接收方确认或放弃 */}
                      {cooperationStatus === "PENDING" && cooperationRole === "INITIATOR" && (
                        <>
                          <span className="messages-coop__wait">等待对方确认</span>
                          <button
                            type="button"
                            className="messages-coop__btn messages-coop__btn--danger"
                            onClick={() => changeCooperation("CANCEL")}
                            disabled={cooperationBusy}
                          >
                            取消合作
                          </button>
                        </>
                      )}

                      {cooperationStatus === "PENDING" && cooperationRole === "RECEIVER" && (
                        <>
                          <button
                            type="button"
                            className="messages-coop__btn messages-coop__btn--primary"
                            onClick={() => changeCooperation("CONFIRM")}
                            disabled={cooperationBusy}
                          >
                            <Check size={14} />
                            确认合作
                          </button>
                          <button
                            type="button"
                            className="messages-coop__btn messages-coop__btn--danger"
                            onClick={() => changeCooperation("CANCEL")}
                            disabled={cooperationBusy}
                          >
                            <X size={14} />
                            取消沟通，放弃合作
                          </button>
                        </>
                      )}

                      {/* 进行中且没有终止请求：咨询人可标记完成，双方都可请求终止 */}
                      {cooperationStatus === "CONFIRMED" && !hasTermination && (
                        <>
                          {cooperationRole === "INITIATOR" && (
                            <button
                              type="button"
                              className="messages-coop__btn messages-coop__btn--success"
                              onClick={() => changeCooperation("COMPLETE")}
                              disabled={cooperationBusy}
                            >
                              <CheckCircle2 size={14} />
                              合作已完成
                            </button>
                          )}
                          <button
                            type="button"
                            className="messages-coop__btn messages-coop__btn--danger"
                            onClick={() => changeCooperation("REQUEST_TERMINATE")}
                            disabled={cooperationBusy}
                          >
                            <Flag size={14} />
                            终止合作
                          </button>
                        </>
                      )}

                      {/* 终止请求待确认：发起方可撤回，对方确认或驳回 */}
                      {cooperationStatus === "CONFIRMED" && hasTermination && isTerminationRequester && (
                        <button
                          type="button"
                          className="messages-coop__btn"
                          onClick={() => changeCooperation("WITHDRAW_TERMINATE")}
                          disabled={cooperationBusy}
                        >
                          <Undo2 size={14} />
                          撤回终止请求
                        </button>
                      )}

                      {cooperationStatus === "CONFIRMED" && hasTermination && !isTerminationRequester && (
                        <>
                          <button
                            type="button"
                            className="messages-coop__btn messages-coop__btn--danger"
                            onClick={() => changeCooperation("CONFIRM_TERMINATE")}
                            disabled={cooperationBusy}
                          >
                            <X size={14} />
                            确认终止合作
                          </button>
                          <button
                            type="button"
                            className="messages-coop__btn"
                            onClick={() => changeCooperation("REJECT_TERMINATE")}
                            disabled={cooperationBusy}
                          >
                            <Check size={14} />
                            驳回终止合作请求
                          </button>
                        </>
                      )}

                      {/* 已完成：双方都可以给对方评价 */}
                      {cooperationStatus === "COMPLETED" && (
                        <button
                          type="button"
                          className="messages-coop__btn messages-coop__btn--primary"
                          onClick={review.openModal}
                        >
                          <Star size={14} />
                          {review.pendingCount > 0 ? "评价伙伴" : "查看评价"}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="messages-chat__body">
                  {messagesLoading ? (
                    <div className="messages-state" role="status">
                      <Loader2 size={18} className="messages-spin" />
                      <span>正在加载消息…</span>
                    </div>
                  ) : messagesError ? (
                    <div className="messages-state messages-state--error">
                      <AlertCircle size={18} />
                      <span>{messagesError}</span>
                      <button type="button" onClick={() => loadMessages(activeId)}>
                        重试
                      </button>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="messages-state">
                      <MessageCircle size={22} />
                      <strong>还没有消息</strong>
                      <span>先简单介绍一下自己，再说说你能投入的时间。</span>
                    </div>
                  ) : (
                    messages.map((message) => {
                      if (message.type === "SYSTEM") {
                        return (
                          <div className="message-system" key={message.id}>
                            <span>{message.content}</span>
                          </div>
                        );
                      }

                      const mine = message.senderId === user?.id;
                      const imageUrl = resolveMediaUrl(message.attachment?.url);
                      return (
                        <div className={`message ${mine ? "message--mine" : ""}`} key={message.id}>
                          {!mine && (
                            <UserAvatarLink
                              userId={message.sender?.id}
                              variant={message.sender?.avatarKey ?? "lin"}
                              name={message.sender?.name ?? "同学"}
                              size={30}
                            />
                          )}
                          <div className="message__bubble">
                            {message.type === "IMAGE" && imageUrl ? (
                              <img src={imageUrl} alt="图片消息" loading="lazy" />
                            ) : (
                              <p>{message.content}</p>
                            )}
                            <time>{formatRelativeTime(message.createdAt)}</time>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form className="messages-composer" onSubmit={send}>
                  <button
                    type="button"
                    className="messages-composer__file"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    aria-label="发送图片"
                  >
                    {uploading ? <Loader2 size={18} className="messages-spin" /> : <ImagePlus size={18} />}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    onChange={sendImage}
                  />
                  <textarea
                    className="messages-composer__input"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={onComposerKeyDown}
                    placeholder="输入消息，Enter 发送"
                    rows={1}
                    maxLength={2000}
                  />
                  <button
                    type="submit"
                    className="btn btn--primary btn--sm messages-composer__send"
                    disabled={sending || !draft.trim()}
                  >
                    <Send size={15} />
                    发送
                  </button>
                </form>
              </>
            ) : (
              <div className="messages-placeholder">
                <MessageCircle size={26} />
                <strong>选择左侧会话开始私聊</strong>
                <span>也可以从技能或需求详情点「发起合作」新建会话。</span>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer onNavigate={() => navigate("/")} />

      <ReviewModal
        open={review.modalOpen}
        onClose={review.closeModal}
        entries={review.entries}
        onSubmitted={review.onSubmitted}
      />
    </div>
  );
}
