import { createContext, useContext, useReducer, useCallback, useMemo, useEffect, useRef, type ReactNode } from 'react';
import type {
  Resume,
  PersonalInfo,
  TemplateType,
  ResumeState,
  ResumeAction,
  ResumeContextValue,
  SavedResume,
} from '../types';
import {
  MAX_SAVED_RESUMES,
  SAVED_RESUMES_KEY,
  loadSavedResumes,
  normalizeResumeName,
  persistSavedResumes,
} from '../lib/resume-storage';

const initialResume: Resume = {
  personal_info: {
    full_name: '', email: '', phone: '', location: '',
    linkedin: '', website: '', title: '',
  },
  summary: '',
  skills: [],
  experience: [],
  education: [],
  projects: [],
  certifications: [],
};

const initialState: ResumeState = {
  resume: initialResume,
  template: 'minimal',
  atsScore: 0,
  suggestions: [],
  isGenerating: false,
  isImproving: false,
  savedResumes: loadSavedResumes(),
  storageError: null,
};

function reducer(state: ResumeState, action: ResumeAction): ResumeState {
  switch (action.type) {
    case 'SET_RESUME':
      return { ...state, resume: action.payload };
    case 'UPDATE_FIELD':
      return { ...state, resume: { ...state.resume, [action.field]: action.value } };
    case 'UPDATE_PERSONAL':
      return {
        ...state,
        resume: {
          ...state.resume,
          personal_info: { ...state.resume.personal_info, ...action.payload },
        },
      };
    case 'SET_TEMPLATE':
      return { ...state, template: action.payload };
    case 'SET_ATS':
      return { ...state, atsScore: action.score, suggestions: action.suggestions };
    case 'SET_GENERATING':
      return { ...state, isGenerating: action.payload };
    case 'SET_IMPROVING':
      return { ...state, isImproving: action.payload };
    case 'SAVE_RESUME': {
      const name = action.name.trim() || `Resume · ${new Date().toLocaleDateString()}`;
      const key = normalizeResumeName(name);
      const now = new Date().toISOString();
      const existing = state.savedResumes.find((item) => normalizeResumeName(item.name) === key);

      const entry: SavedResume = existing
        ? { ...existing, name, resume: state.resume, template: state.template, updatedAt: now }
        : {
            id: Date.now(),
            name,
            resume: state.resume,
            template: state.template,
            createdAt: now,
          };

      // Re-saving the same name updates it in place and floats it to the top.
      const saved = [entry, ...state.savedResumes.filter((item) => item.id !== entry.id)].slice(
        0,
        MAX_SAVED_RESUMES
      );
      return { ...state, savedResumes: saved, storageError: null };
    }
    case 'HYDRATE_SAVED':
      return { ...state, savedResumes: action.payload };
    case 'STORAGE_ERROR':
      return { ...state, storageError: action.message };
    case 'LOAD_RESUME':
      return {
        ...state,
        resume: action.payload.resume,
        template: action.payload.template,
        storageError: null,
      };
    case 'DELETE_RESUME': {
      const saved = state.savedResumes.filter((r) => r.id !== action.id);
      return { ...state, savedResumes: saved, storageError: null };
    }
    case 'RESET':
      return { ...state, resume: initialResume, atsScore: 0, suggestions: [] };
    default:
      return state;
  }
}

/*
 * The resume store is split into three contexts so a keystroke in the editor
 * only re-renders components that actually consume the document. Template and
 * ATS panels no longer re-render on every character typed.
 */
type ResumeMeta = Pick<
  ResumeState,
  'template' | 'atsScore' | 'suggestions' | 'isGenerating' | 'isImproving' | 'savedResumes' | 'storageError'
>;
type ResumeActions = Omit<ResumeContextValue, keyof ResumeState>;

const ResumeDocumentContext = createContext<Resume | null>(null);
const ResumeMetaContext = createContext<ResumeMeta | null>(null);
const ResumeActionsContext = createContext<ResumeActions | null>(null);

export function ResumeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const skipFirstPersist = useRef(true);

  // Persist library changes. Kept out of the reducer so a failed write can be
  // reported instead of silently pretending the resume was stored.
  useEffect(() => {
    if (skipFirstPersist.current) {
      skipFirstPersist.current = false;
      return;
    }
    const result = persistSavedResumes(state.savedResumes);
    if (!result.ok) {
      dispatch({ type: 'STORAGE_ERROR', message: result.error });
    } else if (state.storageError) {
      dispatch({ type: 'STORAGE_ERROR', message: null });
    }
  }, [state.savedResumes, state.storageError]);

  // Keep multiple tabs (and the HERA profile importer) in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SAVED_RESUMES_KEY && event.key !== null) return;
      dispatch({ type: 'HYDRATE_SAVED', payload: loadSavedResumes() });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setResume = useCallback((data: Resume) => dispatch({ type: 'SET_RESUME', payload: data }), []);
  const updateField = useCallback(
    (field: keyof Resume, value: unknown) => dispatch({ type: 'UPDATE_FIELD', field, value }),
    []
  );
  const updatePersonal = useCallback(
    (data: Partial<PersonalInfo>) => dispatch({ type: 'UPDATE_PERSONAL', payload: data }),
    []
  );
  const setTemplate = useCallback((t: TemplateType) => dispatch({ type: 'SET_TEMPLATE', payload: t }), []);
  const setAts = useCallback(
    (score: number, suggestions: string[]) => dispatch({ type: 'SET_ATS', score, suggestions }),
    []
  );
  const setGenerating = useCallback((v: boolean) => dispatch({ type: 'SET_GENERATING', payload: v }), []);
  const setImproving = useCallback((v: boolean) => dispatch({ type: 'SET_IMPROVING', payload: v }), []);
  const saveResume = useCallback((name: string) => dispatch({ type: 'SAVE_RESUME', name }), []);
  const loadResume = useCallback(
    (data: { resume: Resume; template: TemplateType }) => dispatch({ type: 'LOAD_RESUME', payload: data }),
    []
  );
  const deleteResume = useCallback((id: number) => dispatch({ type: 'DELETE_RESUME', id }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);

  const meta = useMemo<ResumeMeta>(
    () => ({
      template: state.template,
      atsScore: state.atsScore,
      suggestions: state.suggestions,
      isGenerating: state.isGenerating,
      isImproving: state.isImproving,
      savedResumes: state.savedResumes,
      storageError: state.storageError,
    }),
    [
      state.template,
      state.atsScore,
      state.suggestions,
      state.isGenerating,
      state.isImproving,
      state.savedResumes,
      state.storageError,
    ]
  );

  const actions = useMemo<ResumeActions>(
    () => ({
      setResume,
      updateField,
      updatePersonal,
      setTemplate,
      setAts,
      setGenerating,
      setImproving,
      saveResume,
      loadResume,
      deleteResume,
      reset,
    }),
    [
      setResume,
      updateField,
      updatePersonal,
      setTemplate,
      setAts,
      setGenerating,
      setImproving,
      saveResume,
      loadResume,
      deleteResume,
      reset,
    ]
  );

  return (
    <ResumeActionsContext value={actions}>
      <ResumeMetaContext value={meta}>
        <ResumeDocumentContext value={state.resume}>{children}</ResumeDocumentContext>
      </ResumeMetaContext>
    </ResumeActionsContext>
  );
}

export function useResumeDocument(): Resume {
  const ctx = useContext(ResumeDocumentContext);
  if (!ctx) throw new Error('useResumeDocument must be used within ResumeProvider');
  return ctx;
}

export function useResumeMeta(): ResumeMeta {
  const ctx = useContext(ResumeMetaContext);
  if (!ctx) throw new Error('useResumeMeta must be used within ResumeProvider');
  return ctx;
}

export function useResumeActions(): ResumeActions {
  const ctx = useContext(ResumeActionsContext);
  if (!ctx) throw new Error('useResumeActions must be used within ResumeProvider');
  return ctx;
}

/**
 * Convenience hook for components that need the whole store. Prefer the
 * granular hooks above when only one slice is needed.
 */
export function useResume(): ResumeContextValue {
  const resume = useResumeDocument();
  const meta = useResumeMeta();
  const actions = useResumeActions();

  return useMemo<ResumeContextValue>(
    () => ({ resume, ...meta, ...actions }),
    [resume, meta, actions]
  );
}
