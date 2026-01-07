import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Users, Gauge } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import type { RunningEvent } from "@/types/events";

interface RunningEventCardProps {
  event: RunningEvent;
}

export const RunningEventCard = ({ event }: RunningEventCardProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [participantCount, setParticipantCount] = useState(event.currentParticipants);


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

  const isAlmostFull = participantCount >= event.maxParticipants * 0.8;

  const eventRunTypes = event.run_types;
  const displayRunTypes: string[] = (eventRunTypes && eventRunTypes.length > 0) ? eventRunTypes : [];

  return (
    <Card
      className="overflow-hidden transition-all hover:shadow-[var(--shadow-hover)] border-border bg-card cursor-pointer"
      onClick={() => navigate(`/event/${event.id}`)}
    >
      {event.image_url && (
        <div className="relative h-48 w-full overflow-hidden">
          <img 
            src={event.image_url} 
            alt={event.title}
            className="w-full h-full object-cover transition-transform hover:scale-105"
          />
        </div>
      )}
      <div className="p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1">
            <h3 className="text-xl font-semibold text-card-foreground">{event.title}</h3>
            <p className="text-sm text-muted-foreground">主辦：{event.organizer}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge className={getDifficultyColor(event.difficulty)}>
              {event.difficulty}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            <span>{event.date} {event.time}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground min-w-0">
            <MapPin className="h-4 w-4 flex-shrink-0 text-primary" />
            <span className="min-w-0 break-words">{event.location}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Gauge className="h-4 w-4 text-primary" />
            <span>{event.distance} | {event.pace}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4 text-primary" />
            <span className={isAlmostFull ? "text-accent font-medium" : ""}>
              {participantCount}/{event.maxParticipants} 人
            </span>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-2">
          {displayRunTypes.map((t) => (
            <Badge key={t} className="bg-primary/10 text-primary-700">{t}</Badge>
          ))}
        </div>

        <div className="pt-2">
          <Button
            className="w-full bg-[linear-gradient(135deg,hsl(var(--primary)),hsl(var(--accent)))] hover:opacity-90 text-primary-foreground font-medium"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/event/${event.id}`);
            }}
          >
            詳細資訊
          </Button>
        </div>
      </div>
    </Card>
  );
};
