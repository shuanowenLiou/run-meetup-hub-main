import React, { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import type { RunningEvent } from "@/types/events";


interface RunningEventsMapProps {
  events: RunningEvent[];
}

const defaultMapCenter = { lat: 25.0330, lng: 121.5654 };

const RunningEventsMap = ({ events }: RunningEventsMapProps) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef<google.maps.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  // 初始化地圖
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const existingScript = document.querySelector("#google-maps-script") as HTMLScriptElement;
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "google-maps-script";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${googleApiKey}`;
      script.async = true;
      script.defer = true;
      script.onload = initMap;
      document.body.appendChild(script);
    } else if ((window as any).google) {
      initMap();
    } else {
      existingScript.addEventListener("load", initMap);
    }

    function initMap() {
      map.current = new google.maps.Map(mapContainer.current as HTMLElement, {
        center: defaultMapCenter,
        zoom: 11,
        mapTypeControl: false,
        streetViewControl: false,
      });
      setMapReady(true);
    }

    return () => {
      markers.current.forEach((m) => m.setMap(null));
      markers.current = [];
    };
  }, [googleApiKey]);

  // 更新標記（僅在地圖載入完成後執行）
  useEffect(() => {
    if (!map.current || !mapReady) return;

    // 清除舊標記
    markers.current.forEach((m) => m.setMap(null));
    markers.current = [];

    const validEvents = events.filter((e) => e.latitude && e.longitude);
    const bounds = new google.maps.LatLngBounds();

	 // 沒活動 → 顯示預設位置
    if (validEvents.length === 0) {
      map.current.setCenter(defaultMapCenter);
      map.current.setZoom(11);
      return;
    }

    // 有活動 → 建立標記並自動調整範圍
    validEvents.forEach((event) => {
      const difficultyColor = getDifficultyColor(event.difficulty);
      const participantInfo =
        event.currentParticipants !== undefined && event.maxParticipants !== undefined
          ? `<p class="text-xs text-gray-600 mt-1">參與人數: ${event.currentParticipants}/${event.maxParticipants}</p>`
          : "";

      const content = `
        <div class="p-3 min-w-[240px]">
          <h3 class="font-bold text-base mb-2">${event.title}</h3>
          <div class="space-y-1">
            <p class="text-xs text-gray-600">📍 ${event.location}</p>
            <p class="text-xs text-gray-600">📅 ${event.date} ${event.time}</p>
            <p class="text-xs mt-2">
              <span class="font-semibold">${event.distance}</span> · 
              <span style="color: ${difficultyColor}; font-weight: 600;">${event.difficulty}</span>
            </p>
            ${participantInfo}
          </div>
        </div>
      `;

      const infoWindow = new google.maps.InfoWindow({ content });

      const marker = new google.maps.Marker({
        position: { lat: event.latitude!, lng: event.longitude! },
        map: map.current!,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: difficultyColor,
          fillOpacity: 1,
          strokeColor: "#fff",
          strokeWeight: 2,
        },
      });

      marker.addListener("click", () => {
        infoWindow.open(map.current!, marker);
      });

      markers.current.push(marker);
      bounds.extend(marker.getPosition()!);
    });

    // 確保第一次載入時也會正確顯示活動範圍
    if (validEvents.length === 1) {
      map.current.setCenter(bounds.getCenter());
      map.current.setZoom(13);
    } else {
      map.current.fitBounds(bounds, 50);
    }
  }, [events, mapReady]);

  function getDifficultyColor(difficulty: string) {
    switch (difficulty) {
      case "輕鬆":
        return "#10b981";
      case "中等":
        return "#f59e0b";
      case "進階":
        return "#ef4444";
      default:
        return "#6b7280";
    }
  }

  return (
    <div className="bg-card rounded-2xl border border-border shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-2 p-4 border-b">
        <MapPin className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-semibold">團跑地圖</h3>
      </div>
      <div
        ref={mapContainer}
        className="relative w-full h-[500px] rounded-b-2xl overflow-hidden"
      />
    </div>
  );
};

export default RunningEventsMap;
