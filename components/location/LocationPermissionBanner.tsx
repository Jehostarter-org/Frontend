'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGeolocation } from '@/hooks/use-geolocation';
import { sendLocationToBackend } from '@/lib/api/location';

const DISMISS_KEY = 'jehostarter_location_prompt_dismissed';

// Pages where the prompt would sit on top of the main button or makes no sense:
// sign-in and legal pages, and every payment or checkout screen.
const QUIET_PATHS = [
  '/auth', '/terms', '/privacy',
  '/dashboard/payment', '/dashboard/service-payment', '/dashboard/upgrade', '/dashboard/payouts',
  '/dashboard/eligibility-check', '/dashboard/verification',
];

export function LocationPermissionBanner() {
  const { permissionState, location, error, requestLocation, isLocating } = useGeolocation();
  const pathname = usePathname() || '';
  const quietPage = pathname === '/' || QUIET_PATHS.some((p) => pathname.startsWith(p));
  // What the browser itself says, checked without triggering its popup.
  const [browserPermission, setBrowserPermission] = useState<PermissionState | 'unknown'>('unknown');

  useEffect(() => {
    let status: PermissionStatus | null = null;
    const update = () => status && setBrowserPermission(status.state);
    navigator.permissions?.query({ name: 'geolocation' })
      .then((p) => { status = p; update(); p.addEventListener('change', update); })
      .catch(() => { /* not supported: keep 'unknown' and allow the prompt */ });
    return () => status?.removeEventListener('change', update);
  }, []);

  // Already allowed or already refused in the browser: asking again helps nobody.
  const browserDecided =
    browserPermission === 'granted' || browserPermission === 'denied' ||
    permissionState === 'granted' || permissionState === 'denied';
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DISMISS_KEY) === '1';
  });
  const [shown, setShown] = useState(false);

  const dismiss = () => {
    setDismissed(true);
    setShown(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // storage unavailable — keep dismissal for this session only
    }
  };

  useEffect(() => {
    if (!browserDecided && !location && !dismissed) {
      const timer = setTimeout(() => setShown(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [browserDecided, location, dismissed]);

  // ✅ Fixed: use .lat and .lng (not .latitude / .longitude)
  useEffect(() => {
    if (location?.lat && location?.lng) {
      sendLocationToBackend(location.lat, location.lng, 'gps')
        .catch(console.error);
    }
  }, [location]);

  if (!shown || dismissed || quietPage || browserDecided || (location && !error)) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 bg-white border border-gray-200 rounded-xl shadow-lg p-4">
      <div className="flex items-start gap-3">
        <div className="bg-teal-100 rounded-full p-2 shrink-0">
          <MapPin className="w-5 h-5 text-teal-700" />
        </div>

        <div className="flex-1">
          <p className="font-semibold text-gray-900 text-sm">
            Allow location access?
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Jehostarter uses your location to show shops, services,
            and pickups near you.
          </p>

          <div className="flex gap-2 mt-3">
            <Button
              size="sm"
              onClick={async () => {
                await requestLocation();
                setShown(false);
              }}
              disabled={isLocating}
              className="bg-teal-900 hover:bg-teal-800 text-white text-xs h-8"
            >
              {isLocating ? 'Locating...' : 'Allow Location'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={dismiss}
              className="text-xs h-8"
            >
              Not now
            </Button>
          </div>
        </div>

        <button
          onClick={dismiss}
          className="text-gray-400 hover:text-gray-600 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <p className="text-xs text-amber-600 mt-2 pl-11">
          📍 {error}
        </p>
      )}
    </div>
  );
}