export const HERO_MEDIA_PRESET_KEYS = [
  'heroTheStepsCampaign',
  'prodSmartwatchPro',
  'prodEarbudsAnc',
  'prodSkincareSerum',
  'prodMensPanjabi',
  'prodHomeAppliance',
  'prodErgoChair',
  'prodMechanicalKeyboard'
] as const;

export type HeroMediaPresetKey = (typeof HERO_MEDIA_PRESET_KEYS)[number];

const PRESET_KEY_SET = new Set<string>(HERO_MEDIA_PRESET_KEYS);
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_HERO_IMAGE_LENGTH = 2_000_000;

export function isValidHeroBannerImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_HERO_IMAGE_LENGTH) return false;

  if (trimmed.startsWith('preset:')) {
    return PRESET_KEY_SET.has(trimmed.slice('preset:'.length));
  }

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('\\') && !/[\r\n]/.test(trimmed);
  }

  if (trimmed.toLowerCase().startsWith('data:')) {
    return SAFE_DATA_IMAGE_REGEX.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function sanitizeHeroBannerImageUrl(
  raw: unknown,
  fallback = 'preset:heroTheStepsCampaign'
): string {
  if (typeof raw === 'string' && isValidHeroBannerImageUrl(raw)) {
    return raw.trim();
  }
  return fallback;
}

export function resolveHeroBannerImage(
  image: string | undefined,
  mediaAssets?: Record<string, string>
): string {
  const defaultAsset = mediaAssets?.heroTheStepsCampaign || '';
  if (!image || typeof image !== 'string') return defaultAsset;

  const trimmed = image.trim();
  if (trimmed.startsWith('preset:')) {
    const key = trimmed.slice('preset:'.length);
    if (mediaAssets && PRESET_KEY_SET.has(key) && mediaAssets[key]) {
      return mediaAssets[key];
    }
    return defaultAsset;
  }

  if (isValidHeroBannerImageUrl(trimmed)) {
    return trimmed;
  }

  return defaultAsset;
}
