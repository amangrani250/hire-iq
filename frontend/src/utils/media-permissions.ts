/**
 * Shared helpers for camera/microphone access.
 *
 * Mobile browsers are strict about two things that desktop localhost does not
 * expose:
 *   1. getUserMedia only exists in a secure context (HTTPS or localhost).
 *      Over `http://192.168.x.x` there is no prompt at all - `mediaDevices` is
 *      simply undefined.
 *   2. iOS Safari needs the video element to be `playsInline`, and a denied
 *      permission can only be re-granted from the site settings menu.
 *
 * Every getUserMedia call in the app should go through `requestUserMedia` so
 * the user always gets an actionable reason instead of a silent failure.
 */

export type MediaKind = 'camera' | 'microphone';

export interface MediaRequestResult {
  stream: MediaStream | null;
  error: string | null;
}

export interface MediaPermissionCopy {
  title: string;
  body: string;
  steps: string[];
}

const kindLabel = (kinds: MediaKind[]): string => {
  if (kinds.length === 2) return 'Camera and microphone';
  return kinds[0] === 'camera' ? 'Camera' : 'Microphone';
};

export const isLocalhost = (): boolean => {
  if (typeof window === 'undefined') return true;
  const { hostname } = window.location;
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'
  );
};

export const hasMediaDevices = (): boolean =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export const isSecureMediaContext = (): boolean =>
  typeof window !== 'undefined' && window.isSecureContext === true;

/**
 * Returns a user-facing explanation when media capture cannot work at all on
 * this origin, or null when the browser is able to ask for permission.
 */
export function mediaEnvironmentError(kinds: MediaKind[] = ['camera', 'microphone']): string | null {
  if (typeof window === 'undefined') {
    return `${kindLabel(kinds)} access is only available in the browser.`;
  }
  if (!isSecureMediaContext()) {
    return `${kindLabel(kinds)} need a secure connection. Open this page over HTTPS - on a phone that means https://<your-laptop-ip>:3000, not http://.`;
  }
  if (!hasMediaDevices()) {
    return `${kindLabel(kinds)} are not supported by this browser. Try Chrome on Android or Safari on iOS.`;
  }
  return null;
}

/** Extra guidance for the two mobile browsers that hide permissions behind menus. */
export function mediaPermissionCopy(kinds: MediaKind[] = ['camera', 'microphone']): MediaPermissionCopy {
  const label = kindLabel(kinds).toLowerCase();
  return {
    title: `${kindLabel(kinds)} blocked`,
    body: `Allow ${label} access for this site, then reload the page.`,
    steps: [
      'Chrome (Android): tap the lock/tune icon in the address bar → Permissions → Camera & Microphone → Allow.',
      'Safari (iOS): tap “aA” → Website Settings → Camera & Microphone → Allow.',
      'If the page is on http://, switch to https:// - mobile browsers block camera and mic on insecure pages.',
    ],
  };
}

/** Maps a getUserMedia/DOMException into a short, actionable sentence. */
export function describeMediaError(
  error: unknown,
  kinds: MediaKind[] = ['camera', 'microphone']
): string {
  const label = kindLabel(kinds);
  const name = error instanceof DOMException ? error.name : '';

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return `${label} permission was blocked. Allow access in your browser's site settings, then reload.`;
    case 'SecurityError':
      return `${label} need an HTTPS connection. Reload this page over https://.`;
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return `No ${label.toLowerCase()} was found on this device.`;
    case 'NotReadableError':
    case 'TrackStartError':
      return `${label} ${kinds.length === 2 ? 'are' : 'is'} already in use by another app. Close it and try again.`;
    case 'OverconstrainedError':
      return `This device cannot provide the requested ${label.toLowerCase()} settings.`;
    case 'AbortError':
      return `${label} startup was interrupted. Please try again.`;
    default:
      return `${label} could not be started${name ? ` (${name})` : ''}. Check browser permissions and try again.`;
  }
}

/**
 * Single entry point for media capture. Never throws: the caller receives
 * either a live stream or a ready-to-display error message.
 */
export async function requestUserMedia(
  constraints: MediaStreamConstraints,
  kinds: MediaKind[] = ['camera', 'microphone']
): Promise<MediaRequestResult> {
  const environmentError = mediaEnvironmentError(kinds);
  if (environmentError) {
    return { stream: null, error: environmentError };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return { stream, error: null };
  } catch (error) {
    return { stream: null, error: describeMediaError(error, kinds) };
  }
}

/**
 * Warm-up call used by an explicit "Enable camera & mic" button. It must run
 * inside a user gesture so iOS Safari is willing to show the prompt.
 */
export async function requestCameraAndMicPermission(): Promise<MediaRequestResult> {
  return requestUserMedia({ video: true, audio: true }, ['camera', 'microphone']);
}
