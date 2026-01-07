export interface RunningEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  distance: string;
  pace: string;
  currentParticipants?: number;
  maxParticipants?: number;
  difficulty?: "輕鬆" | "中等" | "進階";
  organizer?: string;
  image_url?: string;
  user_id?: string;
  description?: string;
  latitude?: number | null;
  longitude?: number | null;
  run_types?: string[];
  city?: string;
}

export default RunningEvent;
