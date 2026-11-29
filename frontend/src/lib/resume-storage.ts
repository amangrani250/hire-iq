import { STORAGE_KEYS } from '../utils/constants';
import type { SavedResume } from '../types';

export const MAX_SAVED_RESUMES = 10;
export const SAVED_RESUMES_KEY = STORAGE_KEYS.SAVED_RESUMES;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Guards against stale/hand-edited localStorage data reaching the UI. */
function isSavedResume(value: unknown): value is SavedResume {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'number') return false;
  if (typeof value.name !== 'string') return false;
  if (typeof value.createdAt !== 'string') return false;
  if (!isRecord(value.resume)) return false;
  return true;
}

export function loadSavedResumes(): SavedResume[] {
  try {
    const raw = localStorage.getItem(SAVED_RESUMES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isSavedResume)
      .sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt))
      .slice(0, MAX_SAVED_RESUMES);
  } catch {
    /* corrupted JSON or storage unavailable */
    return [];
  }
}

export interface PersistResult {
  ok: boolean;
  error: string | null;
}

export function persistSavedResumes(resumes: SavedResume[]): PersistResult {
  try {
    localStorage.setItem(SAVED_RESUMES_KEY, JSON.stringify(resumes));
    return { ok: true, error: null };
  } catch (error) {
    const quotaExceeded =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: quotaExceeded
        ? 'Browser storage is full. Delete a saved resume and try again.'
        : 'This browser blocked local storage, so the resume could not be saved. Try a normal (non-private) window.',
    };
  }
}

/** Names are the user-facing identity of a save, so re-saving updates it. */
export function normalizeResumeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildResumeName(resume: SavedResume['resume']): string {
  const fullName = resume.personal_info?.full_name?.trim();
  if (fullName) return `${fullName}'s Resume`;
  const role = resume.personal_info?.title?.trim();
  if (role) return `${role} Resume`;
  return `Resume · ${new Date().toLocaleDateString()}`;
}

export function resumeHasContent(resume: SavedResume['resume']): boolean {
  return Boolean(
    resume.personal_info?.full_name?.trim() ||
      resume.personal_info?.email?.trim() ||
      resume.summary?.trim() ||
      resume.skills?.length ||
      resume.experience?.length ||
      resume.education?.length ||
      resume.projects?.length
  );
}
