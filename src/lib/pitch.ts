import { resourceRequestOptions, trackNames, type TrackName } from '../data/tracks';

export const PITCH_STORAGE_KEY = 'scorpious2.lead-project.v1';

export interface PitchDraft {
  track: TrackName | '';
  title: string;
  problem: string;
  leadName: string;
  resourceRequests: string[];
  customResourceRequest: string;
}

export interface PreparedPitch extends PitchDraft {
  preparedAt: string;
}

export interface PitchState {
  version: 1;
  draft: PitchDraft;
  preparation: PreparedPitch | null;
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const emptyPitchDraft = (): PitchDraft => ({
  track: '',
  title: '',
  problem: '',
  leadName: '',
  resourceRequests: [],
  customResourceRequest: '',
});

export const emptyPitchState = (): PitchState => ({
  version: 1,
  draft: emptyPitchDraft(),
  preparation: null,
});

export function isTrackName(value: unknown): value is TrackName {
  return typeof value === 'string' && trackNames.some((track) => track === value);
}

export function normalizePitchDraft(value: unknown): PitchDraft | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<PitchDraft>;
  if (!isTrackName(candidate.track)) return null;
  if (typeof candidate.title !== 'string' || typeof candidate.problem !== 'string') return null;
  if (candidate.leadName !== undefined && typeof candidate.leadName !== 'string') return null;
  if (!Array.isArray(candidate.resourceRequests)) return null;
  if (candidate.resourceRequests.some((resource) => typeof resource !== 'string' || !resourceRequestOptions.includes(resource as (typeof resourceRequestOptions)[number]))) return null;
  if (candidate.customResourceRequest !== undefined && typeof candidate.customResourceRequest !== 'string') return null;

  return {
    track: candidate.track,
    title: candidate.title.trim().slice(0, 100),
    problem: candidate.problem.trim().slice(0, 800),
    leadName: (candidate.leadName ?? '').trim().slice(0, 60),
    resourceRequests: [...new Set(candidate.resourceRequests)].slice(0, resourceRequestOptions.length),
    customResourceRequest: (candidate.customResourceRequest ?? '').trim().slice(0, 120),
  };
}

export function savePitchState(storage: StorageLike, state: PitchState): void {
  storage.setItem(PITCH_STORAGE_KEY, JSON.stringify(state));
}

export function loadPitchState(storage: StorageLike): PitchState {
  try {
    const raw = storage.getItem(PITCH_STORAGE_KEY);
    if (!raw) return emptyPitchState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyPitchState();
    const value = parsed as Partial<PitchState>;
    const draft = normalizePitchDraft(value.draft);
    if (value.version !== 1 || !draft) return emptyPitchState();

    let preparation: PreparedPitch | null = null;
    if (value.preparation && typeof value.preparation === 'object') {
      const saved = value.preparation as Partial<PreparedPitch>;
      const preparedDraft = normalizePitchDraft(saved);
      if (preparedDraft && typeof saved.preparedAt === 'string') {
        preparation = { ...preparedDraft, preparedAt: saved.preparedAt.slice(0, 64) };
      }
    }
    return { version: 1, draft, preparation };
  } catch {
    return emptyPitchState();
  }
}

export function preparePitch(storage: StorageLike, draft: PitchDraft, preparedAt = new Date().toISOString()): PitchState {
  const normalized = normalizePitchDraft(draft);
  if (!normalized || validatePitch(normalized).length > 0) {
    throw new Error('Complete the required pitch fields before preparing it.');
  }
  const state: PitchState = {
    version: 1,
    draft: normalized,
    preparation: { ...normalized, preparedAt },
  };
  savePitchState(storage, state);
  return state;
}


export function createLabSpecBrief(draft: PitchDraft, preparedAt = new Date().toISOString()): string {
  const normalized = normalizePitchDraft(draft);
  if (!normalized || validatePitch(normalized).length > 0) throw new Error('Complete the lab spec before copying it.');
  const resources = [...normalized.resourceRequests, ...(normalized.customResourceRequest ? [normalized.customResourceRequest] : [])];
  return [
    'SCORPIOUS_2.0 LAB SPEC BRIEF',
    `REVISION: ${preparedAt}`,
    `DOMAIN: ${normalized.track}`,
    `PROJECT: ${normalized.title}`,
    '',
    'TEST OBJECTIVE',
    normalized.problem,
    '',
    'REQUIRED HARDWARE / TEAMMATES',
    ...(resources.length ? resources.map((item) => `- ${item}`) : ['- TO BE SPECIFIED']),
    '',
    'HANDOFF',
    '- Define input, output, pass criteria, and measurement method before build.',
    '- Record the tested revision and attach source links.',
  ].join('\n');
}

export function createPitchMailtoUrl(draft: PitchDraft): string {
  const normalized = normalizePitchDraft(draft);
  if (!normalized || validatePitch(normalized).length > 0) {
    throw new Error('Complete the required pitch fields before preparing an email.');
  }
  const resources = [
    ...normalized.resourceRequests,
    ...(normalized.customResourceRequest ? [normalized.customResourceRequest] : []),
  ];
  const body = [
    'Hello SCORPIOUS_2.0,',
    '',
    `Project: ${normalized.title}`,
    `Track: ${normalized.track}`,
    ...(normalized.leadName ? [`Lead name: ${normalized.leadName}`] : []),
    '',
    'Problem statement:',
    normalized.problem,
    '',
    'Requested hardware / compute resources:',
    ...(resources.length ? resources.map((resource) => `- ${resource}`) : ['- No specific resources requested']),
    '',
    'This draft was prepared on my device. I will review and send it myself.',
  ].join('\n');
  const subject = `Project pitch: ${normalized.title}`;
  return `mailto:scorpious2.0srtx@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

function decodeBase64Url(value: string): string {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function createPitchShareUrl(draft: PitchDraft, baseUrl: string): string {
  const normalized = normalizePitchDraft(draft);
  if (!normalized || validatePitch(normalized).length > 0) {
    throw new Error('A valid pitch is required before sharing.');
  }
  const payload = {
    version: 1,
    track: normalized.track,
    title: normalized.title,
    problem: normalized.problem,
    resourceRequests: normalized.resourceRequests,
    customResourceRequest: normalized.customResourceRequest,
  };
  const url = new URL(baseUrl);
  url.searchParams.set('pitch', encodeBase64Url(JSON.stringify(payload)));
  url.hash = 'pitch-card';
  return url.toString();
}

export function parseSharedPitch(search: string): PitchDraft | null {
  try {
    const encoded = new URLSearchParams(search).get('pitch');
    if (!encoded || encoded.length > 18000) return null;
    const parsed: unknown = JSON.parse(decodeBase64Url(encoded));
    if (!parsed || typeof parsed !== 'object' || (parsed as { version?: number }).version !== 1) return null;
    return normalizePitchDraft(parsed);
  } catch {
    return null;
  }
}

export function validatePitch(draft: PitchDraft): string[] {
  const errors: string[] = [];
  if (!draft || typeof draft !== 'object' || !isTrackName(draft.track)) errors.push('Choose an engineering domain.');
  if (typeof draft?.title !== 'string' || draft.title.trim().length < 4) errors.push('Add a project title of at least 4 characters.');
  if (typeof draft?.title === 'string' && draft.title.trim().length > 100) errors.push('Keep the project title under 100 characters.');
  if (typeof draft?.problem !== 'string' || draft.problem.trim().length < 24) errors.push('Describe the problem in at least 24 characters.');
  if (typeof draft?.problem === 'string' && draft.problem.trim().length > 800) errors.push('Keep the problem statement under 800 characters.');
  if (typeof draft?.customResourceRequest === 'string' && draft.customResourceRequest.trim().length > 120) errors.push('Keep the custom resource request under 120 characters.');
  return errors;
}
