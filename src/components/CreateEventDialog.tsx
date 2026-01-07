import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
// Supabase removed: interactions now go through server API endpoints
import { Upload, X, Trash2 } from "lucide-react";
import LocationPicker from "./LocationPicker";
// preset event images
import hillTraining from "@/assets/events/hill-training.jpg";
import mountainRun from "@/assets/events/mountain-run.jpg";
import nightRun from "@/assets/events/night-run.jpg";
import parkRun from "@/assets/events/park-run.jpg";
import riversideRun from "@/assets/events/riverside-run.jpg";
import trackTraining from "@/assets/events/track-training.jpg";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { RunningEvent } from "@/types/events";

type CreateEventDialogProps = {
  children: React.ReactNode;
  event?: RunningEvent | null;
  mode?: "create" | "edit" | "view";
  redirectTo?: string;
  initialOpen?: boolean;
};

// helper: 建立 literal readonly tuple，讓 TypeScript 正確推導 tuple 型別給 zod
const tuple = <T extends readonly string[]>(...args: T) => args;
export const RUN_TYPES = tuple("輕鬆跑", "節奏跑", "間歇跑", "越野跑", "長距離");

const eventFormSchema = z.object({
  title: z.string().min(1, "請輸入活動標題").max(100, "標題不能超過100字"),
  date: z.string().min(1, "請選擇日期"),
  time: z.string().min(1, "請選擇時間"),
  location: z.string().min(1, "請輸入集合點").max(200, "集合點不能超過200字"),
  distance: z.string().min(1, "請輸入距離"),
  pace: z.string().min(1, "請輸入配速"),
  maxParticipants: z.string().min(1, "請輸入人數上限"),
  difficulty: z.enum(["輕鬆", "中等", "進階"]),
  organizer: z.string().min(1, "請輸入主辦單位").max(100, "主辦單位不能超過100字"),
  run_types: z.array(z.enum(RUN_TYPES)).optional(),
  description: z.string().max(500, "描述不能超過500字").optional(),
  imageUrl: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  city: z.string().optional(),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

export function CreateEventDialog({ children, event, mode = "create", redirectTo, initialOpen = false }: CreateEventDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(initialOpen);
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(event?.image_url || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const isCreator = Boolean(user && String(event?.user_id) === String(user.id));

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema) as any,
    defaultValues: {
      title: event?.title || "",
      date: event?.date || "",
      time: event?.time || "",
      location: event?.location || "",
      distance: event?.distance || "",
      pace: event?.pace || "",
      maxParticipants: event?.maxParticipants?.toString() || "",
      difficulty: event?.difficulty || "輕鬆",
      organizer: event?.organizer || "",
      run_types: (event as any)?.run_types || [],
      description: event?.description || "",
      imageUrl: event?.image_url || "",
      latitude: event?.latitude,
      longitude: event?.longitude,
      city: (event as any)?.city || "",
    },
  });

  const handleLocationSelect = (lat: number, lng: number, city?: string) => {
    form.setValue("latitude", lat);
    form.setValue("longitude", lng);
	console.log('Selected city:', city);
    if (city) {
      form.setValue("city", city);
    }
  };
  
  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "檔案過大",
          description: "圖片大小不能超過 5MB",
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSelectedFile(null);
    setImagePreview(null);
    form.setValue("imageUrl", "");
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    try {
      setUploading(true);

      // 用 FormData 包起來傳給 PHP
      const formData = new FormData();
      formData.append("files", file);

      const response = await fetch(`${import.meta.env.VITE_API_URL}/upload-image.php`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "圖片上傳失敗");
      }
      
      return data.data.image || null;

    } catch (error: any) {
      console.error("Error uploading image:", error);
      toast({
        title: "上傳失敗",
        description: error.message || "圖片上傳時發生錯誤，請重試",
        variant: "destructive",
      });
      return null;
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (data: EventFormValues) => {
	console.log('CreateEvent - event data:', event);
    try {
      setServerError(null);
      let imageUrl = data.imageUrl;

      if (selectedFile) {
        const uploadedUrl = await uploadImage(selectedFile);
        if (uploadedUrl) {
          imageUrl = uploadedUrl;
        }
      }

      const difficultyMap = { "輕鬆": 0, "中等": 1, "進階": 2 };
      const difficultyValue = difficultyMap[data.difficulty] ?? 0;
      const postdata: any = {
        title: data.title,
        date: data.date,
        time: data.time,
        location: data.location,
        city: data.city,
        run_types: data.run_types || [],
        distance: data.distance,
        pace: data.pace,
        max_participants: parseInt(data.maxParticipants),
        difficulty: difficultyValue,
        user_id: user?.id,
        organizer: data.organizer,
        description: data.description,
        img_url: imageUrl,
        lat: data.latitude,
        lng: data.longitude,
      };
	  
      const apiUrl = mode === "edit" && event
        ? `${import.meta.env.VITE_API_URL}/update-event.php`
        : `${import.meta.env.VITE_API_URL}/create-event.php`;

      if (mode === "edit" && event) {
        postdata.event_id = event.id;
      }

      // Log the event data before sending to server
      console.log('CreateEvent - sending data:', postdata);

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postdata),
      });

      const contentType = response.headers.get("content-type") || "";
      let result: any = { status: "error", message: "Unknown error" };
      if (contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        result.message = text ? text.slice(0, 1000) : "Non-JSON response from server";
      }

      if (!response.ok || result.status !== "success") {
        const message = result.message || (mode === "edit" ? "活動更新失敗" : "活動建立失敗");
        setServerError(typeof message === "string" ? message : JSON.stringify(message));
        toast({
          title: mode === "edit" ? "活動更新失敗" : "活動建立失敗",
          description: typeof message === "string" ? message : "伺服器回傳錯誤",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: mode === "edit" ? "活動更新成功！" : "活動建立成功！",
        description: mode === "edit" ? `已成功更新「${data.title}」活動` : `已成功建立「${data.title}」活動`,
        duration: 2000,
      });

      setOpen(false);
      form.reset();
      setImagePreview(null);
      setSelectedFile(null);
      
      setTimeout(() => {
        if (redirectTo) {
          navigate(redirectTo);
        } else {
          window.location.reload();
        }
      }, 2000); // 等 toast 顯示完再 redirect/reload
    } catch (error: any) {
      const message = error?.message || String(error) || (mode === "edit" ? "更新失敗" : "建立失敗");
      setServerError(message);
      toast({
        title: mode === "edit" ? "更新失敗" : "建立失敗",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteEvent = async () => {
    if (!user || !event || !isCreator) {
      toast({
        title: "權限不足",
        description: "只有建立者可以刪除活動",
        variant: "destructive",
      });
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/delete-event.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: event.id, user_id: user.id }),
      });

      const data = await response.json();
      if (!response.ok || data.status === "error") {
        throw new Error(data.message || "刪除失敗");
      }

      toast({ title: "刪除成功", description: "活動已成功刪除" });
      setOpen(false);
      setTimeout(() => navigate('/'), 800);
    } catch (error: any) {
      toast({ title: "刪除失敗", description: error.message || "請稍後再試", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent hideClose={initialOpen} className={`max-w-2xl max-h-[90vh] overflow-y-auto ${mode === "edit" ? "pt-10" : ""}`}>
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <DialogTitle>{mode === "edit" ? "編輯活動" : "發起團練活動"}</DialogTitle>
              <DialogDescription>
                {mode === "edit" ? "修改活動資訊" : "填寫活動資訊，邀請跑友一起訓練"}
              </DialogDescription>
            </div>
            {mode === "edit" && event && user && isCreator && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => e.stopPropagation()}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>確認刪除活動</AlertDialogTitle>
                    <AlertDialogDescription>
                      您確定要刪除「{event.title}」這個活動嗎？此動作無法復原。
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteEvent} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                      {deleting ? "刪除中..." : "刪除"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活動標題 *</FormLabel>
                  <FormControl>
                    <Input placeholder="例：週末晨跑 - 河濱輕鬆跑" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>日期 *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>時間 *</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>集合點 *</FormLabel>
                    <FormControl>
                    <Input placeholder="例：大佳河濱公園（靠近大佳橋 / 圓山站2號出口） - 請註明較精確的集合位置" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="distance"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>距離 *</FormLabel>
                    <FormControl>
                      <Input placeholder="例：8公里" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="pace"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>配速 *</FormLabel>
                    <FormControl>
                      <Input placeholder="例：6:00/km" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="maxParticipants"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>人數上限 *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="選擇人數上限" className="text-muted-foreground" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {/* 無上限 => value "1000" (後端以 1000 表示無上限) */}
                        <SelectItem value="1000">無上限</SelectItem>
                        {/* 1..999 */}
                        {Array.from({ length: 999 }, (_, i) => i + 1).map((n) => (
                          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="difficulty"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>難度 *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="選擇難度" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="輕鬆">輕鬆</SelectItem>
                        <SelectItem value="中等">中等</SelectItem>
                        <SelectItem value="進階">進階</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* 活動類型（可複選） */}
            <div>
              <FormLabel>活動類型（可複選）</FormLabel>
              <div className="flex flex-wrap gap-3 mt-2">
                {Array.from(RUN_TYPES).map((t) => {
                  const currentTypes = (form.watch('run_types') as string[] | undefined) || [];
                  const checked = currentTypes.includes(t);
                  return (
                    <label key={t} className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const current: string[] = (form.getValues('run_types') as string[]) || [];
                          if (e.target.checked) {
                            form.setValue('run_types', Array.from(new Set([...current, t])) as any);
                          } else {
                            form.setValue('run_types', current.filter((x) => x !== t) as any);
                          }
                        }}
                      />
                      <span className="text-sm">{t}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <FormField
              control={form.control}
              name="organizer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>主辦單位 *</FormLabel>
                  <FormControl>
                    <Input placeholder="例：台北慢跑團" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活動描述（選填）</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="介紹活動內容、路線特色或注意事項..."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>集合地點（選填）</FormLabel>
              <LocationPicker 
                onLocationSelect={handleLocationSelect}
                initialLat={form.watch("latitude")}
                initialLng={form.watch("longitude")}
              />
            </div>

            <FormField
              control={form.control}
              name="imageUrl"
              render={() => (
                <FormItem>
                  <FormLabel>活動照片（選填）</FormLabel>
                  <FormControl>
                    <div className="space-y-4">
                      {imagePreview ? (
                        <div className="relative">
                          <img
                            src={imagePreview}
                            alt="預覽"
                            className="w-full h-48 object-cover rounded-lg"
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2"
                            onClick={removeImage}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-accent/50 transition-colors">
                            <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                            <span className="text-sm text-muted-foreground">
                              點擊上傳圖片（最大 5MB）
                            </span>
                            <input
                              type="file"
                              className="hidden"
                              accept="image/*"
                              onChange={handleImageSelect}
                            />
                          </label>

                          <div>
                            <div className="text-sm text-muted-foreground mb-2">或選擇預設圖片：</div>
                            <div className="grid grid-cols-3 gap-2">
                              {[
                                hillTraining,
                                mountainRun,
                                nightRun,
                                parkRun,
                                riversideRun,
                                trackTraining,
                              ].map((src) => (
                                <button
                                  key={src}
                                  type="button"
                                  className="border rounded overflow-hidden"
                                  onClick={() => {
                                    form.setValue("imageUrl", src);
                                    setImagePreview(src);
                                    setSelectedFile(null);
                                  }}
                                >
                                  <img src={src} alt="preset" className="w-full h-24 object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {serverError && (
              <div className="p-3 bg-destructive/10 text-destructive rounded-md">
                <strong className="block">錯誤細節：</strong>
                <div className="whitespace-pre-wrap text-sm break-words">{serverError}</div>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              {initialOpen ? (
                (() => {
                  const cmd = { cmd: "close" };
                  const strJson = JSON.stringify(cmd);
                  const cancel_url = `mwapp:${strJson}`;
                  return (
                    <a href={cancel_url} className="flex-1 inline-flex items-center justify-center rounded-md border border-input px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted/5">
                      取消
                    </a>
                  );
                })()
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setOpen(false);
                  }}
                  className="flex-1"
                >
                  取消
                </Button>
              )}
              <Button type="submit" className="flex-1" disabled={uploading}>
                {uploading ? "上傳中..." : mode === "edit" ? "儲存變更" : "建立活動"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
