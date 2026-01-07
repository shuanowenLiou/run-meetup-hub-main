import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';

declare global {
  interface Window {
    google: typeof google;
  }
}

interface LocationPickerProps {
  onLocationSelect: (lat: number, lng: number, city?: string) => void;
  initialLat?: number;
  initialLng?: number;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const LocationPicker = ({ onLocationSelect, initialLat, initialLng }: LocationPickerProps) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.Marker | null>(null);
  const autocompleteServiceRef = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const fetchTimer = useRef<number | null>(null);
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<google.maps.places.AutocompletePrediction[] | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    // 先宣告 initMap 函式
    function initMap() {
      if (!window.google || !mapContainer.current) return;

      const center = {
        lat: initialLat || 25.0330,
        lng: initialLng || 121.5654,
      };

      // 建立地圖
      map.current = new window.google.maps.Map(mapContainer.current, {
        center,
        zoom: 13,
        mapTypeControl: false,
        mapTypeId: window.google.maps.MapTypeId.ROADMAP,
      });

      // 確保地圖 DIV z-index 不會蓋住 Autocomplete 的下拉
      try {
        const mapDiv = map.current.getDiv();
        if (mapDiv && mapDiv.style) mapDiv.style.zIndex = '0';
      } catch (e) {
        // ignore
      }

      // 建立標記
      marker.current = new window.google.maps.Marker({
        position: center,
        map: map.current,
        draggable: true,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#ef4444',
          fillOpacity: 1,
          strokeWeight: 2,
          strokeColor: 'white',
        },
      });

      // 拖曳標記更新座標
      marker.current.addListener('dragend', () => {
        const pos = marker.current?.getPosition();
        if (!pos) return;
        const lat = pos.lat();
        const lng = pos.lng();
        if (geocoderRef.current) {
          geocoderRef.current.geocode({ location: { lat, lng } }, (results) => {
            const city = parseCityFromResults(results);
            onLocationSelect(lat, lng, city || undefined);
          });
        } else {
          onLocationSelect(lat, lng);
        }
      });

      // geocoder for reverse lookup
      try {
        geocoderRef.current = new window.google.maps.Geocoder();
      } catch (e) {
        // ignore
      }

      // 點擊地圖更新標記，並嘗試 reverse geocode 取得 city
      map.current.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        marker.current?.setPosition(e.latLng);
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        // try reverse geocode
        if (geocoderRef.current) {
          geocoderRef.current.geocode({ location: { lat, lng } }, (results) => {
            const city = parseCityFromResults(results);
            onLocationSelect(lat, lng, city || '');
          });
        } else {
          onLocationSelect(lat, lng);
        }
      });
    }

    // 檢查是否已經載入過 Google Maps
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-google-maps]');
    if (existingScript) {
      initMap();
      // 如果已載入，等 map 建立後再初始化 autocomplete services
      setTimeout(() => {
        if (window.google && inputRef.current && map.current) {
          tryInitAutocompleteServices();
        }
      }, 0);
      return;
    }

    // 動態載入 Google Maps JS
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places`;
    script.async = true;
    script.dataset.googleMaps = 'true';
    script.onload = () => {
      initMap();
      // 嘗試初始化 autocomplete services（如果 input 已存在）
      setTimeout(() => tryInitAutocompleteServices(), 0);
    };
    document.head.appendChild(script);

    // 清理
    return () => {
      map.current = null;
      marker.current = null;
    };
  }, [initialLat, initialLng, onLocationSelect]);

  // 初始化 AutocompleteService 與 PlacesService（自製 suggestions）
  function tryInitAutocompleteServices() {
    if (!window.google || !inputRef.current || !map.current) return;
    if (!autocompleteServiceRef.current) {
      try {
        // AutocompleteService 用來取得文字預測
        // PlacesService 用來取得 place details（包含 geometry）
        // PlacesService 需要一個 DOM node 或 map 做為上下文
        // 這裡以 map.current 作為 context
        // @ts-ignore: google types
        autocompleteServiceRef.current = new window.google.maps.places.AutocompleteService();
        placesServiceRef.current = new window.google.maps.places.PlacesService(map.current as any);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Failed to init Places services', e);
      }
    }
  }

  // 取得 predictions（簡單 debounce）
  function fetchPredictions(input: string) {
    if (!autocompleteServiceRef.current || !input) {
      setPredictions(null);
      return;
    }

    // clear previous timer
    if (fetchTimer.current) window.clearTimeout(fetchTimer.current);
    // debounce 300ms
    fetchTimer.current = window.setTimeout(() => {
      autocompleteServiceRef.current!.getPlacePredictions({ input }, (results, status) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
          setPredictions(results.slice(0, 6));
          setShowSuggestions(true);
        } else {
          setPredictions(null);
        }
      });
    }, 300);
  }

  // 使用 place_id 取得詳細位置並更新地圖
  function selectPrediction(pred: google.maps.places.AutocompletePrediction) {
    setQuery(pred.description || pred.structured_formatting?.main_text || '');
    setShowSuggestions(false);
    if (!placesServiceRef.current) return;
    placesServiceRef.current.getDetails({ placeId: pred.place_id, fields: ['geometry', 'formatted_address', 'name', 'address_components'] }, (place, status) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK && place && place.geometry && place.geometry.location) {
        const loc = place.geometry.location;
        const lat = loc.lat();
        const lng = loc.lng();
        map.current?.setCenter(loc);
        map.current?.setZoom(15);
        if (marker.current) {
          marker.current.setPosition(loc);
        } else if (map.current) {
          marker.current = new window.google.maps.Marker({ position: loc, map: map.current, draggable: true });
          marker.current.addListener('dragend', () => {
            const pos = marker.current?.getPosition();
            if (!pos) return;
            const lat = pos.lat();
            const lng = pos.lng();
            if (geocoderRef.current) {
              geocoderRef.current.geocode({ location: { lat, lng } }, (results) => {
                const city = parseCityFromResults(results);
                onLocationSelect(lat, lng, city || undefined);
              });
            } else {
              onLocationSelect(lat, lng);
            }
          });
        }
        // try to parse city from address_components and always pass it (may be undefined)
        const city = place.address_components ? parseCityFromAddressComponents(place.address_components) : undefined;
        onLocationSelect(lat, lng, city || '');
      }
    });
  }

  // helper: parse city from GeocoderResult[]
  function parseCityFromResults(results?: google.maps.GeocoderResult[] | null) {
    if (!results || results.length === 0) return '';
    for (const res of results) {
      const city = parseCityFromAddressComponents(res.address_components);
      if (city) return city;
    }
    return '';
  }

  // helper: parse city from address_components
  function parseCityFromAddressComponents(components?: google.maps.GeocoderAddressComponent[] | null) {
    if (!components) return '';
    const country = components.find((c) => c.types && c.types.indexOf('country') !== -1);
    if (!country) return '';
    const short = country.short_name || country.long_name || '';
    if (String(short).toUpperCase() !== 'TW') return '';
	const admin1 = components.find((c) => c.types && c.types.indexOf('administrative_area_level_1') !== -1);
	return admin1?.long_name || '';
  }

  // 若 map 或 script 在外部已載入，我們也要嘗試初始化 autocomplete
  useEffect(() => {
    tryInitAutocompleteServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.current]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <MapPin className="h-4 w-4 text-primary" />
        <p className="text-sm text-muted-foreground">
          點擊地圖或拖曳標記來設定集合地點
        </p>
      </div>
      <div className="mb-2 relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            fetchPredictions(e.target.value);
          }}
          onFocus={() => {
            if (predictions && predictions.length) setShowSuggestions(true);
          }}
          placeholder="輸入地址或地點搜尋"
          className="w-full px-3 py-2 border rounded-md relative z-50"
        />

        {showSuggestions && predictions && predictions.length > 0 && (
          <ul className="absolute left-0 right-0 bg-white border rounded mt-1 max-h-48 overflow-auto z-50">
            {predictions.map((p) => (
              <li
                key={p.place_id}
                className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
                onMouseDown={(e) => {
                  // use onMouseDown to avoid blur before click
                  e.preventDefault();
                  selectPrediction(p);
                }}
              >
                {p.description}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div
        ref={mapContainer}
        className="relative w-full h-[300px] rounded-lg overflow-hidden border border-border"
      />
    </div>
  );
};

export default LocationPicker;
