import { useEffect, useRef, useState, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, Circle, Autocomplete } from '@react-google-maps/api';
import { Button } from './ui';

type LatLng = { lat: number; lng: number };

interface LocationPickerProps {
  value: LatLng | null;
  radius?: number;
  onChange: (next: LatLng) => void;
  onAddressChange?: (address: string) => void;
  addressValue?: string;
  label?: string;
  helperText?: string;
  autoLocate?: boolean;
}

const DEFAULT_CENTER: LatLng = { lat: 20.5937, lng: 78.9629 };

const LIBRARIES: "places"[] = ["places"];

const mapContainerStyle = {
  width: '100%',
  height: '100%'
};

const LocationPicker = ({
  value,
  radius = 10,
  onChange,
  onAddressChange,
  addressValue = '',
  label = 'Live Location',
  helperText,
  autoLocate = true,
}: LocationPickerProps) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    // googleMapsApiKey: 'AIzaSyAvHqkaSXOfNMpb6QdyQChED9vNONDpjIk',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,

    libraries: LIBRARIES
  });

  const [isLocating, setIsLocating] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const didAutoLocate = useRef(false);
  const lastResolvedRef = useRef<string>('');
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser');
      return;
    }

    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setError('Live location requires HTTPS (or localhost). Please open the app on https.');
      return;
    }

    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setIsLocating(false);
      },
      (err) => {
        const message =
          err.code === 1 ? 'Location permission denied. Allow location access in browser settings.'
            : err.code === 2 ? 'Location unavailable. Please check GPS/Network.'
              : err.code === 3 ? 'Location request timed out. Try again.'
                : err.message || 'Unable to fetch location';
        setError(message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const center = value || DEFAULT_CENTER;

  useEffect(() => {
    if (!autoLocate || didAutoLocate.current || value) return;
    didAutoLocate.current = true;
    handleLocate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLocate, value]);

  useEffect(() => {
    if (!value || !onAddressChange || !window.google) return;
    const key = `${value.lat.toFixed(6)},${value.lng.toFixed(6)}`;
    if (lastResolvedRef.current === key) return;

    setIsResolving(true);
    setError(null);

    if (!window.google?.maps?.Geocoder) return;
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: value }, (results, status) => {
      if (status === 'OK' && results && results[0]) {
        lastResolvedRef.current = key;
        onAddressChange(results[0].formatted_address);
        setIsResolving(false);
      } else {
        console.error('Geocoder failed due to: ' + status);
        if (status === 'REQUEST_DENIED') {
          setError('Google Maps API Error: API Key is invalid or missing permissions (Billing/Geocoding API).');
        } else {
          setError(`Address not found (Status: ${status})`);
        }
        setIsResolving(false);
      }
    });

  }, [value, onAddressChange, isLoaded]); // also depend on isLoaded to ensure google obj is ready

  const onMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (e.latLng) {
      onChange({ lat: e.latLng.lat(), lng: e.latLng.lng() });
    }
  }, [onChange]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          {helperText ? <p className="text-xs text-slate-500">{helperText}</p> : null}
          {isResolving ? <p className="text-xs text-slate-500">Resolving address...</p> : null}
        </div>
        <Button type="button" variant="ghost" onClick={handleLocate} disabled={isLocating}>
          {isLocating ? 'Locating...' : 'Use Live Location'}
        </Button>
      </div>

      {error ? <p className="text-xs text-danger">{error}</p> : null}

      <div className="h-64 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
        {loadError ? (
          <div className="flex justify-center items-center h-full">Error loading Google Maps</div>
        ) : !isLoaded ? (
          <div className="flex justify-center items-center h-full">Loading Maps...</div>
        ) : (
          <div className="flex flex-col h-full">
            <div className="p-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
                Address
              </label>
              <Autocomplete
                onLoad={(autocomplete) => {
                  autocompleteRef.current = autocomplete;
                }}
                onPlaceChanged={() => {
                  if (autocompleteRef.current !== null) {
                    const place = autocompleteRef.current.getPlace();

                    let newAddress = addressValue || '';
                    if (place.formatted_address) {
                      newAddress = place.formatted_address;
                    } else if (place.name) {
                      newAddress = place.name;
                    }

                    if (place.geometry && place.geometry.location) {
                      const lat = place.geometry.location.lat();
                      const lng = place.geometry.location.lng();
                      const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
                      lastResolvedRef.current = key;
                      onChange({ lat, lng });
                    }

                    if (newAddress !== addressValue) {
                      onAddressChange?.(newAddress);
                    }
                  }
                }}
              >
                <input
                  type="text"
                  className="w-full px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                  placeholder="Search location or enter address..."
                  value={addressValue}
                  onChange={(e) => onAddressChange?.(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                    }
                  }}
                />
              </Autocomplete>
            </div>

            <div className="flex-1 relative">
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={center}
                zoom={value ? 17 : 5}
                onClick={onMapClick}
                options={{ streetViewControl: false, mapTypeControl: false }}
              >
                {value && (
                  <>
                    <Marker position={value} />
                    <Circle
                      center={value}
                      radius={radius}
                      options={{
                        fillColor: '#3b82f6',
                        fillOpacity: 0.3,
                        strokeColor: '#2563eb',
                        strokeWeight: 2,
                        clickable: false
                      }}
                    />
                  </>
                )}
              </GoogleMap>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">Tip: Click on the map to refine the exact location.</p>
    </div>
  );
};

export default LocationPicker;
