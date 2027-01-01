"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { Send, Loader2, Check, CheckCheck, ArrowLeft, Info, Wifi, WifiOff, MessageCircle, Reply, Trash2, X, File, FileText, Play, Music, Paperclip } from "lucide-react";
import { isMediaType } from "@/components/reuseables/media-viewer";
import MessageContent from "@/components/reuseables/MessageContent";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useDeleteMessageMutation, useGetMessagesQuery, useMarkConversationReadMutation, useSendMessageMutation, useSendMessageWithAttachmentsMutation } from "@/lib/api/messagesApiSlice";
import { useNotifications } from "@/components/contexts/notification-context";
import { useDirectMessage, type DMMessage } from "@/hooks/useDirectMessage";
import type { Conversation } from "@/lib/api/messagesApiSlice";
import { messageDayKey, messageDayLabel } from "@/lib/chat/day-labels";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ACCEPTED_FILE_EXTENSIONS = "image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv";

function validateFileSize(file: File): boolean {
    if (file.size > MAX_FILE_SIZE) {
        const maxMB = (MAX_FILE_SIZE / (1024 * 1024)).toFixed(0);
        const fileMB = (file.size / (1024 * 1024)).toFixed(1);
        toast.error("File too large", { description: `${fileMB} MB exceeds the ${maxMB} MB limit.` });
        return false;
    }
    return true;
}

function validateFileType(file: File): boolean {
    if (!file.type && file.name.includes(".")) return true;
    const allowed = [
        "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
        "video/mp4", "video/webm", "video/ogg", "video/quicktime",
        "audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4", "audio/aac",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "text/plain", "text/csv",
    ];
    if (!allowed.includes(file.type)) {
        toast.error("Unsupported file type", { description: `"${file.name.split(".").pop()?.toUpperCase()}" files are not allowed.` });
        return false;
    }
    return true;
}

interface DMChatViewProps {
    conversation: Conversation;
    onBack?: () => void;
    onInfoClick?: () => void;
}

export function DMChatView({ conversation, onBack, onInfoClick }: DMChatViewProps) {
    const [newMessage, setNewMessage] = useState("");
    const [replyingTo, setReplyingTo] = useState<DMMessage | null>(null);
    const [deletedIds, setDeletedIds] = useState<Set<number>>(new Set());
    const [messageReadStates, setMessageReadStates] = useState<Record<number, "sent" | "delivered" | "read">>({});
    const [isUploadingFile, setIsUploadingFile] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const conversationId = String(conversation.id);

    // WebSocket for real-time — declared BEFORE useGetMessagesQuery because the
    // polling interval below depends on `isConnected`. Referencing it earlier
    // than this caused a "Cannot access before initialization" crash, which is
    // why the WhatsApp-style bubbles weren't rendering at all.
    const {
        messages: liveMessages,
        isConnected,
        typingUsers,
        sendMessage,
        sendTyping,
        markAsRead: wsMarkAsRead,
        removeMessage,
        sendDeleteMessage,
    } = useDirectMessage(conversationId);

    // Fetch historical messages — poll every 10s when WS is disconnected as a safety net
    const { data: historyMessages = [], isLoading: isLoadingHistory, refetch } = useGetMessagesQuery(conversation.id, {
        pollingInterval: isConnected ? 0 : 10000,
        refetchOnMountOrArgChange: true,
    });

    // Mark conversation as read via REST
    const [markRead] = useMarkConversationReadMutation();
    const [sendRestMessage, { isLoading: isSendingRest }] = useSendMessageMutation();
    const [sendAttachments, { isLoading: isSendingAttachments }] = useSendMessageWithAttachmentsMutation();
    const [deleteRestMessage] = useDeleteMessageMutation();

    // Merge history + live messages (deduplicate by id)
    const allMessages = [...historyMessages, ...liveMessages]
        .filter((msg, index, self) => self.findIndex((m) => m.id === msg.id) === index)
        .filter((msg) => !deletedIds.has(msg.id))
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    // Mark messages as read when chat opens
    // A chat can have no unread messages but still an unread "New message"
    // notification; marking it read then also refreshes the bell.
    const { notifications } = useNotifications();
    const chatLink = `/messages/${conversation.id}/`;
    const hasUnreadChatNotification = notifications.some(
        (n) => !n.isRead && n.link === chatLink,
    );

    useEffect(() => {
        if (conversation.unread_count > 0 || hasUnreadChatNotification) {
            markRead(conversation.id).catch(console.error);
            if (conversation.unread_count > 0) wsMarkAsRead();
        }
        refetch();
    }, [conversation.id, conversation.unread_count, hasUnreadChatNotification, markRead, wsMarkAsRead, refetch]);

    // Scroll to bottom on new messages
    useEffect(() => {
        if (allMessages.length > 0) {
            setTimeout(() => {
                scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
            }, 100);
        }
    }, [allMessages.length]);

    // Track which messages already have read-receipt timeouts scheduled
    const processedReceipts = useRef<Set<number>>(new Set());

    // Simulate read receipts — only for NEW messages, with proper cleanup
    useEffect(() => {
        const timeouts: ReturnType<typeof setTimeout>[] = [];
        allMessages.forEach((msg) => {
            if (processedReceipts.current.has(msg.id)) return;
            processedReceipts.current.add(msg.id);

            timeouts.push(setTimeout(() => {
                setMessageReadStates((prev) => ({ ...prev, [msg.id]: "sent" }));
            }, 0));
            timeouts.push(setTimeout(() => {
                setMessageReadStates((prev) => ({ ...prev, [msg.id]: "delivered" }));
            }, 800));
            if (!msg.is_read && msg.sender?.id !== conversation.other_participant?.id) {
                timeouts.push(setTimeout(() => {
                    setMessageReadStates((prev) => ({ ...prev, [msg.id]: "read" }));
                }, 2000));
            }
        });
        return () => timeouts.forEach(clearTimeout);
    }, [allMessages, conversation.other_participant?.id]);

    const handleSend = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = newMessage.trim();
        if (!trimmed) return;

        // Text-only: try WebSocket first, fallback to REST
        if (isConnected && sendMessage(trimmed, replyingTo?.id ?? null)) {
            setNewMessage("");
            setReplyingTo(null);
            setTimeout(() => inputRef.current?.focus(), 50);
            return;
        }

        try {
            await sendRestMessage({
                conversation: conversation.id,
                body: trimmed,
                reply_to: replyingTo?.id ?? null,
            }).unwrap();
            setNewMessage("");
            setReplyingTo(null);
            refetch();
            setTimeout(() => inputRef.current?.focus(), 50);
        } catch {
            toast.error("Failed to send message");
        }
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!validateFileSize(file)) return;
        if (!validateFileType(file)) return;

        setIsUploadingFile(true);
        try {
            const formData = new FormData();
            formData.append("conversation", String(conversation.id));
            formData.append("body", file.name);
            if (replyingTo) formData.append("reply_to", String(replyingTo.id));
            formData.append("uploaded_images", file);

            await sendAttachments(formData).unwrap();
            setReplyingTo(null);
            refetch();
            toast.success("File shared");
        } catch {
            toast.error("Failed to send file");
        } finally {
            setIsUploadingFile(false);
        }
    };

    const handleTyping = useCallback(() => {
        sendTyping();
    }, [sendTyping]);

    const otherParticipant = conversation.other_participant;

    // Real-time presence: live events win, serializer value is the fallback.
    const { onlineUsers } = useNotifications();
    const otherParticipantId = otherParticipant?.id ? String(otherParticipant.id) : null;
    const otherIsOnline = otherParticipant
        ? onlineUsers[otherParticipantId ?? ""] ?? otherParticipant.is_online ?? false
        : false;

    const handleDeleteMessage = async (messageId: number) => {
        setDeletedIds((prev) => new Set([...prev, messageId]));
        removeMessage(messageId);

        try {
            if (isConnected && sendDeleteMessage(messageId)) {
                return;
            }
            await deleteRestMessage({ conversation: conversation.id, messageId }).unwrap();
            refetch();
        } catch {
            setDeletedIds((prev) => {
                const next = new Set(prev);
                next.delete(messageId);
                return next;
            });
            toast.error("Could not delete message");
        }
    };

    if (!otherParticipant) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <p className="text-slate-500">Conversation not found</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col h-full bg-[#f8fafc] relative overflow-hidden">
            <div
                className="absolute inset-0 pointer-events-none opacity-70"
                style={{
                    backgroundImage:
                        "radial-gradient(circle at 18px 18px, rgba(15,23,42,0.045) 1.5px, transparent 1.5px)",
                    backgroundSize: "42px 42px",
                }}
            />
            {/* Header */}
            <header className="h-[60px] bg-white/95 backdrop-blur-sm flex items-center justify-between px-4 shrink-0 border-b border-slate-200 z-10">
                <div className="flex items-center gap-3 min-w-0">
                    {onBack && (
                        <Button variant="ghost" size="icon" className="md:hidden rounded-full h-8 w-8" onClick={onBack}>
                            <ArrowLeft size={20} />
                        </Button>
                    )}
                    <div className="relative">
                        {otherParticipant.avatar_url ? (
                            <Image
                                src={otherParticipant.avatar_url}
                                alt={otherParticipant.full_name}
                                width={40}
                                height={40}
                                className="rounded-full object-cover"
                            />
                        ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-semibold">
                                {otherParticipant.full_name.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${otherIsOnline ? "bg-green-500" : "bg-slate-400"}`} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-semibold text-[15px] text-slate-800 truncate">
                            {otherParticipant.full_name}
                        </h3>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            {otherIsOnline ? (
                                <>
                                    <Wifi size={10} /> Online
                                </>
                            ) : (
                                <>
                                    <WifiOff size={10} /> Offline
                                </>
                            )}
                            {typingUsers.includes(otherParticipant.id) && (
                                <span className="text-emerald-600 ml-1 animate-pulse">• typing...</span>
                            )}
                        </p>
                    </div>
                </div>
                <Button variant="ghost" size="icon" className="rounded-full h-9 w-9" onClick={onInfoClick} title="Contact info">
                    <Info size={18} />
                </Button>
            </header>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-2 custom-scrollbar relative z-10">
                {isLoadingHistory ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                    </div>
                ) : allMessages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center py-12">
                        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                            <MessageCircle className="h-8 w-8 text-slate-400" />
                        </div>
                        <p className="text-sm text-slate-500">No messages yet</p>
                        <p className="text-xs text-slate-400 mt-1">Say hello to {otherParticipant.full_name.split(" ")[0]}!</p>
                    </div>
                ) : (
                    <div className="flex flex-col space-y-1.5">
                        {allMessages.map((msg, idx) => {
                            const isMe = msg.sender?.id !== otherParticipant?.id;
                            const prevMsg = idx > 0 ? allMessages[idx - 1] : null;
                            // A day tag wherever the calendar day changes (Today, Yesterday, weekday, date).
                            const isNewDay = !prevMsg || messageDayKey(prevMsg.created_at) !== messageDayKey(msg.created_at);
                            const isConsecutive = !isNewDay && prevMsg && String(prevMsg.sender?.id) === String(msg.sender?.id);
                            const readState = messageReadStates[msg.id];

                            return (
                                <React.Fragment key={msg.id}>
                                {isNewDay && (
                                    <div className="flex justify-center my-3 select-none">
                                        <span className="bg-white text-[11px] font-medium text-slate-500 px-3 py-1 rounded-md shadow-sm border border-slate-100 uppercase tracking-wider">
                                            {messageDayLabel(msg.created_at)}
                                        </span>
                                    </div>
                                )}
                                <div
                                    className={`flex w-full ${isMe ? "justify-end" : "justify-start"} ${isConsecutive ? "mt-0.5" : "mt-2.5"} group/msg`}
                                >
                                    {!isMe && !isConsecutive && (
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-400 to-slate-500 flex items-center justify-center text-xs font-bold text-white shrink-0 mr-2 self-end">
                                            {msg.sender?.full_name?.charAt(0).toUpperCase() || "?"}
                                        </div>
                                    )}
                                    {!isMe && isConsecutive && <div className="w-10 shrink-0" />}

                                    <div
                                        className={`relative max-w-[76%] sm:max-w-[66%] md:max-w-[56%] p-2 rounded-lg shadow-[0_1px_0.5px_rgba(0,0,0,0.13)] ${isMe
                                            ? "bg-[#d9fdd3] text-slate-900 rounded-tr-none"
                                            : "bg-white text-slate-900 rounded-tl-none border border-slate-100"
                                            }`}
                                    >
                                        {!isConsecutive && (
                                            <div className={`absolute top-0 w-2.5 h-3 overflow-hidden ${isMe ? "right-[-10px]" : "left-[-10px]"}`}>
                                                <div className={`w-3 h-3 rotate-45 transform origin-top-left ${isMe ? "bg-[#d9fdd3]" : "bg-white"}`} />
                                            </div>
                                        )}
                                        {msg.reply_to && (
                                            <button
                                                type="button"
                                                className={`mb-1.5 block w-full text-left px-2 py-1.5 rounded-md border-l-[3px] border-emerald-400 text-[12px] leading-snug ${isMe ? "bg-[#cdebbb]" : "bg-slate-100"}`}
                                            >
                                                <p className="font-bold text-emerald-600 truncate">
                                                    {msg.reply_to.sender?.full_name || "Message"}
                                                </p>
                                                <p className="text-slate-500 truncate">{msg.reply_to.body}</p>
                                            </button>
                                        )}
                                        <div className="text-[14px] leading-relaxed pr-12 whitespace-pre-wrap break-words">
                                            <MessageContent text={msg.body} />
                                        </div>

                                        {/* Attachment previews */}
                                        {msg.attachments && msg.attachments.length > 0 && (
                                            <div className="mt-1.5 space-y-1.5">
                                                {msg.attachments.map((att) => {
                                                    const type = att.filename;
                                                    const isImage = isMediaType(type, "image");
                                                    const isVideo = isMediaType(type, "video");
                                                    const isAudio = isMediaType(type, "audio");
                                                    const isPdf = isMediaType(type, "pdf");
                                                    const sizeLabel = att.filesize > 0 ? `${(att.filesize / 1024).toFixed(0)} KB` : "";

                                                    if (isImage) {
                                                        return (
                                                            <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg">
                                                                <img src={att.url} alt={att.filename} className="w-full max-h-[200px] object-cover rounded-lg" loading="lazy" />
                                                            </a>
                                                        );
                                                    }
                                                    if (isVideo) {
                                                        return (
                                                            <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className="block relative overflow-hidden rounded-lg">
                                                                <video src={att.url} className="w-full max-h-[200px] object-cover rounded-lg" preload="metadata" />
                                                                <div className="absolute inset-0 bg-black/30 flex items-center justify-center rounded-lg">
                                                                    <div className="w-10 h-10 bg-white/90 rounded-full flex items-center justify-center shadow-lg">
                                                                        <Play size={16} className="text-slate-800 ml-0.5" fill="currentColor" />
                                                                    </div>
                                                                </div>
                                                            </a>
                                                        );
                                                    }
                                                    if (isAudio) {
                                                        return (
                                                            <div key={att.id} className="flex items-center gap-3 bg-white/90 border border-slate-200 rounded-lg px-3 py-2.5">
                                                                <a href={att.url} target="_blank" rel="noreferrer" className="w-8 h-8 shrink-0 bg-blue-100 rounded-full flex items-center justify-center hover:bg-blue-200 transition-colors">
                                                                    <Play size={12} className="text-blue-600 ml-0.5" fill="currentColor" />
                                                                </a>
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-[11px] font-semibold text-slate-700 truncate">{att.filename}</p>
                                                                    <p className="text-[9px] text-slate-400">{sizeLabel || "Audio"}</p>
                                                                </div>
                                                                <Music size={12} className="text-slate-300 shrink-0" />
                                                            </div>
                                                        );
                                                    }
                                                    // Generic file
                                                    return (
                                                        <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 bg-white/90 border border-slate-200 rounded-lg px-3 py-2.5 hover:bg-blue-50 hover:border-blue-200 transition-colors">
                                                            <div className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${isPdf ? "bg-red-100" : "bg-slate-100"}`}>
                                                                {isPdf ? <FileText size={14} className="text-red-500" /> : <File size={14} className="text-slate-500" />}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-[11px] font-semibold text-slate-700 truncate">{att.filename}</p>
                                                                <p className="text-[9px] text-slate-400">{isPdf ? "PDF • " : ""}{sizeLabel || "File"}</p>
                                                            </div>
                                                        </a>
                                                    );
                                                })}
                                            </div>
                                        )}
                                        <div className="absolute bottom-1.5 right-2 flex items-center gap-1">
                                            <span className="text-[9px] text-slate-500">
                                                {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                            </span>
                                            {isMe && (
                                                <span>
                                                    {readState === "sent" && <Check size={11} className="text-[#8696a0]" />}
                                                    {readState === "delivered" && <CheckCheck size={11} className="text-[#8696a0]" />}
                                                    {readState === "read" && <CheckCheck size={11} className="text-[#53bdeb]" />}
                                                </span>
                                            )}
                                        </div>

                                        <div className={`absolute -top-2 ${isMe ? "-left-16" : "-right-10"} opacity-100 md:opacity-0 md:group-hover/msg:opacity-100 transition-opacity flex items-center gap-1`}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setReplyingTo(msg as DMMessage);
                                                    setTimeout(() => inputRef.current?.focus(), 50);
                                                }}
                                                className="h-6 w-6 flex items-center justify-center rounded-full bg-white shadow border border-slate-200 text-slate-400 hover:text-blue-500 hover:border-blue-200"
                                                title="Reply"
                                            >
                                                <Reply size={12} />
                                            </button>
                                            {isMe && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteMessage(msg.id)}
                                                    className="h-6 w-6 flex items-center justify-center rounded-full bg-white shadow border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                </React.Fragment>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Input Area */}
            <footer className="bg-white/95 backdrop-blur-sm p-3 md:p-4 shrink-0 border-t border-slate-200 relative z-10">
                {replyingTo && (
                    <div className="flex items-center gap-2 mb-2 px-3 py-2 bg-blue-50 border-l-4 border-blue-400 rounded-lg">
                        <Reply size={14} className="text-blue-400 shrink-0" />
                        <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-bold text-blue-600 leading-none mb-0.5">
                                {replyingTo.sender?.full_name || "Message"}
                            </p>
                            <p className="text-[12px] text-slate-500 truncate">{replyingTo.body}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setReplyingTo(null)}
                            className="shrink-0 h-5 w-5 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200"
                        >
                            <X size={12} />
                        </button>
                    </div>
                )}
                <form onSubmit={handleSend} className="flex items-center gap-2">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_FILE_EXTENSIONS}
                        onChange={handleFileUpload}
                        disabled={isUploadingFile}
                        className="hidden"
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isUploadingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="hover:bg-slate-100 rounded-full h-10 w-10 text-slate-500 shrink-0"
                        title="Share file"
                    >
                        {isUploadingFile ? <Loader2 size={20} className="animate-spin" /> : <Paperclip size={20} />}
                    </Button>
                    <input
                        ref={inputRef}
                        value={newMessage}
                        onChange={(e) => {
                            setNewMessage(e.target.value);
                            handleTyping();
                        }}
                        placeholder="Type a message..."
                        className="flex-1 bg-slate-100 rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none focus:ring-2 focus:ring-emerald-300 transition-all"
                    />
                    <Button
                        type="submit"
                        size="icon"
                        disabled={!newMessage.trim() || isSendingRest}
                        className="h-10 w-10 rounded-full bg-[#00a884] hover:bg-[#008f6b] text-white shrink-0 transition-all active:scale-95"
                    >
                        {isSendingRest ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} className="translate-x-[1px]" />}
                    </Button>
                </form>
            </footer>
        </div>
    );
}