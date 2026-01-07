import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Gauge, ArrowLeft, Pencil, Megaphone, Copy, MoreVertical } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { CreateEventDialog } from "@/components/CreateEventDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { RunningEvent } from "@/types/events";

// Import event images
import hillTraining from "@/assets/events/hill-training.jpg";
import mountainRun from "@/assets/events/mountain-run.jpg";
import nightRun from "@/assets/events/night-run.jpg";
import parkRun from "@/assets/events/park-run.jpg";
import riversideRun from "@/assets/events/riverside-run.jpg";
import trackTraining from "@/assets/events/track-training.jpg";

const imageMap: Record<string, string> = {
  "/src/assets/events/hill-training.jpg": hillTraining,
  "/src/assets/events/mountain-run.jpg": mountainRun,
  "/src/assets/events/night-run.jpg": nightRun,
  "/src/assets/events/park-run.jpg": parkRun,
  "/src/assets/events/riverside-run.jpg": riversideRun,
  "/src/assets/events/track-training.jpg": trackTraining,
};

const EventDetail = () => {
  // Toggle comments feature temporarily without deleting code
  const SHOW_COMMENTS = true;
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [event, setEvent] = useState<RunningEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [isJoined, setIsJoined] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);
  const [announceLoading, setAnnounceLoading] = useState(false);
  const [announceDialogOpen, setAnnounceDialogOpen] = useState(false);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [comments, setComments] = useState<any[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [participants, setParticipants] = useState<any[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsDialogOpen, setParticipantsDialogOpen] = useState(false);

  // Report comment states
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportTargetComment, setReportTargetComment] = useState<any | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);

  useEffect(() => {
    if (id) {
      fetchEventDetail();
    }
  }, [id]);

  useEffect(() => {
    if (user && event) {
      checkIfJoined();
    }
  }, [user, event?.id]);

  useEffect(() => {
    if (event?.latitude && event?.longitude) {
      initMap();
    }
  }, [event?.latitude, event?.longitude]);

  const fetchEventDetail = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/get-event.php?id=${id}`, {
        method: "GET",
      });

      const data = await response.json();
      console.log('data', data);
      if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "載入活動失敗");
      }

      const eventData = data.data?.event;
      console.log('eventData', eventData);
      if (!eventData) {
        throw new Error("找不到活動");
      }

      const difficultyMap = ["輕鬆", "中等", "進階"];
      const formattedEvent: RunningEvent = {
        id: eventData.id,
        title: eventData.title,
        date: eventData.date,
        time: eventData.time,
        user_id: eventData.user_id,
        location: eventData.location,
        distance: eventData.distance,
        pace: eventData.pace,
        organizer: eventData.organizer,
        description: eventData.description,
        maxParticipants: parseInt(eventData.max_participants, 10),
        currentParticipants: eventData.current_participants || 0,
        image_url: eventData.img_url ? (imageMap[eventData.img_url] || eventData.img_url) : undefined,
        difficulty: (difficultyMap[eventData.difficulty] ?? "輕鬆") as "輕鬆" | "中等" | "進階",
        latitude: eventData.lat ? parseFloat(eventData.lat) : null,
        longitude: eventData.lng ? parseFloat(eventData.lng) : null,
        city: eventData.city || "",
        run_types: Array.isArray(eventData.run_types) ? eventData.run_types : [],
      };
      console.log('formattedEvent', formattedEvent);
      setEvent(formattedEvent);
      setParticipantCount(formattedEvent.currentParticipants || 0);
      // fetch comments for this event (disabled when SHOW_COMMENTS = false)
      if (SHOW_COMMENTS) fetchComments(formattedEvent.id);
    } catch (error: any) {
      toast({
        title: "載入失敗",
        description: error.message,
        variant: "destructive",
      });
      //navigate("/");
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async (eventId?: string) => {
    const idToUse = eventId ?? event?.id;
    if (!idToUse) return;
    setCommentsLoading(true);
    try {
      const resp = await fetch(`${import.meta.env.VITE_API_URL}/list-comments.php?event_id=${idToUse}`);
      const data = await resp.json().catch(() => ({}));
      console.log('fetch comments data', data);
      if (resp.ok && data.status === 'success') setComments(data.data?.comments || []);
      else setComments([]);
    } catch (err) {
      console.error('Failed to fetch comments', err);
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  const fetchParticipants = async (eventId?: string) => {
    const idToUse = eventId ?? event?.id;
    if (!idToUse) return;
    setParticipantsLoading(true);
    try {
      const resp = await fetch(`${import.meta.env.VITE_API_URL}/list-participants.php?event_id=${idToUse}`);
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.status === 'success') setParticipants(data.data?.participants || []);
      else setParticipants([]);
    } catch (err) {
      console.error('Failed to fetch participants', err);
      setParticipants([]);
    } finally {
      setParticipantsLoading(false);
    }
  };

  const openParticipantsDialog = async () => {
    if (!event?.id) return;
    setParticipantsDialogOpen(true);
    await fetchParticipants(event.id);
  };

  const openReportDialog = (comment: any) => {
    setReportTargetComment(comment);
    setReportReason('');
    setReportDialogOpen(true);
  };

  const submitReport = async () => {
    if (!reportTargetComment) return;
    setReportLoading(true);
    try {
      const reasonPayload = reportReason?.trim() || '';
      const resp = await fetch(`${import.meta.env.VITE_API_URL}/report-content.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
		  user_id: (user && user.id) ? user.id : null,
		  content_type: 2,
          content_id: reportTargetComment.id ?? reportTargetComment._tmpId,
          reason: reasonPayload || undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.status === 'error') throw new Error(data.message || '送出失敗，請稍後再試');

      toast({ title: '檢舉已送出', description: '管理員將會審核您的檢舉，感謝您的協助' });
      setReportDialogOpen(false);
    } catch (err: any) {
      console.error('Failed to report comment', err);
      toast({ title: '檢舉失敗', description: err?.message || '請稍後再試', variant: 'destructive' });
    } finally {
      setReportLoading(false);
    }
  };

  const checkIfJoined = async () => {
    if (!user || !event) return;

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/check-participant.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: event.id,
          user_id: user.id,
        }),
      });
      const data = await response.json();
      setIsJoined(data?.result?.is_joined || false);
    } catch (error) {
      console.error('Failed to check participant status:', error);
    }
  };

  const handleJoinEvent = async () => {
    if (!user) {
      toast({
        title: "需要登入",
        description: "請先登入才能報名活動",
      });
      return;
    }

    if (!event) return;

    // If user is not already joined, prevent joining when full.
    if (!isJoined && participantCount >= (event.maxParticipants || 0)) {
      toast({
        title: "活動已額滿",
        description: "此活動已達人數上限",
        variant: "destructive",
      });
      return;
    }

    setActionLoading(true);
    try {
      const endpoint = `${import.meta.env.VITE_API_URL}${isJoined ? '/cancel-participation.php' : '/join-event.php'}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: event.id,
          user_id: user.id,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.status === "error") {
        if (data.message?.includes("duplicate") || data.message?.includes("已報名")) {
          toast({
            title: "您已報名",
            description: "您已經報名過此活動了",
            variant: "destructive",
          });
          return;
        }
        throw new Error(data.message || "操作失敗");
      }

      if (isJoined) {
        setIsJoined(false);
        setParticipantCount(prev => prev - 1);
        toast({
          title: "已取消報名",
          description: "您已退出此活動",
        });
      } else {
        setIsJoined(true);
        setParticipantCount(prev => prev + 1);
        toast({
          title: "報名成功！",
          description: "期待與您一起奔跑！",
        });
      }
    } catch (error: any) {
      toast({
        title: "操作失敗",
        description: error.message || '請稍後再試',
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // open a dialog for posting an announcement (title + body) and submit to backend
  const submitAnnouncement = async () => {
    if (!user || !event) {
      toast({ title: '權限不足', description: '只有團長可以發布公告' });
      return;
    }

    if (!announceTitle.trim() || !announceBody.trim()) return;

    setAnnounceLoading(true);
    try {
      const resp = await fetch(`${import.meta.env.VITE_API_URL}/post-announcement.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: event.id, user_id: user.id, title: announceTitle.trim(), content: announceBody.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.status === 'error') throw new Error(data.message || '公告發布失敗');

      console.log('Announcement posted', data);
      toast({ title: '公告已發布' });
      // close and reset
      setAnnounceDialogOpen(false);
      setAnnounceTitle('');
      setAnnounceBody('');
    } catch (err: any) {
      console.error('Failed to post announcement', err);
      toast({ title: '發布失敗', description: err?.message || '請稍後再試', variant: 'destructive' });
    } finally {
      setAnnounceLoading(false);
    }
  };

  const handleDuplicateEvent = async () => {
    if (!event) return;
    try {
      const payload = {
        title: event.title,
        date: event.date,
        time: event.time,
        location: event.location,
        city: event.city,
        distance: event.distance,
        pace: event.pace,
        run_types: event.run_types || [],
        maxParticipants: event.maxParticipants,
        organizer: event.organizer,
        description: event.description,
      };
      const text = JSON.stringify(payload, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast({ title: '已複製活動資料到剪貼簿' });
      } else {
        // fallback: open prompt with content so user can copy
        window.prompt('請手動複製下面的活動資料：', text);
      }
    } catch (err: any) {
      console.error('Failed to copy event', err);
      toast({ title: '複製失敗', description: '無法複製至剪貼簿', variant: 'destructive' });
    }
  };

  const handlePostComment = async () => {
    if (!user) {
      toast({ title: '需要登入', description: '請先登入才能留言' });
      return;
    }
    if (!event) return;
    if (!commentText.trim()) return;

    setPostingComment(true);
    const payload = {
      event_id: event.id,
      user_id: user.id,
      content: commentText.trim(),
      display_name: user.name || '匿名',
      created_at: new Date().toISOString(),
    };

    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic = {
      ...payload,
      _tmpId: tmpId,
      isTemp: true,
    };
    setComments(prev => [optimistic as any, ...prev]);
    setCommentText('');

    try {
      console.log('posting comment with payload', payload);
      const resp = await fetch(`${import.meta.env.VITE_API_URL}/post-comment.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      console.log('post comment response', data);
      if (!resp.ok || data.status === 'error') throw new Error(data.message || '留言失敗');

      // if server returns the saved comment, replace optimistic
      const saved = data.data;
      console.log('post comment saved', saved);
      if (saved) {
        console.log('post comment saved', saved);
        setComments(prev => prev.map(c => (c._tmpId === tmpId ? saved : c)));
      } else {
        // otherwise refresh list
        await fetchComments(event.id);
      }

      toast({ title: '留言成功' });
    } catch (err: any) {
      console.error('Failed to post comment', err);
      toast({ title: '留言失敗', description: err?.message || '請稍後再試', variant: 'destructive' });
      // rollback optimistic (remove by _tmpId)
      setComments(prev => prev.filter(c => c._tmpId !== tmpId));
    } finally {
      setPostingComment(false);
    }
  };

  const initMap = () => {
    if (!event?.latitude || !event?.longitude) return;

    const container = document.getElementById('event-map');
    if (!container) return;

    const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    const existingScript = document.querySelector('#google-maps-script') as HTMLScriptElement | null;

    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'google-maps-script';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${googleApiKey}`;
      script.async = true;
      script.defer = true;
      script.onload = renderMap;
      document.body.appendChild(script);
    } else if ((window as any).google) {
      renderMap();
    } else {
      existingScript.addEventListener('load', renderMap);
    }

    function renderMap() {
      if (!container || !event?.latitude || !event?.longitude) return;

      mapRef.current = new google.maps.Map(container, {
        center: { lat: event.latitude, lng: event.longitude },
        zoom: 14,
        mapTypeControl: false,
        streetViewControl: false,
      });

      markerRef.current = new google.maps.Marker({
        position: { lat: event.latitude, lng: event.longitude },
        map: mapRef.current,
      });
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "輕鬆":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      case "中等":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
      case "進階":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">載入中...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">找不到活動</p>
      </div>
    );
  }

  const isAlmostFull = participantCount >= (event.maxParticipants || 0) * 0.8;
  const isFull = participantCount >= (event.maxParticipants || 0);
  const isCreator = Boolean(user && String(event.user_id) === String(user.id));
  const displayRunTypes = (event.run_types && event.run_types.length > 0) ? event.run_types : [];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回列表
          </Button>

          <div className="flex items-center gap-2">
            <CreateEventDialog
              event={event ? {
                ...event,
                // ensure numeric fields are strings for the form defaults
                maxParticipants: event.maxParticipants,
              } : undefined}
              mode="create"
              redirectTo="/"
            >
              <Button variant="outline" size="sm" onClick={(e) => e.stopPropagation()}>
                <Copy className="h-4 w-4 mr-2" />
                複製團練
              </Button>
            </CreateEventDialog>
            {isCreator && (
              <>
                <Button variant="outline" size="sm" onClick={() => setAnnounceDialogOpen(true)} disabled={announceLoading}>
                  <Megaphone className="h-4 w-4 mr-2" />
                  {announceLoading ? '發布中...' : '發布公告'}
                </Button>
                <CreateEventDialog event={event} mode="edit">
                  <Button variant="outline" size="sm">
                    <Pencil className="h-4 w-4 mr-2" />
                    編輯活動
                  </Button>
                </CreateEventDialog>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Announcement Dialog */}
      <Dialog open={announceDialogOpen} onOpenChange={(v) => setAnnounceDialogOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              <DialogTitle>發布團長公告</DialogTitle>
            </div>
            <DialogDescription>請輸入公告標題與內容，發布後會通知所有參與者。</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1 block">標題</label>
              <Input value={announceTitle} onChange={(e) => setAnnounceTitle(e.target.value)} placeholder="公告標題" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">內文</label>
              <Textarea value={announceBody} onChange={(e) => setAnnounceBody(e.target.value)} placeholder="公告內容" />
            </div>
          </div>

          <DialogFooter>
            <div className="flex w-full justify-end gap-2">
              <Button variant="outline" onClick={() => setAnnounceDialogOpen(false)} disabled={announceLoading}>取消</Button>
              <Button onClick={submitAnnouncement} disabled={announceLoading || !announceTitle.trim() || !announceBody.trim()}>
                {announceLoading ? '發布中...' : '發布'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Comment Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={(v) => setReportDialogOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>檢舉留言</DialogTitle>
            <DialogDescription>選擇檢舉類型，我們會審核處理。</DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input type="radio" name="reportReason" value="垃圾內容" checked={reportReason === '垃圾內容'} onChange={() => setReportReason('垃圾內容')} />
                <span>垃圾內容</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="reportReason" value="辱罵或仇恨言論" checked={reportReason === '辱罵或仇恨言論'} onChange={() => setReportReason('辱罵或仇恨言論')} />
                <span>辱罵或仇恨言論</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="reportReason" value="不實資訊" checked={reportReason === '不實資訊'} onChange={() => setReportReason('不實資訊')} />
                <span>不實資訊</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="reportReason" value="侵犯版權" checked={reportReason === '侵犯版權'} onChange={() => setReportReason('侵犯版權')} />
                <span>侵犯版權</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="reportReason" value="其他不當內容" checked={reportReason === '其他不當內容'} onChange={() => setReportReason('其他不當內容')} />
                <span>其他不當內容</span>
              </label>
            </div>

            {/* target comment display removed as requested */}
          </div>

          <DialogFooter>
            <div className="flex w-full justify-end gap-2">
              <Button variant="outline" onClick={() => setReportDialogOpen(false)} disabled={reportLoading}>取消</Button>
              <Button onClick={submitReport} disabled={reportLoading || !reportReason}>
                {reportLoading ? '送出中...' : '送出檢舉'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Participants Dialog */}
      <Dialog open={participantsDialogOpen} onOpenChange={(v) => setParticipantsDialogOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>參與者名單</DialogTitle>
            <DialogDescription>列出所有已報名的跑友</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 max-h-[60vh] overflow-auto">
            {participantsLoading ? (
              <p className="text-muted-foreground">載入中...</p>
            ) : participants.length === 0 ? (
              <p className="text-muted-foreground">目前尚無參與者</p>
            ) : (
              participants.map((p: any) => (
                <div key={p.id ?? p.user_id ?? Math.random()} className="flex items-center gap-3 p-2 bg-card rounded">
                  {p.avatar ? (
                    <img src={p.avatar} alt={p.display_name} className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-sm text-muted-foreground">{(p.display_name || '匿名').slice(0,1)}</div>
                  )}
                  <div>
                    <div className="font-medium">{p.display_name || '匿名'}</div>
                    <div className="text-xs text-muted-foreground">{p.joined_at ? new Date(p.joined_at).toLocaleString() : ''}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setParticipantsDialogOpen(false)}>關閉</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Event Image */}
      {event.image_url && (
        <div className="w-full flex justify-center mb-6">
          <div className="max-w-[800px] w-full h-[250px] overflow-hidden rounded-md shadow-sm">
            <img
              src={event.image_url}
              alt={event.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="w-full flex justify-center">
        <div className="max-w-[800px] w-full px-4 py-8">
          {/* Title Section */}
          <div className="mb-8">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex-1">
                <h1 className="text-4xl font-bold text-foreground mb-2">{event.title}</h1>
                <p className="text-lg text-muted-foreground">主辦：{event.organizer}</p>
              </div>
              <Badge className={getDifficultyColor(event.difficulty || "輕鬆")}>
                {event.difficulty}
              </Badge>
            </div>

            {/* Run Types */}
            {displayRunTypes.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {displayRunTypes.map((type) => (
                  <Badge key={type} variant="secondary" className="bg-primary/10 text-primary">
                    {type}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="flex items-start gap-3 p-4 bg-card rounded-lg border border-border">
              <Calendar className="h-5 w-5 text-primary mt-1" />
              <div>
                <h3 className="font-semibold mb-1">日期時間</h3>
                <p className="text-muted-foreground">{event.date}</p>
                <p className="text-muted-foreground">{event.time}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 bg-card rounded-lg border border-border">
              <MapPin className="h-5 w-5 text-primary mt-1" />
              <div>
                <h3 className="font-semibold mb-1">集合點</h3>
                <p className="text-muted-foreground">{event.location}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 bg-card rounded-lg border border-border">
              <Gauge className="h-5 w-5 text-primary mt-1" />
              <div>
                <h3 className="font-semibold mb-1">距離 / 配速</h3>
                <p className="text-muted-foreground">{event.distance} | {event.pace}</p>
              </div>
            </div>

            <div
              className="flex items-start gap-3 p-4 bg-card rounded-lg border border-border cursor-pointer"
              role="button"
              tabIndex={0}
              onClick={openParticipantsDialog}
            >
              <Users className="h-5 w-5 text-primary mt-1" />
              <div>
                <h3 className="font-semibold mb-1">參與人數</h3>
                <span className={`text-left ${isAlmostFull ? "text-accent font-medium" : "text-muted-foreground"}`}>
                  {participantCount}/{event.maxParticipants} 人
                </span>
              </div>
            </div>
          </div>

          {/* Description */}
          {event.description && (
            <div className="mb-8 p-6 bg-card rounded-lg border border-border">
              <h3 className="font-semibold text-lg mb-3">活動描述</h3>
              <p className="text-muted-foreground whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {/* Map */}
          {event.latitude && event.longitude && (
            <div className="mb-8">
              <h3 className="font-semibold text-lg mb-4">集合點位置</h3>
              <div id="event-map" className="w-full h-[400px] rounded-lg border border-border" />
            </div>
          )}

          {/* Comments Section (temporarily hidden) */}
          {SHOW_COMMENTS ? (
            <div className="mb-12">
              <h3 className="font-semibold text-lg mb-4">留言 (Comments)</h3>

              <div className="mb-4">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={3}
                  className="w-full p-3 border border-border rounded-md bg-card text-card-foreground"
                  placeholder={user ? '留下你的留言...' : '請先登入才能留言'}
                  disabled={!user || postingComment}
                />
                <div className="flex justify-end mt-2">
                  <Button size="sm" onClick={handlePostComment} disabled={!user || postingComment || !commentText.trim()}>
                    {postingComment ? '發表中...' : '發表留言'}
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                {commentsLoading ? (
                  <p className="text-muted-foreground">載入留言中...</p>
                ) : comments.length === 0 ? (
                  <p className="text-muted-foreground">目前還沒有留言，快來搶頭香！</p>
                ) : (
                  comments.map((c, idx) => {
                    const key = String(c.id ?? c._tmpId ?? `tmp-${idx}-${c.created_at ?? Date.now()}`);
                    return (
                        <div key={key} className="p-4 bg-card rounded-md border border-border">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="text-sm font-medium">{c.display_name || c.user_name || '匿名'}</div>
                              <div className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              {/* actions menu */}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button size="icon" variant="ghost" aria-label="更多選項">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => openReportDialog(c)}>檢舉</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          <div className="mt-2 text-card-foreground whitespace-pre-wrap">{c.content}</div>
                        </div>
                      )
                  })
                )}
              </div>
            </div>
          ) : null}

          {/* Action Button */}
          <div className="sticky bottom-0 bg-background/80 backdrop-blur-sm border-t border-border py-4 -mx-4 px-4">
            <Button
              className="w-full bg-[linear-gradient(135deg,hsl(var(--primary)),hsl(var(--accent)))] hover:opacity-90 text-primary-foreground font-medium text-lg py-6"
              onClick={handleJoinEvent}
              disabled={actionLoading || (!isJoined && isFull)}
            >
              {actionLoading ? "處理中..." : isJoined ? "取消報名" : isFull ? "活動已額滿" : "我要參加"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetail;
