import { useState, useMemo, useEffect } from "react";
import { RunningEventCard } from "@/components/RunningEventCard";
import { CreateEventDialog } from "@/components/CreateEventDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sparkles, Calendar, Filter, LogOut, List, Map } from "lucide-react";
import useIsEmbedded from "@/hooks/useIsEmbedded";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
// Supabase removed: use server API endpoints instead
import { useToast } from "@/hooks/use-toast";
import heroImage from "@/assets/hero-runners.jpg";
import RunningEventsMap from "@/components/RunningEventsMap";

// Import event images
import hillTraining from "@/assets/events/hill-training.jpg";
import mountainRun from "@/assets/events/mountain-run.jpg";
import nightRun from "@/assets/events/night-run.jpg";
import parkRun from "@/assets/events/park-run.jpg";
import riversideRun from "@/assets/events/riverside-run.jpg";
import trackTraining from "@/assets/events/track-training.jpg";

// Image mapping for existing events
const imageMap: Record<string, string> = {
  "/src/assets/events/hill-training.jpg": hillTraining,
  "/src/assets/events/mountain-run.jpg": mountainRun,
  "/src/assets/events/night-run.jpg": nightRun,
  "/src/assets/events/park-run.jpg": parkRun,
  "/src/assets/events/riverside-run.jpg": riversideRun,
  "/src/assets/events/track-training.jpg": trackTraining,
};

const Index = () => {
  const { user, signOut } = useAuth();
  const isEmbedded = useIsEmbedded();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [timeSort, setTimeSort] = useState<string>("nearest");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    setLoading(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/list-recent-events.php`, {
        method: "GET",
      });

      const data = await response.json();
      if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "載入活動失敗");
      }

      const events = data.data?.events || [];
	  console.log('events', events);
      const difficultyMap = ["輕鬆", "中等", "進階"];
      const eventsWithCounts = events.map((event: any) => ({
        id: event.id,
        title: event.title,
        date: event.date,
        time: event.time,
		user_id: event.user_id,
        location: event.location,
        distance: event.distance,
        pace: event.pace,
        organizer: event.organizer,
        description: event.description,
        maxParticipants: parseInt(event.max_participants, 10),
        currentParticipants: event.current_participants || 0,
        image_url: event.img_url ? (imageMap[event.img_url] || event.img_url) : undefined,
        status: event.status,
        difficulty: difficultyMap[event.difficulty] ?? "未知",
        latitude: event.lat ? parseFloat(event.lat) : null,
        longitude: event.lng ? parseFloat(event.lng) : null,
		city: event.city || "", 
		run_types: Array.isArray(event.run_types) ? event.run_types : [],
      }));

      setEvents(eventsWithCounts);
    } catch (error: any) {
      toast({
        title: "載入失敗",
        description: error.message || "無法取得活動資料",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredAndSortedEvents = useMemo(() => {
    let filtered = [...events];

    // 縣市篩選
    if (cityFilter !== "all") {
      filtered = filtered.filter((event) => {
        const raw = String(event.city || "");
        const normalize = (s: string) => s.replace(/台/g, '臺').trim();
        return normalize(raw).includes(normalize(String(cityFilter)));
      });
    }

    // 難度篩選
    if (difficultyFilter !== "all") {
      filtered = filtered.filter((event) => event.difficulty === difficultyFilter);
    }

    // 時間排序
    filtered.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return timeSort === "nearest" ? dateA - dateB : dateB - dateA;
    });

    return filtered;
  }, [events, difficultyFilter, timeSort, cityFilter]);
  
  const cityOptions = useMemo(() => {
    return [
      '臺北市','新北市','基隆市','桃園市','新竹市','新竹縣','苗栗縣','臺中市','彰化縣','南投縣',
      '雲林縣','嘉義市','嘉義縣','臺南市','高雄市','屏東縣','宜蘭縣','花蓮縣','臺東縣','澎湖縣','金門縣','連江縣'
    ];
  }, [events]);

  const LOGIN_URL = "../artapp/login.php?redirect=1";
  const SIGNUP_URL = "../artapp/signup.php?redirect=1";

  return (
    <div className="min-h-screen bg-[var(--gradient-hero)]">
      {!isEmbedded && (
        /* Header with Auth */
        <header className="container mx-auto px-4 py-4 flex justify-end gap-2">
          {user ? (
            <>
              <span className="text-sm text-muted-foreground self-center">
                {user.name}
              </span>
              <Button variant="outline" size="sm" onClick={() => signOut()}>
                <LogOut className="h-4 w-4 mr-2" />
                登出
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => { window.location.href = LOGIN_URL; }}
              >
                登入
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { window.location.href = SIGNUP_URL; }}
              >
                註冊
              </Button>
            </>
          )}
        </header>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background/80 z-10" />
        <img 
          src={heroImage} 
          alt="Runners training together" 
          className="w-full h-[500px] object-cover"
        />
        <div className="absolute inset-0 z-20 flex items-center justify-center">
          <div className="container mx-auto px-4 text-center">
            <div className="inline-flex items-center gap-2 bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-full px-4 py-2 mb-6">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground">一起奔跑，突破自我</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-4 drop-shadow-lg">
              找到你的跑步夥伴
            </h1>
            <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto drop-shadow">
              加入跑團訓練，與志同道合的跑者一起追求目標，享受每一步的快樂
            </p>
            <div className="flex gap-4 justify-center">
              <Button 
                size="lg" 
                className="bg-[linear-gradient(135deg,hsl(var(--primary)),hsl(var(--accent)))] hover:opacity-90 text-primary-foreground font-semibold shadow-lg"
                onClick={() => document.getElementById('events-section')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <Calendar className="mr-2 h-5 w-5" />
                瀏覽團練活動
              </Button>
              <CreateEventDialog>
                <Button 
                  size="lg"
                  variant="outline"
                  className="bg-white border-white text-primary hover:bg-white/90 font-semibold shadow-lg"
                  onClick={(e) => {
                    if (!user) {
                      e.preventDefault(); 
                      toast({
                        title: "需要登入",
                        description: "請先登入才能發起團練活動",
                      });
                      return;
                    }
                  }}
                >
                  <Sparkles className="mr-2 h-5 w-5" />
                  發起團練活動
                </Button>
              </CreateEventDialog>
            </div>
          </div>
        </div>
      </section>

      {/* Events Section */}
      <section id="events-section" className="container mx-auto px-4 py-16">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-3">即將開始的團練</h2>
          <p className="text-muted-foreground">選擇適合你的訓練，立即報名參加</p>
        </div>

        {/* View Controls */}
        <div className="flex flex-wrap gap-4 mb-8 p-4 bg-card rounded-lg border border-border">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">篩選條件：</span>
          </div>
          
          <div className="flex flex-wrap gap-4 flex-1">
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground whitespace-nowrap">難度</label>
              <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  <SelectItem value="輕鬆">輕鬆</SelectItem>
                  <SelectItem value="中等">中等</SelectItem>
                  <SelectItem value="進階">進階</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground whitespace-nowrap">縣市</label>
              <Select value={cityFilter} onValueChange={setCityFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  {cityOptions.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground whitespace-nowrap">排序</label>
              <Select value={timeSort} onValueChange={setTimeSort}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nearest">時間最近</SelectItem>
                  <SelectItem value="farthest">時間最遠</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* View Mode Toggle */}
          <div className="flex gap-2">
            <Button
              variant={viewMode === "list" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4 mr-2" />
              列表
            </Button>
            <Button
              variant={viewMode === "map" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("map")}
            >
              <Map className="h-4 w-4 mr-2" />
              地圖
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">載入中...</p>
          </div>
        ) : viewMode === "list" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAndSortedEvents.length > 0 ? (
              filteredAndSortedEvents.map((event) => (
                <RunningEventCard key={event.id} event={event} />
              ))
            ) : (
              <div className="col-span-full text-center py-12">
                <p className="text-muted-foreground text-lg">沒有符合條件的團練活動</p>
              </div>
            )}
          </div>
        ) : (
          <RunningEventsMap events={filteredAndSortedEvents} />
        )}
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="bg-card rounded-2xl p-12 text-center shadow-[var(--shadow-card)] border border-border">
          <h2 className="text-3xl font-bold text-card-foreground mb-4">
            想要發起自己的團練？
          </h2>
          <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
            建立專屬於你的跑團活動，邀請更多跑友一起訓練成長
          </p>
          <CreateEventDialog>
            <Button 
              size="lg"
              variant="outline"
              className="border-primary text-primary hover:bg-primary hover:text-primary-foreground"
              onClick={(e) => {
                if (!user) {
                  e.preventDefault(); 
                  toast({
                    title: "需要登入",
                    description: "請先登入才能發起團練活動",
                  });
                  return;
                }
              }}
            >
              發起團練活動
            </Button>
          </CreateEventDialog>
        </div>
      </section>
    </div>
  );
};

export default Index;
