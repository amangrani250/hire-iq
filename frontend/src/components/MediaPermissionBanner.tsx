import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { mediaPermissionCopy, requestCameraAndMicPermission } from '../utils/media-permissions';

interface MediaPermissionBannerProps {
  /** Actionable message from `describeMediaError`/`mediaEnvironmentError`. */
  message: string | null;
  className?: string;
}

/**
 * Visible, dismissible permission notice for camera/microphone problems.
 * The retry button runs inside a user gesture, which is what mobile browsers
 * require before they will show (or re-show) the permission prompt.
 */
export default function MediaPermissionBanner({ message, className }: MediaPermissionBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const copy = mediaPermissionCopy(['camera', 'microphone']);

  if (!message || dismissed) return null;

  const handleRetry = async () => {
    setRetrying(true);
    setRetryError(null);
    const { stream, error } = await requestCameraAndMicPermission();
    stream?.getTracks().forEach((track) => track.stop());
    setRetrying(false);

    if (error) {
      setRetryError(error);
      return;
    }
    // Streams are created once on mount; reload to re-initialise the room with
    // the freshly granted permission.
    window.location.reload();
  };

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-left ${className ?? ''}`}
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-300" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-amber-100">{copy.title}</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-amber-100/70">{retryError ?? message}</p>
        <ul className="mt-2 space-y-1 text-[11.5px] leading-relaxed text-amber-100/55">
          {copy.steps.map((step) => (
            <li key={step} className="flex gap-1.5">
              <span aria-hidden="true">·</span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="mt-2.5 inline-flex items-center rounded-lg bg-amber-300 px-3 py-1.5 text-[12px] font-semibold text-amber-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {retrying ? 'Requesting…' : 'Grant camera & mic access'}
        </button>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setDismissed(true)}
        className="shrink-0 rounded-md p-1 text-amber-100/50 transition hover:bg-white/10 hover:text-amber-100"
      >
        <X size={14} />
      </button>
    </div>
  );
}
