import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  useGetConversations,
  useListMessages,
  useSendMessage,
} from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Send,
  Search,
  Info,
  ChevronLeft,
  MessageCircle,
  Users,
  Check,
  X,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Plus,
  Shield,
  Lock,
  Crown,
  MapPin,
  UserPlus,
  ChevronRight,
  CornerUpLeft,
  Pencil,
  Trash2,
  ExternalLink,
  LocateFixed,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import {
  useWebSocketChat,
  ChatMessage,
  GroupChatMessage,
  ReplySnippet,
} from "@/hooks/useWebSocketChat";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import {
  RequesterProfileModal,
  RequesterUser,
} from "@/components/RequesterProfileModal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import CreateGroupModal from "@/components/CreateGroupModal";
import { playNotificationSound } from "@/lib/sound";

const getApiBase = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (import.meta.env.VITE_API_BASE_URL) {
    const base = import.meta.env.VITE_API_BASE_URL.replace(/\/$/, "");
    return base.endsWith("/api") ? base : `${base}/api`;
  }
  return "/api";
};
const API_BASE = getApiBase();

const getToken = () =>
  localStorage.getItem("motohippi_token") ||
  sessionStorage.getItem("motohippi_token") ||
  localStorage.getItem("token") ||
  sessionStorage.getItem("token") ||
  "";

const getAuthHeaders = (): Record<string, string> => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// ─── Pending Ride Request Card Banner ──────────────────────────────────────────
function PendingRequestsBanner({
  onAccept,
}: {
  onAccept: (convId: number) => void;
}) {
  const { toast } = useToast();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<{
    requester: RequesterUser;
    requestId: number;
  } | null>(null);

  const fetchPending = async () => {
    try {
      const res = await fetch(`${API_BASE}/matches/pending`, {
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setRequests(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();

    const handleMatchEvent = () => {
      fetchPending();
    };
    window.addEventListener("motohippi_match_request", handleMatchEvent);
    return () =>
      window.removeEventListener("motohippi_match_request", handleMatchEvent);
  }, []);

  const handleAccept = async (reqId: number) => {
    try {
      const res = await fetch(`${API_BASE}/matches/${reqId}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to accept");

      setRequests((prev) => {
        const next = prev.filter((r) => r.id !== reqId);
        if (next.length === 0) {
          setIsModalOpen(false);
        }
        return next;
      });
      toast({
        title: "🎉 Match Accepted!",
        description: `You matched with ${data.requester?.name || "this rider"}! Start chatting now.`,
      });

      if (data.conversationId) {
        setIsModalOpen(false);
        onAccept(data.conversationId);
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err?.message || "Could not accept match request",
        variant: "destructive",
      });
    }
  };

  const handleDecline = async (reqId: number) => {
    try {
      await fetch(`${API_BASE}/matches/${reqId}/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
      });
      setRequests((prev) => {
        const next = prev.filter((r) => r.id !== reqId);
        if (next.length === 0) {
          setIsModalOpen(false);
        }
        return next;
      });
      toast({
        title: "Request Declined",
        description: "Match request was removed.",
      });
    } catch {
      // ignore
    }
  };

  if (loading || !requests.length) return null;

  const firstReq = requests[0];

  return (
    <>
      {/* ── Compact Space-Saving Request Card in Sidebar ── */}
      <div className="p-2 border-b border-primary/20 bg-primary/5">
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-full text-left p-2.5 rounded-2xl bg-card/85 hover:bg-card border border-primary/25 hover:border-primary/50 transition-all flex items-center justify-between gap-3 shadow-md group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Requester Avatar thumbnail with neon glow badge */}
            <div className="relative shrink-0">
              <Avatar className="h-9 w-9 border border-primary/50 shadow-sm">
                <AvatarImage src={firstReq.requester?.avatarUrl ?? ""} />
                <AvatarFallback className="bg-primary/20 text-primary font-bold text-xs">
                  {firstReq.requester?.name?.charAt(0) ?? "R"}
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-primary text-black flex items-center justify-center text-[9px] font-black shadow">
                <Sparkles size={9} />
              </span>
            </div>

            {/* Info text */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-black text-white group-hover:text-primary transition-colors tracking-tight">
                  Hippi Requests
                </p>
                <span className="px-1.5 py-0.2 rounded-full bg-primary text-black text-[10px] font-black leading-tight">
                  {requests.length}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                <span className="text-primary font-semibold">
                  {firstReq.requester?.name || "Someone"}
                </span>{" "}
                liked your profile!
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="flex items-center gap-1 shrink-0 text-primary group-hover:translate-x-0.5 transition-transform">
            <span className="text-[11px] font-bold hidden sm:inline">View</span>
            <ChevronRight size={16} />
          </div>
        </button>
      </div>

      {/* ── Full Requests Modal / Popup on Card Click ── */}
      <AnimatePresence>
        {isModalOpen && (
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md transition-all"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-[#12141a] border border-white/15 rounded-3xl overflow-hidden shadow-2xl relative flex flex-col max-h-[85vh]"
            >
              {/* Header */}
              <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      Hippi Requests
                      <span className="px-2 py-0.5 rounded-full bg-primary text-black text-xs font-black">
                        {requests.length}
                      </span>
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Riders who want to connect with you
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white flex items-center justify-center transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Requests list inside modal */}
              <div className="p-4 space-y-3 overflow-y-auto no-scrollbar flex-1 max-h-[60vh]">
                {requests.map((req) => (
                  <motion.div
                    key={req.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-card/90 border border-white/10 rounded-2xl space-y-3 shadow-lg hover:border-primary/30 transition-colors"
                  >
                    <div
                      onClick={() =>
                        setSelectedProfile({
                          requester: req.requester,
                          requestId: req.id,
                        })
                      }
                      className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <Avatar className="h-11 w-11 border border-primary/40 shrink-0">
                        <AvatarImage src={req.requester?.avatarUrl ?? ""} />
                        <AvatarFallback className="bg-primary/20 text-primary font-bold">
                          {req.requester?.name?.charAt(0) ?? "R"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white leading-tight truncate">
                          <span className="text-primary hover:underline">
                            {req.requester?.name}
                          </span>{" "}
                          liked your profile!
                        </p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          🏍️ {req.requester?.vehicleType || "Motorcycle rider"}{" "}
                          • {req.requester?.city || "India"}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2.5">
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAccept(req.id);
                        }}
                        size="sm"
                        className="flex-1 h-9 bg-primary text-black font-black text-xs hover:bg-primary/90 rounded-xl shadow-md"
                      >
                        <Check size={14} className="mr-1.5" /> Accept Request
                      </Button>
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDecline(req.id);
                        }}
                        size="sm"
                        variant="outline"
                        className="flex-1 h-9 border-white/10 text-muted-foreground text-xs hover:border-red-500/30 hover:text-red-400 rounded-xl"
                      >
                        <X size={14} className="mr-1.5" /> Decline
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rider Profile Preview Modal */}
      <RequesterProfileModal
        requester={selectedProfile?.requester || null}
        requestId={selectedProfile?.requestId || null}
        onClose={() => setSelectedProfile(null)}
        onAccept={handleAccept}
        onDecline={handleDecline}
      />
    </>
  );
}

// ─── Group Join Request Card ───────────────────────────────────────────────────
function GroupJoinRequestCard({
  payload,
  conversationId,
}: {
  payload: string;
  conversationId: number;
}) {
  const { toast } = useToast();
  const [status, setStatus] = useState<"pending" | "accepted" | "declined">(
    "pending",
  );

  let data: any = {};
  try {
    data = JSON.parse(payload);
  } catch {
    return null;
  }

  const {
    groupId,
    groupName,
    groupLogoUrl,
    requesterId,
    requesterName,
    requesterAvatar,
  } = data;

  const accept = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${API_BASE}/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ userId: requesterId }),
      });
      setStatus("accepted");
      toast({
        title: "✅ Accepted!",
        description: `${requesterName} has been added to ${groupName}.`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Could not accept the request. Try again.",
      });
    }
  };

  const decline = (e: React.MouseEvent) => {
    e.stopPropagation();
    setStatus("declined");
    toast({
      title: "Request declined",
      description: `${requesterName}'s request was declined.`,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-3 my-2 rounded-2xl border border-primary/20 bg-primary/5 p-3.5"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="relative shrink-0">
          <Avatar className="h-10 w-10 border border-white/15">
            <AvatarImage src={requesterAvatar ?? ""} />
            <AvatarFallback>{requesterName?.charAt(0) ?? "?"}</AvatarFallback>
          </Avatar>
          {groupLogoUrl ? (
            <img
              src={groupLogoUrl}
              alt={groupName}
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-md border border-background object-cover bg-card"
            />
          ) : (
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-md border border-background bg-card flex items-center justify-center">
              <Users size={10} className="text-primary" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white leading-tight">
            <span className="text-primary">{requesterName}</span> wants to join
          </p>
          <p className="text-xs text-white/50 truncate">🏍️ {groupName}</p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {status === "pending" ? (
          <motion.div
            key="actions"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex gap-2"
          >
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={accept}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-primary text-black text-xs font-black"
            >
              <Check size={13} /> Accept
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={decline}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-white/10 text-white/50 text-xs font-semibold hover:border-red-500/30 hover:text-red-400 transition-colors"
            >
              <X size={13} /> Decline
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`text-center text-xs font-bold py-2 rounded-xl ${
              status === "accepted"
                ? "text-primary bg-primary/10"
                : "text-white/35 bg-white/5"
            }`}
          >
            {status === "accepted" ? "✅ Member added" : "✗ Declined"}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Messages Page ─────────────────────────────────────────────────────────────
export default function Messages() {
  const {
    data: conversations,
    isLoading: convLoading,
    refetch: refetchConvs,
  } = useGetConversations({
    query: {
      refetchInterval: 5000,
    },
  });
  const [activeId, setActiveId] = useState<number | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"direct" | "groups">("direct");
  const [searchQuery, setSearchQuery] = useState("");
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Fetch groups where user is a member
  const {
    data: myGroups,
    isLoading: groupsLoading,
    refetch: refetchGroups,
  } = useQuery({
    queryKey: ["myGroupChats"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/groups/my-chats`, {
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });
      if (!res.ok) return [];
      return (await res.json()) as any[];
    },
    refetchInterval: 5000,
  });

  // Listen to real-time events to refresh conversation and group lists immediately
  useEffect(() => {
    const handleLiveRefresh = () => {
      refetchConvs();
      refetchGroups();
    };

    window.addEventListener("motohippi_new_message", handleLiveRefresh);
    window.addEventListener("motohippi_new_group_message", handleLiveRefresh);
    window.addEventListener("motohippi_match_request", handleLiveRefresh);

    return () => {
      window.removeEventListener("motohippi_new_message", handleLiveRefresh);
      window.removeEventListener(
        "motohippi_new_group_message",
        handleLiveRefresh,
      );
      window.removeEventListener("motohippi_match_request", handleLiveRefresh);
    };
  }, [refetchConvs, refetchGroups]);

  const myGroupsList = Array.isArray(myGroups) ? myGroups : [];
  const conversationsList = Array.isArray(conversations) ? conversations : [];

  const totalDirectUnread = conversationsList.reduce(
    (acc, c) => acc + (c.unreadCount || 0),
    0,
  );
  const totalGroupUnread = myGroupsList.reduce(
    (acc, g) => acc + (g.unreadCount || 0),
    0,
  );

  const filteredConversations = conversationsList.filter((conv) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    const name = conv.participant?.name?.toLowerCase() || "";
    const lastMsg = conv.lastMessage?.toLowerCase() || "";
    return name.includes(query) || lastMsg.includes(query);
  });

  const filteredGroups = myGroupsList.filter((g) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    const name = g.name?.toLowerCase() || "";
    const lastMsg = g.lastMessage?.toLowerCase() || "";
    const city = g.city?.toLowerCase() || "";
    return (
      name.includes(query) || lastMsg.includes(query) || city.includes(query)
    );
  });

  // Support deep-link: /messages?conv=123 or /messages?groupId=123
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const convId = params.get("conv");
    const grpId = params.get("groupId") || params.get("group");
    if (grpId) {
      setActiveGroupId(parseInt(grpId, 10));
      setActiveId(null);
      setActiveTab("groups");
    } else if (convId) {
      setActiveId(parseInt(convId, 10));
      setActiveGroupId(null);
      setActiveTab("direct");
    }
  }, []);

  // Listen to popstate (browser back/forward button or URL updates)
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const convId = params.get("conv");
      const grpId = params.get("groupId") || params.get("group");
      if (grpId) {
        setActiveGroupId(parseInt(grpId, 10));
        setActiveId(null);
        setActiveTab("groups");
      } else if (convId) {
        setActiveId(parseInt(convId, 10));
        setActiveGroupId(null);
        setActiveTab("direct");
      } else {
        setActiveId(null);
        setActiveGroupId(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Track iOS Visual Viewport height and top offset so container moves in sync with visual viewport
  const [viewportState, setViewportState] = useState<{
    height: number;
    top: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;

    const handleUpdate = () => {
      if (window.visualViewport) {
        setViewportState({
          height: window.visualViewport.height,
          top: window.visualViewport.offsetTop,
        });
      }
    };

    window.visualViewport.addEventListener("resize", handleUpdate);
    window.visualViewport.addEventListener("scroll", handleUpdate);
    window.addEventListener("scroll", handleUpdate);
    handleUpdate();

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleUpdate);
        window.visualViewport.removeEventListener("scroll", handleUpdate);
      }
      window.removeEventListener("scroll", handleUpdate);
    };
  }, []);

  const openDirectChat = (id: number) => {
    setActiveId(id);
    setActiveGroupId(null);
    setActiveTab("direct");
    window.history.replaceState(null, "", `/messages?conv=${id}`);
    window.dispatchEvent(new Event("popstate"));
  };

  const openGroupChat = (id: number) => {
    setActiveGroupId(id);
    setActiveId(null);
    setActiveTab("groups");
    window.history.replaceState(null, "", `/messages?group=${id}`);
    window.dispatchEvent(new Event("popstate"));
  };

  const closeChat = () => {
    setActiveId(null);
    setActiveGroupId(null);
    window.history.replaceState(null, "", "/messages");
    window.dispatchEvent(new Event("popstate"));
  };

  const handleAcceptMatch = (convId: number) => {
    openDirectChat(convId);
    refetchConvs();
  };

  const handleStartDirectChat = async (targetUserId: number) => {
    if (targetUserId === user?.id) return;
    try {
      const res = await fetch(`${API_BASE}/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ otherUserId: targetUserId }),
      });
      if (res.ok) {
        const conv = await res.json();
        openDirectChat(conv.id);
        refetchConvs();
      }
    } catch {
      // Ignore
    }
  };

  const isChatOpen = !!activeId || !!activeGroupId;

  // Prevent background scrolling and window jumping on iOS when chat is open on mobile
  useEffect(() => {
    if (!isChatOpen) return;
    if (typeof window !== "undefined" && window.innerWidth >= 768) return;

    const originalOverflow = document.body.style.overflow;
    const originalPosition = document.body.style.position;
    const originalWidth = document.body.style.width;
    const originalHeight = document.body.style.height;

    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.width = "100%";
    document.body.style.height = "100%";

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.position = originalPosition;
      document.body.style.width = originalWidth;
      document.body.style.height = originalHeight;
    };
  }, [isChatOpen]);

  return (
    <div
      className={`flex ${isChatOpen ? "h-[100dvh]" : "h-[calc(100dvh-3.5rem-5rem)]"} md:h-svh overflow-hidden bg-[#FFDB58]`}
    >
      {/* Conversations / Groups Sidebar */}
      <div
        className={`w-full md:w-80 border-r border-white/5 bg-[#0e0e10] flex flex-col relative z-10 shrink-0 ${isChatOpen ? "hidden md:flex" : "flex"}`}
      >
        <div className="p-4 border-b border-white/5 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-black text-white tracking-tight">
              Messages
            </h2>
            <Button
              onClick={() => setCreateGroupOpen(true)}
              size="sm"
              className="h-8 px-3 rounded-full bg-primary text-black font-black text-xs hover:bg-primary/90 flex items-center gap-1 shadow-[0_0_12px_rgba(214,255,47,0.2)]"
            >
              <Plus size={14} /> New Group
            </Button>
          </div>

          {/* Direct vs Groups Segmented Control */}
          <div className="flex rounded-xl bg-card/70 p-1 border border-white/8">
            <button
              type="button"
              onClick={() => setActiveTab("direct")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "direct"
                  ? "bg-primary text-black shadow-sm font-black"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <MessageCircle size={13} />
              <span>Direct</span>
              {totalDirectUnread > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === "direct" ? "bg-black text-primary" : "bg-primary text-black"}`}
                >
                  {totalDirectUnread}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("groups")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "groups"
                  ? "bg-primary text-black shadow-sm font-black"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <Users size={13} />
              <span>Groups</span>
              {totalGroupUnread > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === "groups" ? "bg-black text-primary" : "bg-primary text-black"}`}
                >
                  {totalGroupUnread}
                </span>
              )}
            </button>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              size={16}
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "direct"
                  ? "Search messages or riders..."
                  : "Search group chats..."
              }
              className="pl-9 pr-9 bg-card/50 border-white/10 rounded-full h-10 text-xs"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>

        {/* ── Direct Chat Tab Content ────────────────────────────────────────── */}
        {activeTab === "direct" && (
          <>
            {/* Pending Ride Request Card Banner */}
            <PendingRequestsBanner onAccept={handleAcceptMatch} />

            <div className="flex-1 overflow-y-auto no-scrollbar p-2">
              {convLoading
                ? Array(5)
                    .fill(0)
                    .map((_, i) => (
                      <div key={i} className="flex gap-3 p-3">
                        <Skeleton className="w-12 h-12 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-1/2" />
                          <Skeleton className="h-3 w-full" />
                        </div>
                      </div>
                    ))
                : filteredConversations.map((conv) => {
                    let isJoinReq = false;
                    try {
                      const parsed = JSON.parse(conv.lastMessage ?? "");
                      if (parsed?.type === "group_join_request")
                        isJoinReq = true;
                    } catch {
                      /* plain text */
                    }

                    const isSelected = activeId === conv.id;

                    return (
                      <button
                        key={conv.id}
                        onClick={() => openDirectChat(conv.id)}
                        className={`w-full text-left p-3 rounded-2xl flex items-center gap-3 hover:bg-white/5 transition-all mb-1 ${
                          isSelected
                            ? "bg-primary/15 border border-primary/25 shadow-sm"
                            : "border border-transparent"
                        }`}
                      >
                        <div className="relative shrink-0">
                          <Avatar className="h-12 w-12 border border-white/10">
                            <AvatarImage
                              src={conv.participant?.avatarUrl || ""}
                            />
                            <AvatarFallback>
                              {conv.participant?.name?.charAt(0) ?? "U"}
                            </AvatarFallback>
                          </Avatar>
                          {conv.unreadCount ? (
                            <span className="absolute top-0 right-0 w-3 h-3 bg-primary rounded-full border-2 border-background animate-pulse" />
                          ) : null}
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <div className="flex justify-between items-center mb-1">
                            <h4
                              className={`font-bold text-sm truncate ${isSelected ? "text-primary" : "text-white"}`}
                            >
                              {conv.participant?.name}
                            </h4>
                            {conv.lastMessageAt && (
                              <span className="text-[10px] text-muted-foreground shrink-0">
                                {new Date(
                                  conv.lastMessageAt,
                                ).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs truncate ${conv.unreadCount ? "text-white font-semibold" : "text-muted-foreground"}`}
                          >
                            {isJoinReq
                              ? "🏍️ Join request"
                              : conv.lastMessage || "Say hello!"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
              {filteredConversations.length === 0 && !convLoading && (
                <div className="text-center p-8 text-muted-foreground text-sm">
                  {searchQuery
                    ? "No matching conversations found."
                    : "No direct conversations yet."}
                </div>
              )}
            </div>
          </>
        )}

        {/* ── Groups Tab Content ─────────────────────────────────────────────── */}
        {activeTab === "groups" && (
          <div className="flex-1 overflow-y-auto no-scrollbar p-2">
            {groupsLoading ? (
              Array(4)
                .fill(0)
                .map((_, i) => (
                  <div key={i} className="flex gap-3 p-3">
                    <Skeleton className="w-12 h-12 rounded-2xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                    </div>
                  </div>
                ))
            ) : filteredGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-primary">
                  <Users size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white">
                    No Group Chats Yet
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
                    Create a group for your riding club or join an existing
                    community.
                  </p>
                </div>
                <div className="flex flex-col gap-2 w-full mt-2">
                  <Button
                    onClick={() => setCreateGroupOpen(true)}
                    size="sm"
                    className="w-full h-9 rounded-full bg-primary text-black font-black text-xs hover:bg-primary/90 shadow-[0_0_12px_rgba(214,255,47,0.2)]"
                  >
                    <Plus size={13} className="mr-1" /> Create a Group
                  </Button>
                </div>
              </div>
            ) : (
              filteredGroups.map((group) => {
                const isSelected = activeGroupId === group.id;

                return (
                  <button
                    key={group.id}
                    onClick={() => openGroupChat(group.id)}
                    className={`w-full text-left p-3 rounded-2xl flex items-center gap-3 hover:bg-white/5 transition-all mb-1 ${
                      isSelected
                        ? "bg-primary/15 border border-primary/25 shadow-sm"
                        : "border border-transparent"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-12 h-12 rounded-2xl bg-card border border-white/10 overflow-hidden flex items-center justify-center">
                        {group.logoUrl ? (
                          <img
                            src={group.logoUrl}
                            alt={group.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-primary/10 flex items-center justify-center text-primary">
                            <Shield size={20} />
                          </div>
                        )}
                      </div>
                      {group.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-black rounded-full text-[10px] font-black flex items-center justify-center border-2 border-background shadow-md">
                          {group.unreadCount > 9 ? "9+" : group.unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <div className="flex justify-between items-center mb-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <h4
                            className={`font-bold text-sm truncate ${isSelected ? "text-primary" : "text-white"}`}
                          >
                            {group.name}
                          </h4>
                          {group.type === "private" && (
                            <Lock
                              size={11}
                              className="text-amber-400 shrink-0"
                            />
                          )}
                        </div>
                        {group.lastMessageAt && (
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {new Date(group.lastMessageAt).toLocaleDateString(
                              [],
                              { month: "short", day: "numeric" },
                            )}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs truncate ${group.unreadCount > 0 ? "text-white font-medium" : "text-muted-foreground"}`}
                      >
                        {group.lastMessage || "Start the ride conversation!"}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-primary/70 flex items-center gap-1">
                          <Users size={10} /> {group.membersCount || 1} riders
                        </span>
                        {group.city && (
                          <span className="text-[10px] text-muted-foreground/60">
                            • {group.city}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Chat Area with MotoHippi Doodle Wallpaper */}
      <div
        className={`flex flex-col relative overflow-hidden bg-background ${
          isChatOpen
            ? "max-md:fixed max-md:left-0 max-md:right-0 max-md:z-[60] flex md:relative md:flex-1 md:z-auto"
            : "hidden md:flex md:flex-1 md:relative"
        }`}
        style={
          isChatOpen &&
          typeof window !== "undefined" &&
          window.innerWidth < 768 &&
          viewportState
            ? {
                top: `${viewportState.top}px`,
                height: `${viewportState.height}px`,
                maxHeight: `${viewportState.height}px`,
              }
            : isChatOpen &&
                typeof window !== "undefined" &&
                window.innerWidth < 768
              ? { top: 0, bottom: 0 }
              : undefined
        }
      >
        {/* Doodle Wallpaper Layer */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none opacity-20 select-none"
          style={{ backgroundImage: `url('/chat_bg.png')` }}
        />
        {/* Ambient Dark Overlay for High Contrast */}
        <div className="absolute inset-0 bg-black/40 pointer-events-none" />

        {/* Content Container (Layered above wallpaper) */}
        <div className="relative z-0 flex-1 flex flex-col h-full overflow-hidden">
          {activeGroupId ? (
            <GroupChatView
              groupId={activeGroupId}
              onBack={closeChat}
              onStartDirectChat={handleStartDirectChat}
            />
          ) : activeId ? (
            <ChatView conversationId={activeId} onBack={closeChat} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4">
              <div className="w-20 h-20 rounded-3xl bg-white/5 flex items-center justify-center border border-white/10 shadow-inner backdrop-blur-sm">
                <MessageCircle size={32} className="opacity-40 text-primary" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-white font-bold text-base">
                  Select a conversation or group
                </p>
                <p className="text-xs text-muted-foreground">
                  Start chatting with fellow riders or community clubs
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Group Modal */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreated={(id) => {
          setCreateGroupOpen(false);
          openGroupChat(id);
          refetchGroups();
        }}
      />
    </div>
  );
}

// ─── Reply Components & Helpers ───────────────────────────────────────────────
interface ReplyTarget {
  id: number;
  senderName: string;
  content: string;
  messageType?: string;
}

function ReplyPreviewBar({
  replyTarget,
  onClear,
}: {
  replyTarget: ReplyTarget | null;
  onClear: () => void;
}) {
  return (
    <AnimatePresence>
      {replyTarget && (
        <motion.div
          initial={{ opacity: 0, height: 0, y: 8 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: 8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="overflow-hidden mb-2"
        >
          <div className="bg-card/95 border border-white/10 rounded-2xl px-3 py-2 flex items-center justify-between gap-3 backdrop-blur-md shadow-lg">
            <div className="flex items-center gap-2.5 overflow-hidden flex-1 border-l-2 border-primary pl-2.5">
              <CornerUpLeft size={15} className="text-primary shrink-0" />
              <div className="flex flex-col overflow-hidden min-w-0">
                <span className="text-[11px] font-bold text-primary truncate leading-tight">
                  Replying to {replyTarget.senderName}
                </span>
                <span className="text-xs text-muted-foreground truncate mt-0.5 leading-tight">
                  {formatChatMessagePreview(replyTarget.content, replyTarget.messageType)}
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClear}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-white hover:bg-white/10 shrink-0"
              title="Cancel reply"
            >
              <X size={15} />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function EditPreviewBar({
  editTarget,
  onClear,
}: {
  editTarget: { id: number; content: string } | null;
  onClear: () => void;
}) {
  return (
    <AnimatePresence>
      {editTarget && (
        <motion.div
          initial={{ opacity: 0, height: 0, y: 8 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: 8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="overflow-hidden mb-2"
        >
          <div className="bg-card/95 border border-primary/30 rounded-2xl px-3 py-2 flex items-center justify-between gap-3 backdrop-blur-md shadow-lg">
            <div className="flex items-center gap-2.5 overflow-hidden flex-1 border-l-2 border-primary pl-2.5">
              <Pencil size={15} className="text-primary shrink-0" />
              <div className="flex flex-col overflow-hidden min-w-0">
                <span className="text-[11px] font-bold text-primary truncate leading-tight">
                  Editing Message
                </span>
                <span className="text-xs text-muted-foreground truncate mt-0.5 leading-tight">
                  {editTarget.content}
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClear}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
              title="Cancel edit"
            >
              <X size={15} />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DeleteMessageModal({
  isOpen,
  isDeleting,
  onClose,
  onConfirm,
  isGroup = false,
}: {
  isOpen: boolean;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isGroup?: boolean;
}) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isDeleting && onClose()}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative z-10 w-full max-w-sm rounded-3xl bg-[#111317] border border-white/15 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-black text-white">Delete message?</h3>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                {isGroup
                  ? "Are you sure you want to delete this message? This action will remove it from the group chat."
                  : "Are you sure you want to delete this message? This action will remove it from the chat."}
              </p>
            </div>
            <div className="flex gap-2.5 justify-end pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white hover:bg-white/10 cursor-pointer disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={onConfirm}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-lg shadow-red-900/30 transition-colors"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                Delete
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function ImageLightboxModal({
  imageUrl,
  onClose,
}: {
  imageUrl: string | null;
  onClose: () => void;
}) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {imageUrl && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
        >
          <div
            className="relative max-w-4xl max-h-[90vh] flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute -top-12 right-0 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={imageUrl}
              alt="Enlarged preview"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/10"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface LocationMessagePayload {
  lat: number;
  lng: number;
  label?: string;
  address?: string;
  note?: string;
}

function parseLocationPayload(content?: string | null): LocationMessagePayload | null {
  if (!content || typeof content !== "string") return null;
  try {
    const parsed = JSON.parse(content);
    if (
      parsed &&
      typeof parsed.lat === "number" &&
      typeof parsed.lng === "number" &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng) &&
      parsed.lat >= -90 &&
      parsed.lat <= 90 &&
      parsed.lng >= -180 &&
      parsed.lng <= 180
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        label: typeof parsed.label === "string" ? parsed.label : undefined,
        address: typeof parsed.address === "string" ? parsed.address : undefined,
        note: typeof parsed.note === "string" ? parsed.note : undefined,
      };
    }
  } catch {
    // not location JSON
  }
  return null;
}

function getOsmEmbedUrl(lat: number, lng: number, delta = 0.008): string {
  const bbox = `${(lng - delta).toFixed(6)},${(lat - delta).toFixed(6)},${(lng + delta).toFixed(6)},${(lat + delta).toFixed(6)}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function getGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function formatChatMessagePreview(content: string, messageType?: string | null): string {
  if (
    messageType === "image" ||
    (typeof content === "string" &&
      content.startsWith("http") &&
      (content.includes("chat_images") || !!content.match(/\.(jpeg|jpg|gif|png|webp)/i)))
  ) {
    return "📷 Photo";
  }
  if (messageType === "location") {
    const loc = parseLocationPayload(content);
    return loc?.label ? `📍 ${loc.label}` : "📍 Location";
  }
  return content;
}

function LocationMessageCard({
  payload,
  isMe,
  createdAt,
}: {
  payload: LocationMessagePayload;
  isMe: boolean;
  createdAt: string;
}) {
  const mapsUrl = getGoogleMapsUrl(payload.lat, payload.lng);
  const title = payload.label || "Shared Location";

  return (
    <div
      className={`w-[255px] sm:w-[290px] max-w-full overflow-hidden rounded-2xl border shadow-lg ${
        isMe
          ? "border-primary/40 bg-[#141712]"
          : "border-white/10 bg-[#18181b]/95"
      }`}
    >
      {/* Interactive-style OpenStreetMap preview */}
      <div className="relative h-36 w-full bg-zinc-900 overflow-hidden">
        <iframe
          title={title}
          src={getOsmEmbedUrl(payload.lat, payload.lng)}
          className="w-full h-full border-0 pointer-events-none opacity-90"
          loading="lazy"
        />
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute inset-0 z-10"
          aria-label={`Open ${title} in Google Maps`}
        />
        <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white shadow">
          <MapPin size={11} className="text-primary shrink-0" />
          <span>Location</span>
        </div>
        <div className="absolute bottom-2 right-2 z-20 pointer-events-none px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-[10px] text-white/85 font-medium">
          {new Date(createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>

      {/* Place Metadata & Open in Maps Action */}
      <div className="p-3 space-y-2 text-left">
        <div>
          <p className="font-bold text-sm text-white truncate">{title}</p>
          {payload.address && payload.address !== title && (
            <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
              {payload.address}
            </p>
          )}
          <p className="text-[10px] text-white/45 font-mono mt-1">
            {payload.lat.toFixed(5)}, {payload.lng.toFixed(5)}
          </p>
        </div>

        {payload.note && (
          <p className="text-xs text-white/90 bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 italic break-words">
            "{payload.note}"
          </p>
        )}

        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-8 rounded-xl bg-primary text-black font-black text-xs hover:bg-primary/90 flex items-center justify-center gap-1.5 transition-colors shadow-sm"
        >
          <ExternalLink size={13} />
          Open in Maps
        </a>
      </div>
    </div>
  );
}

function ShareLocationModal({
  isOpen,
  onClose,
  onSendLocation,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSendLocation: (payload: LocationMessagePayload) => void;
}) {
  const [selectedLocation, setSelectedLocation] = useState<LocationMessagePayload | null>(null);
  const [note, setNote] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ lat: number; lng: number; label: string; address: string }>
  >([]);

  const fetchCurrentLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Location services are not supported in this browser. Search for a spot below.");
      return;
    }

    setIsLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        let label = "Current Location";
        let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const resolvedLabel =
              data?.name ||
              addr.road ||
              addr.neighbourhood ||
              addr.suburb ||
              addr.city ||
              addr.town ||
              addr.village ||
              addr.state;
            if (resolvedLabel) label = resolvedLabel;
            if (data?.display_name) address = data.display_name;
          }
        } catch {
          // Reverse geocode failed — coordinates still work cleanly
        }

        setSelectedLocation({ lat, lng, label, address });
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission denied. Allow access in browser settings or search a spot below.");
        } else if (err.code === err.TIMEOUT) {
          setGeoError("GPS timed out. Try again or search a location below.");
        } else {
          setGeoError("Unable to detect current location. Search a spot below.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    if (isOpen) {
      setNote("");
      setSearchQuery("");
      setSearchResults([]);
      fetchCurrentLocation();
    }
  }, [isOpen, fetchCurrentLocation]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const data = await res.json();
          const mapped = Array.isArray(data)
            ? data
                .map((item: any) => {
                  const lat = parseFloat(item.lat);
                  const lng = parseFloat(item.lon);
                  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
                  const full = String(item.display_name || "");
                  const shortLabel = full.split(",")[0]?.trim() || trimmed;
                  return { lat, lng, label: shortLabel, address: full };
                })
                .filter(Boolean)
            : [];
          setSearchResults(mapped as any);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery, isOpen]);

  if (typeof document === "undefined") return null;

  const handleConfirmSend = () => {
    if (!selectedLocation) return;
    const cleanNote = note.trim();
    onSendLocation({
      ...selectedLocation,
      ...(cleanNote ? { note: cleanNote } : {}),
    });
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-3xl bg-[#111317] border border-white/15 p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
                  <MapPin size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Share Location</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Send your live pin or search a meetup point
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-white/10 text-muted-foreground hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Place Search + GPS Refresh */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search meetup spot, landmark or city..."
                  className="pl-9 pr-8 bg-white/5 border-white/10 rounded-full h-10 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchResults([]);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={fetchCurrentLocation}
                disabled={isLocating}
                className="h-10 w-10 rounded-full shrink-0 border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-black cursor-pointer"
                title="Detect my current GPS location"
              >
                {isLocating ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <LocateFixed size={16} />
                )}
              </Button>
            </div>

            {/* Search Results Dropdown */}
            {(isSearching || searchResults.length > 0) && (
              <div className="rounded-2xl bg-black/50 border border-white/10 divide-y divide-white/5 max-h-40 overflow-y-auto no-scrollbar">
                {isSearching ? (
                  <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-primary" />
                    Searching places...
                  </div>
                ) : (
                  searchResults.map((item, idx) => (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedLocation(item);
                        setGeoError(null);
                        setSearchQuery("");
                        setSearchResults([]);
                      }}
                      className="w-full text-left px-3 py-2.5 hover:bg-white/5 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin size={14} className="text-primary shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{item.label}</p>
                        <p className="text-[10px] text-muted-foreground line-clamp-1">
                          {item.address}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Map Preview / Loading / Error */}
            {isLocating && !selectedLocation ? (
              <div className="h-44 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 size={22} className="animate-spin text-primary" />
                <span>Detecting your GPS location...</span>
              </div>
            ) : selectedLocation ? (
              <div className="space-y-2.5">
                <div className="relative h-44 w-full rounded-2xl overflow-hidden border border-white/10 bg-zinc-900">
                  <iframe
                    title="Location preview"
                    src={getOsmEmbedUrl(selectedLocation.lat, selectedLocation.lng)}
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white truncate">
                      📍 {selectedLocation.label || "Selected Location"}
                    </p>
                    <span className="text-[10px] font-mono text-primary shrink-0">
                      {selectedLocation.lat.toFixed(4)}, {selectedLocation.lng.toFixed(4)}
                    </span>
                  </div>
                  {selectedLocation.address && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-snug">
                      {selectedLocation.address}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-36 rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col items-center justify-center text-center gap-2">
                <MapPin size={22} className="text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  {geoError || "Search for a spot or tap the GPS button above."}
                </p>
              </div>
            )}

            {geoError && selectedLocation && (
              <p className="text-[11px] text-amber-400/90 px-1">{geoError}</p>
            )}

            {/* Optional Meetup Note */}
            <div>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="Add meetup note (optional, e.g. Gate 2 tea stall)"
                className="bg-white/5 border-white/10 rounded-xl h-10 text-xs"
              />
            </div>

            {/* Footer Actions */}
            <div className="flex gap-2.5 justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedLocation || isLocating}
                onClick={handleConfirmSend}
                className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-xs font-black text-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-lg shadow-primary/20"
              >
                <Send size={13} />
                Send Location
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function QuotedMessageCard({
  replyTo,
  isMe,
  onClick,
}: {
  replyTo?: ReplySnippet | null;
  isMe: boolean;
  onClick?: () => void;
}) {
  if (!replyTo) return null;

  const isImage =
    replyTo.messageType === "image" ||
    (typeof replyTo.content === "string" &&
      replyTo.content.startsWith("http") &&
      (replyTo.content.includes("chat_images") ||
        replyTo.content.match(/\.(jpeg|jpg|gif|png|webp)/i)));

  const isLocation = replyTo.messageType === "location";

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={`mb-2 p-2 rounded-xl cursor-pointer transition-all border-l-[3px] text-xs select-none flex items-center gap-2 ${
        isMe
          ? "bg-black/20 border-black/70 text-black hover:bg-black/30"
          : "bg-white/5 border-primary text-white hover:bg-white/10"
      }`}
    >
      <div className="flex-1 overflow-hidden min-w-0">
        <div className={`font-bold text-[11px] truncate ${isMe ? "text-black" : "text-primary"}`}>
          {replyTo.senderName || "Rider"}
        </div>
        <div className={`truncate mt-0.5 ${isMe ? "text-black/80 font-normal" : "text-white/70"}`}>
          {isImage || isLocation
            ? formatChatMessagePreview(replyTo.content, replyTo.messageType)
            : replyTo.content}
        </div>
      </div>
      {isImage && (
        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-white/10 bg-black/40">
          <img src={replyTo.content} alt="preview" className="w-full h-full object-cover" />
        </div>
      )}
    </div>
  );
}

function SwipeableMessageRow({
  children,
  onReply,
  onCopy,
  onEdit,
  onDelete,
  align = "right",
}: {
  children: React.ReactNode;
  onReply: () => void;
  onCopy?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  align?: "left" | "right";
}) {
  const isRight = align === "right";
  const x = useMotionValue(0);
  const [isPastThreshold, setIsPastThreshold] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const longPressTimerRef = useRef<any>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);

  // Smooth GPU-driven reply icon opacity & scale directly from x offset
  const iconOpacity = useTransform(
    x,
    isRight ? [-40, -10, 0] : [0, 10, 40],
    [1, 0.4, 0]
  );
  const iconScale = useTransform(
    x,
    isRight ? [-40, -10, 0] : [0, 10, 40],
    [1.1, 0.85, 0.5]
  );

  // Native mobile touch handlers for bulletproof swipe & long-press
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };

    longPressTimerRef.current = setTimeout(() => {
      if (typeof window !== "undefined" && navigator.vibrate) {
        navigator.vibrate(20);
      }
      setShowMobileMenu(true);
    }, 450);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartPos.current.x;
    const dy = touch.clientY - touchStartPos.current.y;

    // If scrolling vertically or dragging horizontally, cancel long-press
    if (Math.abs(dy) > 10 || Math.abs(dx) > 10) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPos.current = null;
  };

  const handleDrag = (_: any, info: { offset: { x: number } }) => {
    const ox = info.offset.x;
    // Right-aligned bubble swipes left (negative x), Left-aligned bubble swipes right (positive x)
    const active = isRight ? ox < -32 : ox > 32;
    setIsPastThreshold((prev) => (prev !== active ? active : prev));
  };

  const handleDragEnd = (_: any, info: { offset: { x: number } }) => {
    const ox = info.offset.x;
    const triggered = isRight ? ox < -32 : ox > 32;
    setIsPastThreshold(false);

    // Guaranteed imperative snap-back to origin x=0
    animate(x, 0, {
      type: "spring",
      stiffness: 600,
      damping: 35,
    });

    if (triggered) {
      if (typeof window !== "undefined" && navigator.vibrate) {
        navigator.vibrate(15);
      }
      onReply();
    }
  };

  return (
    <div
      className={`relative group/row w-full flex items-center my-0.5 ${
        isRight ? "justify-end" : "justify-start"
      }`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Mobile Long-Press Floating Action Sheet */}
      <AnimatePresence>
        {showMobileMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 5 }}
            transition={{ duration: 0.15 }}
            className={`absolute z-30 -top-10 ${
              isRight ? "right-2" : "left-2"
            } bg-zinc-900 border border-white/20 rounded-full px-2 py-1 shadow-2xl flex items-center gap-1 backdrop-blur-xl`}
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowMobileMenu(false);
                onReply();
              }}
              className="h-7 px-2.5 rounded-full text-xs font-semibold text-primary hover:bg-primary/20 flex items-center gap-1.5"
            >
              <CornerUpLeft size={13} />
              Reply
            </Button>
            {onCopy && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowMobileMenu(false);
                  onCopy();
                }}
                className="h-7 px-2.5 rounded-full text-xs font-semibold text-white/90 hover:bg-white/10"
              >
                Copy
              </Button>
            )}
            {onEdit && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowMobileMenu(false);
                  onEdit();
                }}
                className="h-7 px-2.5 rounded-full text-xs font-semibold text-white/90 hover:bg-white/10 flex items-center gap-1.5"
              >
                <Pencil size={12} className="text-primary" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowMobileMenu(false);
                  onDelete();
                }}
                className="h-7 px-2.5 rounded-full text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 flex items-center gap-1.5"
              >
                <Trash2 size={12} />
                Delete
              </Button>
            )}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setShowMobileMenu(false)}
              className="h-6 w-6 rounded-full text-muted-foreground hover:text-white"
            >
              <X size={12} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Hover Quick Action Buttons (Placed directly to the LEFT of outgoing messages) */}
      {isRight && (
        <div className="hidden md:flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-all duration-150 mr-2 shrink-0">
          {onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="h-7 w-7 rounded-full bg-zinc-800/90 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 shadow-md backdrop-blur-md transition-all active:scale-95 cursor-pointer"
              title="Delete message"
            >
              <Trash2 size={12} />
            </Button>
          )}
          {onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="h-7 w-7 rounded-full bg-zinc-800/90 hover:bg-primary/20 text-zinc-400 hover:text-primary border border-white/10 hover:border-primary/30 shadow-md backdrop-blur-md transition-all active:scale-95 cursor-pointer"
              title="Edit message"
            >
              <Pencil size={12} />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onReply}
            className="h-7 w-7 rounded-full bg-zinc-800/90 hover:bg-primary text-zinc-300 hover:text-black border border-white/20 hover:border-primary shadow-md backdrop-blur-md transition-all active:scale-95 cursor-pointer"
            title="Reply"
          >
            <CornerUpLeft size={13} />
          </Button>
        </div>
      )}

      {/* Message Bubble + Swipe Gesture Container */}
      <div className="relative max-w-[80%] md:max-w-[70%]">
        {/* Background Reply Icon (revealed behind the swiped bubble) */}
        <motion.div
          style={{
            opacity: iconOpacity,
            scale: iconScale,
          }}
          className={`absolute top-1/2 -translate-y-1/2 pointer-events-none z-0 ${
            isRight ? "right-2" : "left-2"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-md backdrop-blur-md transition-colors ${
              isPastThreshold
                ? "bg-primary/25 border-primary text-primary"
                : "bg-white/10 border-white/20 text-white"
            }`}
          >
            <CornerUpLeft size={16} />
          </div>
        </motion.div>

        {/* Swipeable Bubble Container */}
        <motion.div
          style={{ x }}
          drag="x"
          dragSnapToOrigin
          dragMomentum={false}
          dragConstraints={{
            left: isRight ? -80 : 0,
            right: isRight ? 0 : 80,
          }}
          dragElastic={0.25}
          dragTransition={{
            bounceStiffness: 600,
            bounceDamping: 35,
          }}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          className="z-10 w-full touch-pan-y"
        >
          {children}
        </motion.div>
      </div>

      {/* Desktop Hover Quick Action Button (Placed directly to the RIGHT of incoming messages) */}
      {!isRight && (
        <div className="hidden md:flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-all duration-150 ml-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onReply}
            className="h-7 w-7 rounded-full bg-zinc-800/90 hover:bg-primary text-zinc-300 hover:text-black border border-white/20 hover:border-primary shadow-md backdrop-blur-md transition-all active:scale-95 cursor-pointer"
            title="Reply"
          >
            <CornerUpLeft size={13} />
          </Button>
          {onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="h-7 w-7 rounded-full bg-zinc-800/90 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/10 hover:border-red-500/30 shadow-md backdrop-blur-md transition-all active:scale-95 cursor-pointer"
              title="Delete message"
            >
              <Trash2 size={12} />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Chat View with Real-Time WebSocket Support ─────────────────────────────────
function ChatView({
  conversationId,
  onBack,
}: {
  conversationId: number;
  onBack: () => void;
}) {
  const { data: initialMessages, isLoading } = useListMessages(conversationId);
  const sendMutation = useSendMessage();
  const { refetchUnread } = useUnreadCount();
  const { toast } = useToast();
  const [messagesList, setMessagesList] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [editTarget, setEditTarget] = useState<{ id: number; content: string } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<{ id: number } | null>(null);
  const [isDeletingMessage, setIsDeletingMessage] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { data: conversations } = useGetConversations();

  const conversationsList = Array.isArray(conversations) ? conversations : [];
  const conversation = conversationsList.find((c) => c.id === conversationId);
  const token = getToken();

  // Jump to quoted message with smooth scroll & highlight
  const handleJumpToMessage = (messageId: number) => {
    const element = document.getElementById(`msg-${messageId}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.classList.add("ring-2", "ring-primary", "transition-all", "duration-500");
      setTimeout(() => {
        element.classList.remove("ring-2", "ring-primary");
      }, 1500);
    } else {
      toast({
        title: "Earlier in Chat",
        description: "This message was sent earlier in the conversation history.",
      });
    }
  };

  // Handle incoming real-time WebSocket messages
  const handleNewMessage = (msg: ChatMessage) => {
    if (msg.conversationId === conversationId) {
      setMessagesList((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (msg.senderId !== user?.id) {
        playNotificationSound();
      }
      // Mark as read immediately when user is in active chat
      refetchUnread();
    }
  };

  const { isConnected, sendMessage } = useWebSocketChat(
    token,
    handleNewMessage,
  );

  useEffect(() => {
    if (Array.isArray(initialMessages)) {
      setMessagesList([...initialMessages].reverse());
      // Refetch unread count when messages are fetched (backend auto-marks them read)
      refetchUnread();
    }
  }, [initialMessages, refetchUnread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesList]);

  // Real-time listener for edited and deleted direct messages
  useEffect(() => {
    const handleEdited = (e: any) => {
      const msg = e.detail;
      if (msg && msg.conversationId === conversationId) {
        setMessagesList((prev) =>
          prev.map((m) =>
            m.id === msg.id ? { ...m, content: msg.content, isEdited: true } : m
          )
        );
      }
    };

    const handleDeleted = (e: any) => {
      const data = e.detail;
      if (data && data.conversationId === conversationId) {
        setMessagesList((prev) => prev.filter((m) => m.id !== data.messageId));
      }
    };

    window.addEventListener("motohippi_message_edited", handleEdited);
    window.addEventListener("motohippi_message_deleted", handleDeleted);
    return () => {
      window.removeEventListener("motohippi_message_edited", handleEdited);
      window.removeEventListener("motohippi_message_deleted", handleDeleted);
    };
  }, [conversationId]);

  const handleStartEdit = (msg: any) => {
    setReplyTarget(null);
    setEditTarget({ id: msg.id, content: msg.content });
    setText(msg.content);
    textInputRef.current?.focus();
  };

  const handleCancelEdit = () => {
    setEditTarget(null);
    setText("");
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    const trimmed = text.trim();
    if (!trimmed) {
      toast({ title: "Message cannot be empty", variant: "destructive" });
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch(`${API_BASE}/messages/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ content: trimmed }),
      });

      if (res.ok) {
        const updated = await res.json();
        setMessagesList((prev) =>
          prev.map((m) =>
            m.id === updated.id ? { ...m, content: updated.content, isEdited: true } : m
          )
        );
        setEditTarget(null);
        setText("");
        toast({ title: "Message edited" });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Failed to edit message",
          description: err.error || "Please try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Network error",
        description: "Could not reach server.",
        variant: "destructive",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!messageToDelete) return;
    const msgId = messageToDelete.id;
    setIsDeletingMessage(true);
    try {
      const res = await fetch(`${API_BASE}/messages/${msgId}`, {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });

      if (res.ok) {
        setMessagesList((prev) => prev.filter((m) => m.id !== msgId));
        setMessageToDelete(null);
        toast({ title: "Message deleted" });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Failed to delete message",
          description: err.error || "Please try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Network error",
        description: "Could not reach server.",
        variant: "destructive",
      });
    } finally {
      setIsDeletingMessage(false);
    }
  };

  const sendImageMessage = (s3Url: string) => {
    const sentViaWs = sendMessage(conversationId, s3Url, "image");
    if (!sentViaWs) {
      sendMutation.mutate(
        { conversationId, data: { content: s3Url, messageType: "image" } },
        {
          onSuccess: (data: any) => {
            if (data) {
              setMessagesList((prev) => [...prev, data]);
            }
          },
        },
      );
    }
  };

  const handleSendLocation = (payload: LocationMessagePayload) => {
    const serialized = JSON.stringify(payload);
    const replyId = replyTarget?.id ?? null;
    const sentViaWs = sendMessage(conversationId, serialized, "location", replyId);
    if (!sentViaWs) {
      sendMutation.mutate(
        {
          conversationId,
          data: { content: serialized, messageType: "location", replyToId: replyId } as any,
        },
        {
          onSuccess: (data: any) => {
            if (data) {
              setMessagesList((prev) => [...prev, data]);
            }
          },
        },
      );
    }
    setReplyTarget(null);
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `Image size is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed size is 3 MB.`,
        variant: "destructive",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await fetch(`${API_BASE}/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ image: base64, folder: "chat_images" }),
        });

        const data = await res.json();
        setIsUploadingImage(false);
        if (fileInputRef.current) fileInputRef.current.value = "";

        if (!res.ok || !data.url) {
          toast({
            title: "Upload Failed",
            description:
              data.error || data.message || "Failed to upload image to S3",
            variant: "destructive",
          });
          return;
        }

        // Send message with AWS S3 URL
        sendImageMessage(data.url);
      };
      reader.onerror = () => {
        setIsUploadingImage(false);
        toast({
          title: "Error",
          description: "Failed to read image file",
          variant: "destructive",
        });
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setIsUploadingImage(false);
      toast({
        title: "Upload Failed",
        description: err.message || "Failed to upload image",
        variant: "destructive",
      });
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (editTarget) {
      handleSaveEdit();
      return;
    }
    const cleanText = text.trim();
    if (!cleanText) return;

    const replyId = replyTarget?.id ?? null;

    // Try WebSocket real-time send first
    const sentViaWs = sendMessage(conversationId, cleanText, "text", replyId);
    if (!sentViaWs) {
      // Fallback to HTTP POST
      sendMutation.mutate(
        { conversationId, data: { content: cleanText, messageType: "text", replyToId: replyId } as any },
        {
          onSuccess: (data: any) => {
            if (data) {
              setMessagesList((prev) => [...prev, data]);
            }
          },
        },
      );
    }
    setText("");
    setReplyTarget(null);
  };

  return (
    <>
      {/* Header */}
      <div className="min-h-16 border-b border-white/5 bg-background/85 backdrop-blur-md flex items-center justify-between px-4 sticky top-0 z-10 shrink-0 pt-[env(safe-area-inset-top)] box-content">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden -ml-2"
            onClick={onBack}
          >
            <ChevronLeft size={24} />
          </Button>
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 border border-white/10">
              <AvatarImage src={conversation?.participant?.avatarUrl ?? ""} />
              <AvatarFallback>
                {conversation?.participant?.name?.charAt(0) ?? "U"}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm">
                  {conversation?.participant?.name ?? "Conversation"}
                </h3>
                {isConnected && (
                  <span
                    className="w-2 h-2 rounded-full bg-primary animate-pulse"
                    title="Connected to WebSocket"
                  />
                )}
              </div>
              <p className="text-[10px] text-muted-foreground">
                {isConnected ? "⚡ Live WebSocket" : "Rider"}
              </p>
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Info size={20} />
        </Button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 flex flex-col gap-3">
        {isLoading && (
          <div className="text-center text-muted-foreground text-sm py-8">
            Loading messages...
          </div>
        )}

        {messagesList.map((msg, index) => {
          let isJoinReq = false;
          try {
            const parsed = JSON.parse(msg.content);
            if (parsed?.type === "group_join_request") isJoinReq = true;
          } catch {
            /* plain text */
          }

          if (isJoinReq) {
            return (
              <GroupJoinRequestCard
                key={msg.id || index}
                payload={msg.content}
                conversationId={conversationId}
              />
            );
          }

          // Determine if message is an image or location
          const isImageMsg =
            msg.messageType === "image" ||
            (typeof msg.content === "string" &&
              msg.content.startsWith("http") &&
              (msg.content.includes("chat_images") ||
                msg.content.match(/\.(jpeg|jpg|gif|png|webp)/i)));
          const locationPayload =
            msg.messageType === "location"
              ? parseLocationPayload(msg.content)
              : null;
          const isLocationMsg = !!locationPayload;

          // Determine if sender is current logged in user
          const isMe = msg.senderId !== conversation?.participant?.id;

          return (
            <SwipeableMessageRow
              key={msg.id || index}
              align={isMe ? "right" : "left"}
              onReply={() => {
                const senderName = isMe
                  ? "Yourself"
                  : conversation?.participant?.name || "Rider";
                setReplyTarget({
                  id: msg.id,
                  senderName,
                  content: msg.content,
                  messageType: msg.messageType,
                });
                textInputRef.current?.focus();
              }}
              onCopy={
                !isImageMsg && typeof msg.content === "string"
                  ? () => {
                      if (navigator.clipboard) {
                        const textToCopy = locationPayload
                          ? `${locationPayload.label ? `${locationPayload.label} - ` : ""}${getGoogleMapsUrl(locationPayload.lat, locationPayload.lng)}`
                          : msg.content;
                        navigator.clipboard.writeText(textToCopy);
                        toast({
                          title: locationPayload
                            ? "Maps link copied"
                            : "Copied to clipboard",
                        });
                      }
                    }
                  : undefined
              }
              onEdit={
                isMe && !isImageMsg && !isLocationMsg
                  ? () => handleStartEdit(msg)
                  : undefined
              }
              onDelete={isMe ? () => setMessageToDelete({ id: msg.id }) : undefined}
            >
              <div
                id={`msg-${msg.id}`}
                className={`w-fit max-w-full rounded-2xl ${
                  isImageMsg || isLocationMsg
                    ? "p-0 bg-transparent"
                    : "px-4 py-2.5 text-sm leading-relaxed"
                } ${
                  isMe
                    ? isImageMsg || isLocationMsg
                      ? "rounded-tr-sm"
                      : "bg-primary text-black rounded-tr-sm font-medium shadow-[0_0_12px_rgba(214,255,47,0.15)]"
                    : isImageMsg || isLocationMsg
                      ? "rounded-tl-sm"
                      : "bg-[#18181b]/90 text-white rounded-tl-sm border border-white/10 backdrop-blur-sm shadow-md"
                }`}
              >
                {/* Quoted Reply Card */}
                <QuotedMessageCard
                  replyTo={msg.replyTo}
                  isMe={isMe}
                  onClick={() =>
                    msg.replyTo && handleJumpToMessage(msg.replyTo.id)
                  }
                />

                {locationPayload ? (
                  <LocationMessageCard
                    payload={locationPayload}
                    isMe={isMe}
                    createdAt={msg.createdAt}
                  />
                ) : isImageMsg ? (
                  <div className="relative group overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                    <img
                      src={msg.content}
                      alt="Shared Image"
                      onClick={() => setLightboxImageUrl(msg.content)}
                      className="max-h-[320px] w-full object-cover rounded-2xl cursor-pointer hover:opacity-95 transition-all block"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxImageUrl(msg.content)}
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-md"
                    >
                      <Maximize2 size={14} />
                    </button>
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[10px] text-white/90 font-medium border border-white/10 shadow-md pointer-events-none">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                ) : (
                  <>
                    {msg.content}
                    <div
                      className={`text-[10px] mt-1 px-1 opacity-60 ${isMe ? "text-right text-black/70" : "text-left text-white/50"}`}
                    >
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {msg.isEdited && (
                        <span className="italic ml-1 opacity-80">• edited</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </SwipeableMessageRow>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <div className="p-4 bg-background/85 backdrop-blur-md border-t border-white/5 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <EditPreviewBar
          editTarget={editTarget}
          onClear={handleCancelEdit}
        />
        <ReplyPreviewBar
          replyTarget={replyTarget}
          onClear={() => setReplyTarget(null)}
        />
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          className="hidden"
          onChange={handleImageSelect}
        />
        <form onSubmit={handleSend} className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={isUploadingImage || !!editTarget}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 w-11 md:h-12 md:w-12 rounded-full shrink-0 border-white/10 bg-white/5 hover:bg-white/10 text-white disabled:opacity-40 cursor-pointer"
            title="Send Image (Max 3MB)"
          >
            {isUploadingImage ? (
              <Loader2 size={18} className="animate-spin text-primary" />
            ) : (
              <ImageIcon size={18} />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={isUploadingImage || !!editTarget}
            onClick={() => setShowLocationModal(true)}
            className="h-11 w-11 md:h-12 md:w-12 rounded-full shrink-0 border-white/10 bg-white/5 hover:bg-white/10 hover:text-primary text-white disabled:opacity-40 cursor-pointer"
            title="Share Location"
          >
            <MapPin size={18} />
          </Button>

          <Input
            ref={textInputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => {
              if (window.scrollY !== 0) {
                window.scrollTo(0, 0);
              }
            }}
            placeholder={
              isUploadingImage
                ? "Uploading image to S3..."
                : editTarget
                  ? "Edit your message..."
                  : "Type a message..."
            }
            disabled={isUploadingImage || isSavingEdit}
            className="flex-1 bg-card/50 border-white/10 rounded-full h-12 px-4 text-base md:text-sm"
          />
          <Button
            type="submit"
            disabled={!text.trim() || isUploadingImage || isSavingEdit}
            size="icon"
            className="h-12 w-12 rounded-full shrink-0 shadow-lg shadow-primary/20 bg-primary text-black font-bold hover:bg-primary/90 cursor-pointer"
            title={editTarget ? "Save edit" : "Send message"}
          >
            {isSavingEdit ? (
              <Loader2 size={18} className="animate-spin" />
            ) : editTarget ? (
              <Check size={18} className="stroke-[2.5]" />
            ) : (
              <Send size={18} className="ml-0.5" />
            )}
          </Button>
        </form>
      </div>

      {/* Delete Message Confirmation Dialog */}
      <DeleteMessageModal
        isOpen={!!messageToDelete}
        isDeleting={isDeletingMessage}
        onClose={() => setMessageToDelete(null)}
        onConfirm={handleConfirmDelete}
        isGroup={false}
      />

      {/* Fullscreen Image Lightbox Modal */}
      <ImageLightboxModal
        imageUrl={lightboxImageUrl}
        onClose={() => setLightboxImageUrl(null)}
      />

      {/* Share Location Modal */}
      <ShareLocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onSendLocation={handleSendLocation}
      />
    </>
  );
}

// ─── Group Chat View with Real-Time WebSocket & Member Attribution ──────────────
function GroupChatView({
  groupId,
  onBack,
  onStartDirectChat,
}: {
  groupId: number;
  onBack: () => void;
  onStartDirectChat: (userId: number) => void;
}) {
  const { user } = useAuth();
  const token = getToken();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [messagesList, setMessagesList] = useState<GroupChatMessage[]>([]);
  const [text, setText] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [searchRiderQuery, setSearchRiderQuery] = useState("");
  const [searchingRiders, setSearchingRiders] = useState(false);
  const [riderSearchResults, setRiderSearchResults] = useState<any[]>([]);
  const [addingUserId, setAddingUserId] = useState<number | null>(null);
  const [editTarget, setEditTarget] = useState<{ id: number; content: string } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<{ id: number } | null>(null);
  const [isDeletingMessage, setIsDeletingMessage] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Jump to quoted message with smooth scroll & highlight
  const handleJumpToMessage = (messageId: number) => {
    const element = document.getElementById(`msg-${messageId}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.classList.add("ring-2", "ring-primary", "transition-all", "duration-500");
      setTimeout(() => {
        element.classList.remove("ring-2", "ring-primary");
      }, 1500);
    } else {
      toast({
        title: "Earlier in Group Chat",
        description: "This message was sent earlier in the conversation history.",
      });
    }
  };

  // Debounced search for riders to add
  useEffect(() => {
    if (searchRiderQuery.trim().length < 2) {
      setRiderSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearchingRiders(true);
      try {
        const res = await fetch(
          `${API_BASE}/users/search?q=${encodeURIComponent(searchRiderQuery)}`,
          {
            headers: { ...getAuthHeaders() },
            credentials: "include",
          },
        );
        if (res.ok) {
          const d = await res.json();
          setRiderSearchResults(Array.isArray(d) ? d : []);
        }
      } catch {
        // ignore
      } finally {
        setSearchingRiders(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchRiderQuery]);

  const handleAddMember = async (targetUser: any) => {
    setAddingUserId(targetUser.id);
    try {
      const res = await fetch(`${API_BASE}/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ userId: targetUser.id, role: "member" }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to add member");
      }
      toast({
        title: "🎉 Rider Added!",
        description: `${targetUser.name} has been added to ${groupDetails?.name || "the group"}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["groupMembers", groupId] });
      queryClient.invalidateQueries({ queryKey: ["groupDetails", groupId] });
      queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
    } catch (err: any) {
      toast({
        title: "Could not add rider",
        description: err?.message || "Failed to add rider to group",
        variant: "destructive",
      });
    } finally {
      setAddingUserId(null);
    }
  };

  // 1. Fetch Group Details
  const { data: groupDetails } = useQuery({
    queryKey: ["groupDetails", groupId],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/groups/${groupId}`, {
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });
      if (!res.ok) return null;
      return await res.json();
    },
  });

  // 2. Fetch Group Members
  const { data: groupMembers } = useQuery({
    queryKey: ["groupMembers", groupId],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/groups/${groupId}/members`, {
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });
      if (!res.ok) return [];
      return (await res.json()) as any[];
    },
  });

  // 3. Handle incoming group WebSocket message
  const handleNewGroupMessage = useCallback(
    (msg: GroupChatMessage) => {
      if (Number(msg.groupId) === Number(groupId)) {
        setMessagesList((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        if (msg.senderId !== user?.id) {
          playNotificationSound();
        }
        // Invalidate sidebar groups query to update lastMessage and reset unread
        queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
      }
    },
    [groupId, user?.id, queryClient],
  );

  // Listen to global window event dispatched by any active socket in the app
  useEffect(() => {
    const handleGlobalGroupMsg = (e: any) => {
      const msg = e.detail;
      if (msg) {
        handleNewGroupMessage(msg);
      }
    };
    window.addEventListener(
      "motohippi_new_group_message",
      handleGlobalGroupMsg,
    );
    return () => {
      window.removeEventListener(
        "motohippi_new_group_message",
        handleGlobalGroupMsg,
      );
    };
  }, [handleNewGroupMessage]);

  const { isConnected, sendGroupMessage } = useWebSocketChat(
    token,
    undefined,
    handleNewGroupMessage,
  );

  // 4. Fetch initial message history
  const fetchGroupMessages = async () => {
    setIsLoadingMessages(true);
    try {
      const res = await fetch(`${API_BASE}/groups/${groupId}/messages`, {
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setMessagesList([...data].reverse());
          queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
        }
      }
    } catch {
      // Ignore
    } finally {
      setIsLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchGroupMessages();
  }, [groupId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesList]);

  // Real-time listener for edited and deleted group messages
  useEffect(() => {
    const handleGroupEdited = (e: any) => {
      const msg = e.detail;
      if (msg && Number(msg.groupId) === Number(groupId)) {
        setMessagesList((prev) =>
          prev.map((m) =>
            m.id === msg.id ? { ...m, content: msg.content, isEdited: true } : m
          )
        );
      }
    };

    const handleGroupDeleted = (e: any) => {
      const data = e.detail;
      if (data && Number(data.groupId) === Number(groupId)) {
        setMessagesList((prev) => prev.filter((m) => m.id !== data.messageId));
      }
    };

    window.addEventListener("motohippi_group_message_edited", handleGroupEdited);
    window.addEventListener("motohippi_group_message_deleted", handleGroupDeleted);
    return () => {
      window.removeEventListener("motohippi_group_message_edited", handleGroupEdited);
      window.removeEventListener("motohippi_group_message_deleted", handleGroupDeleted);
    };
  }, [groupId]);

  const handleStartEdit = (msg: any) => {
    setReplyTarget(null);
    setEditTarget({ id: msg.id, content: msg.content });
    setText(msg.content);
    textInputRef.current?.focus();
  };

  const handleCancelEdit = () => {
    setEditTarget(null);
    setText("");
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    const trimmed = text.trim();
    if (!trimmed) {
      toast({ title: "Message cannot be empty", variant: "destructive" });
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch(`${API_BASE}/groups/${groupId}/messages/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ content: trimmed }),
      });

      if (res.ok) {
        const updated = await res.json();
        setMessagesList((prev) =>
          prev.map((m) =>
            m.id === updated.id ? { ...m, content: updated.content, isEdited: true } : m
          )
        );
        setEditTarget(null);
        setText("");
        toast({ title: "Message edited" });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Failed to edit message",
          description: err.error || "Please try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Network error",
        description: "Could not reach server.",
        variant: "destructive",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!messageToDelete) return;
    const msgId = messageToDelete.id;
    setIsDeletingMessage(true);
    try {
      const res = await fetch(`${API_BASE}/groups/${groupId}/messages/${msgId}`, {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
        credentials: "include",
      });

      if (res.ok) {
        setMessagesList((prev) => prev.filter((m) => m.id !== msgId));
        setMessageToDelete(null);
        toast({ title: "Message deleted" });
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Failed to delete message",
          description: err.error || "Please try again.",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Network error",
        description: "Could not reach server.",
        variant: "destructive",
      });
    } finally {
      setIsDeletingMessage(false);
    }
  };

  // 5. Send Image
  const handleSendImage = (s3Url: string) => {
    const sentViaWs = sendGroupMessage(groupId, s3Url, "image");
    if (!sentViaWs) {
      fetch(`${API_BASE}/groups/${groupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ content: s3Url, messageType: "image" }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.id) {
            setMessagesList((prev) => [...prev, data]);
            queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
          }
        })
        .catch(() => {});
    }
  };

  const handleSendLocation = (payload: LocationMessagePayload) => {
    const serialized = JSON.stringify(payload);
    const replyId = replyTarget?.id ?? null;
    const sentViaWs = sendGroupMessage(groupId, serialized, "location", replyId);
    if (!sentViaWs) {
      fetch(`${API_BASE}/groups/${groupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({
          content: serialized,
          messageType: "location",
          replyToId: replyId,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.id) {
            setMessagesList((prev) => [...prev, data]);
            queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
          }
        })
        .catch(() => {});
    }
    setReplyTarget(null);
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `Image size is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed size is 3 MB.`,
        variant: "destructive",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await fetch(`${API_BASE}/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ image: base64, folder: "chat_images" }),
        });

        const data = await res.json();
        setIsUploadingImage(false);
        if (fileInputRef.current) fileInputRef.current.value = "";

        if (!res.ok || !data.url) {
          toast({
            title: "Upload Failed",
            description:
              data.error || data.message || "Failed to upload image to S3",
            variant: "destructive",
          });
          return;
        }

        handleSendImage(data.url);
      };
      reader.onerror = () => {
        setIsUploadingImage(false);
        toast({
          title: "Error",
          description: "Failed to read image file",
          variant: "destructive",
        });
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setIsUploadingImage(false);
      toast({
        title: "Upload Failed",
        description: err.message || "Failed to upload image",
        variant: "destructive",
      });
    }
  };

  // 6. Send Text
  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (editTarget) {
      handleSaveEdit();
      return;
    }
    const cleanText = text.trim();
    if (!cleanText) return;

    const replyId = replyTarget?.id ?? null;

    const sentViaWs = sendGroupMessage(groupId, cleanText, "text", replyId);
    if (!sentViaWs) {
      fetch(`${API_BASE}/groups/${groupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        credentials: "include",
        body: JSON.stringify({ content: cleanText, messageType: "text", replyToId: replyId }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to send message");
          return data;
        })
        .then((data) => {
          if (data && data.id) {
            setMessagesList((prev) => {
              if (prev.some((m) => m.id === data.id)) return prev;
              return [...prev, data];
            });
            queryClient.invalidateQueries({ queryKey: ["myGroupChats"] });
          }
        })
        .catch((err: any) => {
          toast({
            title: "Could not send message",
            description:
              err?.message || "Please check your network connection.",
            variant: "destructive",
          });
        });
    }
    setText("");
    setReplyTarget(null);
  };

  const membersList = Array.isArray(groupMembers) ? groupMembers : [];

  return (
    <>
      {/* Group Chat Top Bar */}
      <div className="min-h-16 border-b border-white/5 bg-background/85 backdrop-blur-md flex items-center justify-between px-4 sticky top-0 z-10 shrink-0 pt-[env(safe-area-inset-top)] box-content">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden -ml-2"
            onClick={onBack}
          >
            <ChevronLeft size={24} />
          </Button>

          <div
            onClick={() => setShowMembersDrawer(true)}
            className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
          >
            <div className="w-10 h-10 rounded-2xl bg-card border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
              {groupDetails?.logoUrl ? (
                <img
                  src={groupDetails.logoUrl}
                  alt={groupDetails.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-primary/10 flex items-center justify-center text-primary">
                  <Shield size={18} />
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white truncate max-w-[200px] md:max-w-xs">
                  {groupDetails?.name ?? "Group Chat"}
                </h3>
                {isConnected && (
                  <span
                    className="w-2 h-2 rounded-full bg-primary animate-pulse"
                    title="Connected to WebSocket"
                  />
                )}
              </div>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                <span className="text-primary font-bold">
                  {membersList.length || groupDetails?.membersCount || 1} riders
                </span>
                <span>•</span>
                <span>Click for details</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setShowAddMemberModal(true)}
            className="h-8 px-3 rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-black font-bold text-xs flex items-center gap-1.5 transition-all shadow-[0_0_10px_rgba(214,255,47,0.15)]"
          >
            <UserPlus size={14} /> Add Riders
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowMembersDrawer(true)}
            className="rounded-full hover:bg-white/5 text-muted-foreground hover:text-white"
            title="Group Members & Info"
          >
            <Users size={19} />
          </Button>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 flex flex-col gap-3.5">
        {isLoadingMessages && (
          <div className="text-center text-muted-foreground text-sm py-8 flex flex-col items-center gap-2">
            <Loader2 size={20} className="animate-spin text-primary" />
            <span>Loading group messages...</span>
          </div>
        )}

        {messagesList.length === 0 && !isLoadingMessages && (
          <div className="flex-1 flex items-center justify-center flex-col gap-3 py-16 text-center">
            <div className="w-16 h-16 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Users size={28} />
            </div>
            <div>
              <h4 className="font-bold text-white text-base">
                Welcome to {groupDetails?.name || "the group"}!
              </h4>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                Say hello, plan weekend rides, or share photos from your recent
                road trips.
              </p>
            </div>
          </div>
        )}

        {messagesList.map((msg, index) => {
          const isImageMsg =
            msg.messageType === "image" ||
            (typeof msg.content === "string" &&
              msg.content.startsWith("http") &&
              (msg.content.includes("chat_images") ||
                msg.content.match(/\.(jpeg|jpg|gif|png|webp)/i)));
          const locationPayload =
            msg.messageType === "location"
              ? parseLocationPayload(msg.content)
              : null;
          const isLocationMsg = !!locationPayload;

          const isMe = msg.senderId === user?.id;
          const isGroupOwner = groupDetails?.createdById === user?.id;
          const canEdit = isMe && !isImageMsg && !isLocationMsg;
          const canDelete = isMe || isGroupOwner;

          return (
            <SwipeableMessageRow
              key={msg.id || index}
              align={isMe ? "right" : "left"}
              onReply={() => {
                const senderName = isMe
                  ? "Yourself"
                  : msg.sender?.name || "Rider";
                setReplyTarget({
                  id: msg.id,
                  senderName,
                  content: msg.content,
                  messageType: msg.messageType,
                });
                textInputRef.current?.focus();
              }}
              onCopy={
                !isImageMsg && typeof msg.content === "string"
                  ? () => {
                      if (navigator.clipboard) {
                        const textToCopy = locationPayload
                          ? `${locationPayload.label ? `${locationPayload.label} - ` : ""}${getGoogleMapsUrl(locationPayload.lat, locationPayload.lng)}`
                          : msg.content;
                        navigator.clipboard.writeText(textToCopy);
                        toast({
                          title: locationPayload
                            ? "Maps link copied"
                            : "Copied to clipboard",
                        });
                      }
                    }
                  : undefined
              }
              onEdit={canEdit ? () => handleStartEdit(msg) : undefined}
              onDelete={canDelete ? () => setMessageToDelete({ id: msg.id }) : undefined}
            >
              <div
                className={`flex flex-col w-full ${isMe ? "items-end" : "items-start"}`}
              >
                {/* Sender Name Attribution (for incoming group messages) */}
                {!isMe && (
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <Avatar className="h-4 w-4 border border-white/10 shrink-0">
                      <AvatarImage src={msg.sender?.avatarUrl ?? ""} />
                      <AvatarFallback className="text-[8px] bg-primary/20 text-primary">
                        {msg.sender?.name?.charAt(0) ?? "R"}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-black text-primary leading-none">
                      {msg.sender?.name ?? "Rider"}
                    </span>
                    {msg.sender?.vehicleType && (
                      <span className="text-[10px] text-muted-foreground/70 font-medium">
                        • {msg.sender.vehicleType}
                      </span>
                    )}
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  id={`msg-${msg.id}`}
                  className={`w-fit max-w-full rounded-2xl ${
                    isImageMsg || isLocationMsg
                      ? "p-0 bg-transparent"
                      : "px-4 py-2.5 text-sm leading-relaxed"
                  } ${
                    isMe
                      ? isImageMsg || isLocationMsg
                        ? "rounded-tr-sm"
                        : "bg-primary text-black rounded-tr-sm font-medium shadow-[0_0_12px_rgba(214,255,47,0.15)]"
                      : isImageMsg || isLocationMsg
                        ? "rounded-tl-sm"
                        : "bg-[#18181b]/90 text-white rounded-tl-sm border border-white/10 backdrop-blur-sm shadow-md"
                  }`}
                >
                  {/* Quoted Reply Card */}
                  <QuotedMessageCard
                    replyTo={msg.replyTo}
                    isMe={isMe}
                    onClick={() =>
                      msg.replyTo && handleJumpToMessage(msg.replyTo.id)
                    }
                  />

                  {locationPayload ? (
                    <LocationMessageCard
                      payload={locationPayload}
                      isMe={isMe}
                      createdAt={msg.createdAt}
                    />
                  ) : isImageMsg ? (
                    <div className="relative group overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                      <img
                        src={msg.content}
                        alt="Shared Image"
                        onClick={() => setLightboxImageUrl(msg.content)}
                        className="max-h-[320px] w-full object-cover rounded-2xl cursor-pointer hover:opacity-95 transition-all block"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxImageUrl(msg.content)}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-md"
                      >
                        <Maximize2 size={14} />
                      </button>
                      <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[10px] text-white/90 font-medium border border-white/10 shadow-md pointer-events-none">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                      <div
                        className={`text-[10px] mt-1 px-1 opacity-60 ${
                          isMe
                            ? "text-right text-black/70"
                            : "text-left text-white/50"
                        }`}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {msg.isEdited && (
                          <span className="italic ml-1 opacity-80">• edited</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </SwipeableMessageRow>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <div className="p-4 bg-background/85 backdrop-blur-md border-t border-white/5 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <EditPreviewBar
          editTarget={editTarget}
          onClear={handleCancelEdit}
        />
        <ReplyPreviewBar
          replyTarget={replyTarget}
          onClear={() => setReplyTarget(null)}
        />
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          className="hidden"
          onChange={handleImageSelect}
        />
        <form onSubmit={handleSend} className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={isUploadingImage || !!editTarget}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 w-11 md:h-12 md:w-12 rounded-full shrink-0 border-white/10 bg-white/5 hover:bg-white/10 text-white disabled:opacity-40 cursor-pointer"
            title="Share Ride Image (Max 3MB)"
          >
            {isUploadingImage ? (
              <Loader2 size={18} className="animate-spin text-primary" />
            ) : (
              <ImageIcon size={18} />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={isUploadingImage || !!editTarget}
            onClick={() => setShowLocationModal(true)}
            className="h-11 w-11 md:h-12 md:w-12 rounded-full shrink-0 border-white/10 bg-white/5 hover:bg-white/10 hover:text-primary text-white disabled:opacity-40 cursor-pointer"
            title="Share Location"
          >
            <MapPin size={18} />
          </Button>

          <Input
            ref={textInputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => {
              if (window.scrollY !== 0) {
                window.scrollTo(0, 0);
              }
            }}
            placeholder={
              isUploadingImage
                ? "Uploading to S3..."
                : editTarget
                  ? "Edit your message..."
                  : `Message ${groupDetails?.name || "group"}...`
            }
            disabled={isUploadingImage || isSavingEdit}
            className="flex-1 bg-card/50 border-white/10 rounded-full h-12 px-4 text-base md:text-sm"
          />
          <Button
            type="submit"
            disabled={!text.trim() || isUploadingImage || isSavingEdit}
            size="icon"
            className="h-12 w-12 rounded-full shrink-0 shadow-lg shadow-primary/20 bg-primary text-black font-bold hover:bg-primary/90 cursor-pointer"
            title={editTarget ? "Save edit" : "Send message"}
          >
            {isSavingEdit ? (
              <Loader2 size={18} className="animate-spin" />
            ) : editTarget ? (
              <Check size={18} className="stroke-[2.5]" />
            ) : (
              <Send size={18} className="ml-0.5" />
            )}
          </Button>
        </form>
      </div>

      {/* Members Drawer */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showMembersDrawer && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex justify-end"
                onClick={() => setShowMembersDrawer(false)}
              >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="w-full max-w-sm bg-background border-l border-white/10 h-full flex flex-col p-6 overflow-y-auto no-scrollbar shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <h3 className="font-black text-lg text-white">Group Info</h3>
                <button
                  onClick={() => setShowMembersDrawer(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Group Banner & Identity */}
              <div className="mt-4 flex flex-col items-center text-center">
                <div className="w-20 h-20 rounded-3xl bg-card border-2 border-primary/30 overflow-hidden shadow-xl mb-3 flex items-center justify-center">
                  {groupDetails?.logoUrl ? (
                    <img
                      src={groupDetails.logoUrl}
                      alt={groupDetails.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Shield size={36} className="text-primary" />
                  )}
                </div>
                <h4 className="font-black text-lg text-white leading-tight">
                  {groupDetails?.name}
                </h4>
                {groupDetails?.city && (
                  <p className="text-xs text-primary/80 flex items-center gap-1 mt-1 font-semibold">
                    <MapPin size={12} /> {groupDetails.city}
                  </p>
                )}
                {groupDetails?.description && (
                  <p className="text-xs text-muted-foreground mt-2 px-2 leading-relaxed">
                    {groupDetails.description}
                  </p>
                )}
              </div>

              {/* Members List */}
              <div className="mt-6 flex-1">
                <Button
                  onClick={() => setShowAddMemberModal(true)}
                  className="w-full h-9 rounded-xl bg-primary text-black font-black text-xs hover:bg-primary/90 flex items-center justify-center gap-2 mb-4 shadow-[0_0_12px_rgba(214,255,47,0.2)]"
                >
                  <UserPlus size={14} /> Add Riders to Group
                </Button>

                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                    Riders ({membersList.length})
                  </span>
                  <span className="text-[10px] text-primary font-bold">
                    {groupDetails?.type === "private"
                      ? "🔒 Private Club"
                      : "🌐 Public Group"}
                  </span>
                </div>

                <div className="space-y-2">
                  {membersList.map((m: any) => {
                    const isCurrentUser = m.userId === user?.id;
                    const isAdmin = m.role === "admin";

                    return (
                      <div
                        key={m.id || m.userId}
                        className="p-2.5 rounded-2xl bg-white/4 border border-white/5 flex items-center justify-between hover:bg-white/6 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-10 w-10 border border-white/10 shrink-0">
                            <AvatarImage src={m.user?.avatarUrl || ""} />
                            <AvatarFallback>
                              {m.user?.name?.charAt(0) ?? "R"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-white truncate">
                                {m.user?.name}
                              </p>
                              {isAdmin && (
                                <span className="px-1.5 py-0.2 rounded-full bg-primary/20 text-primary text-[9px] font-black flex items-center gap-0.5">
                                  <Crown size={9} /> Admin
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground truncate">
                              🏍️{" "}
                              {m.user?.vehicleType || m.vehicleType || "Rider"}
                            </p>
                          </div>
                        </div>

                        {!isCurrentUser && (
                          <Button
                            onClick={() => {
                              setShowMembersDrawer(false);
                              onStartDirectChat(m.userId);
                            }}
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2.5 rounded-full text-xs font-bold text-primary hover:bg-primary/10 hover:text-primary"
                          >
                            <MessageCircle size={14} className="mr-1" /> Chat
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* Fullscreen Image Lightbox Modal */}
      <ImageLightboxModal
        imageUrl={lightboxImageUrl}
        onClose={() => setLightboxImageUrl(null)}
      />

      {/* Add Riders Modal */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showAddMemberModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
                onClick={() => {
                  setShowAddMemberModal(false);
                  setSearchRiderQuery("");
                  setRiderSearchResults([]);
                }}
              >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-white/10 rounded-3xl w-full max-w-md p-6 shadow-2xl relative flex flex-col max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <UserPlus size={16} />
                  </div>
                  <div>
                    <h3 className="font-black text-base text-white">
                      Add Riders to Group
                    </h3>
                    <p className="text-[11px] text-muted-foreground truncate max-w-[240px]">
                      {groupDetails?.name || "Group Chat"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowAddMemberModal(false);
                    setSearchRiderQuery("");
                    setRiderSearchResults([]);
                  }}
                  className="p-1.5 rounded-full hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Search Input */}
              <div className="mt-4 relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={16}
                />
                <Input
                  value={searchRiderQuery}
                  onChange={(e) => setSearchRiderQuery(e.target.value)}
                  placeholder="Search by name, username, city or bike..."
                  className="pl-9 pr-9 bg-white/5 border-white/10 rounded-full h-11 text-xs"
                  autoFocus
                />
                {searchRiderQuery && (
                  <button
                    onClick={() => setSearchRiderQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Search Results List */}
              <div className="mt-4 flex-1 overflow-y-auto no-scrollbar space-y-2 min-h-[220px]">
                {searchingRiders ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
                    <Loader2 size={20} className="animate-spin text-primary" />
                    <span>Searching riders...</span>
                  </div>
                ) : searchRiderQuery.trim().length >= 2 &&
                  riderSearchResults.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground text-xs">
                    No riders found matching "{searchRiderQuery}".
                  </div>
                ) : searchRiderQuery.trim().length < 2 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
                    <Users size={28} className="text-white/20" />
                    <p className="text-xs text-muted-foreground">
                      Type 2 or more letters to search for riders
                    </p>
                  </div>
                ) : (
                  riderSearchResults.map((rider: any) => {
                    const isAlreadyMember = membersList.some(
                      (m: any) =>
                        m.userId === rider.id || m.user?.id === rider.id,
                    );
                    const isAddingThis = addingUserId === rider.id;

                    return (
                      <div
                        key={rider.id}
                        className="p-3 rounded-2xl bg-white/4 border border-white/5 flex items-center justify-between hover:bg-white/6 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-10 w-10 border border-white/10 shrink-0">
                            <AvatarImage src={rider.avatarUrl || ""} />
                            <AvatarFallback>
                              {rider.name?.charAt(0) ?? "R"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {rider.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              🏍️ {rider.vehicleType || "Rider"}
                              {rider.city ? ` • ${rider.city}` : ""}
                            </p>
                          </div>
                        </div>

                        {isAlreadyMember ? (
                          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-muted-foreground flex items-center gap-1">
                            <Check size={11} className="text-primary" /> Joined
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            disabled={isAddingThis}
                            onClick={() => handleAddMember(rider)}
                            className="h-8 px-3 rounded-full bg-primary text-black font-black text-xs hover:bg-primary/90 flex items-center gap-1 shadow-sm"
                          >
                            {isAddingThis ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <>
                                <Plus size={13} /> Add
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* Delete Message Confirmation Dialog */}
      <DeleteMessageModal
        isOpen={!!messageToDelete}
        isDeleting={isDeletingMessage}
        onClose={() => setMessageToDelete(null)}
        onConfirm={handleConfirmDelete}
        isGroup={true}
      />

      {/* Share Location Modal */}
      <ShareLocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onSendLocation={handleSendLocation}
      />
    </>
  );
}
