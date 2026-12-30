import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Flame,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2
} from 'lucide-react';
import { GARMENT_CATEGORIES, INITIAL_HERO_BANNERS } from '../../config/constants';
import { MEDIA_ASSETS } from '../../config/mediaAssets';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';
import { HeroBannerSlide } from '../../types';
import {
  isValidHeroBannerImageUrl,
  resolveHeroBannerImage
} from '../../utils/heroBannerUtils';
import { LocalImageUploader } from '../common/LocalImageUploader';

const HERO_PRESET_OPTIONS: Array<{ label: string; key: string; url: string }> = [
  { label: '11.11 Mega Campaign', key: 'preset:heroTheStepsCampaign', url: MEDIA_ASSETS.heroTheStepsCampaign },
  { label: 'Titanium Smart Watch', key: 'preset:prodSmartwatchPro', url: MEDIA_ASSETS.prodSmartwatchPro },
  { label: 'ANC Wireless Earbuds', key: 'preset:prodEarbudsAnc', url: MEDIA_ASSETS.prodEarbudsAnc },
  { label: 'K-Beauty Serum Combo', key: 'preset:prodSkincareSerum', url: MEDIA_ASSETS.prodSkincareSerum },
  { label: 'Festive Panjabi', key: 'preset:prodMensPanjabi', url: MEDIA_ASSETS.prodMensPanjabi },
  { label: 'Home Appliance', key: 'preset:prodHomeAppliance', url: MEDIA_ASSETS.prodHomeAppliance },
  { label: 'Ergonomic Chair', key: 'preset:prodErgoChair', url: MEDIA_ASSETS.prodErgoChair },
  { label: 'Mechanical Keyboard', key: 'preset:prodMechanicalKeyboard', url: MEDIA_ASSETS.prodMechanicalKeyboard }
];

export const HeroBannerManagerView: React.FC = () => {
  const { heroBanners, updateHeroBanners, resetHeroBanners } = useStore();
  const { addToast } = useNotification();

  const [draftSlides, setDraftSlides] = useState<HeroBannerSlide[]>(() =>
    structuredClone(heroBanners.length > 0 ? heroBanners : INITIAL_HERO_BANNERS)
  );
  const [selectedSlideId, setSelectedSlideId] = useState<string>(() =>
    (heroBanners[0] || INITIAL_HERO_BANNERS[0]).id
  );
  const [imageUrlInput, setImageUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isResetConfirming, setIsResetConfirming] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<'selected' | 'carousel'>('selected');
  const [previewCarouselIdx, setPreviewCarouselIdx] = useState<number>(0);

  // Sync draft when server-hydrated banners arrive if user hasn't modified yet
  const isDirty = useMemo(() => {
    return JSON.stringify(draftSlides) !== JSON.stringify(heroBanners);
  }, [draftSlides, heroBanners]);

  useEffect(() => {
    if (!isDirty && heroBanners.length > 0) {
      setDraftSlides(structuredClone(heroBanners));
      if (!heroBanners.some((s) => s.id === selectedSlideId)) {
        setSelectedSlideId(heroBanners[0].id);
      }
    }
  }, [heroBanners, isDirty, selectedSlideId]);

  const selectedSlide = useMemo(() => {
    return draftSlides.find((s) => s.id === selectedSlideId) || draftSlides[0];
  }, [draftSlides, selectedSlideId]);

  const activeSlides = useMemo(() => {
    const active = draftSlides.filter((s) => s.isActive);
    return active.length > 0 ? active : draftSlides;
  }, [draftSlides]);

  const previewSlide = useMemo(() => {
    if (previewMode === 'selected') return selectedSlide;
    const safeIdx = activeSlides.length > 0 ? previewCarouselIdx % activeSlides.length : 0;
    return activeSlides[safeIdx] || selectedSlide;
  }, [previewMode, selectedSlide, activeSlides, previewCarouselIdx]);

  const updateSelectedSlide = (patch: Partial<HeroBannerSlide>) => {
    if (!selectedSlide) return;
    setDraftSlides((prev) =>
      prev.map((slide) => (slide.id === selectedSlide.id ? { ...slide, ...patch } : slide))
    );
  };

  const handleAddSlide = () => {
    if (draftSlides.length >= 10) {
      addToast('Slide Limit Reached', 'You can configure up to 10 hero banner slides.', 'warning');
      return;
    }
    const newId = `hero-slide-${Date.now()}`;
    const newSlide: HeroBannerSlide = {
      id: newId,
      badge: 'NEW CAMPAIGN',
      title: 'Featured Storefront Offer',
      subtitle: 'Highlight seasonal deals, new arrivals, and exclusive EPS payment discounts.',
      cta: 'Shop Now',
      category: 'all',
      image: 'preset:heroTheStepsCampaign',
      isActive: true,
      sortOrder: draftSlides.length
    };
    setDraftSlides((prev) => [...prev, newSlide]);
    setSelectedSlideId(newId);
    setPreviewMode('selected');
  };

  const handleDuplicateSlide = (slide: HeroBannerSlide) => {
    if (draftSlides.length >= 10) {
      addToast('Slide Limit Reached', 'Maximum of 10 slides allowed.', 'warning');
      return;
    }
    const newId = `hero-slide-${Date.now()}`;
    const copy: HeroBannerSlide = {
      ...slide,
      id: newId,
      title: `${slide.title} (Copy)`.slice(0, 160),
      sortOrder: draftSlides.length
    };
    setDraftSlides((prev) => [...prev, copy]);
    setSelectedSlideId(newId);
  };

  const handleDeleteSlide = (slideId: string) => {
    if (draftSlides.length <= 1) {
      addToast('Cannot Remove Slide', 'At least 1 hero banner slide must remain active.', 'warning');
      return;
    }
    const remaining = draftSlides
      .filter((s) => s.id !== slideId)
      .map((s, idx) => ({ ...s, sortOrder: idx }));
    if (!remaining.some((s) => s.isActive)) {
      remaining[0].isActive = true;
    }
    setDraftSlides(remaining);
    if (selectedSlideId === slideId) {
      setSelectedSlideId(remaining[0].id);
    }
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftSlides.length) return;
    const copy = [...draftSlides];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setDraftSlides(copy.map((s, idx) => ({ ...s, sortOrder: idx })));
  };

  const handleToggleSlideActive = (slideId: string) => {
    const target = draftSlides.find((s) => s.id === slideId);
    if (!target) return;
    const activeCount = draftSlides.filter((s) => s.isActive).length;
    if (target.isActive && activeCount <= 1) {
      addToast('Active Slide Required', 'At least 1 slide must remain active on the storefront.', 'warning');
      return;
    }
    setDraftSlides((prev) =>
      prev.map((s) => (s.id === slideId ? { ...s, isActive: !s.isActive } : s))
    );
  };

  const handleApplyImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!isValidHeroBannerImageUrl(trimmed)) {
      setUrlError(
        'Enter a valid http(s) URL, relative /path, or raster image data URL (PNG/JPG/WebP/GIF).'
      );
      return;
    }
    setUrlError('');
    updateSelectedSlide({ image: trimmed });
    setImageUrlInput('');
    addToast('Banner Image Applied', 'Click Publish Changes to push live to the storefront.', 'info');
  };

  const handleLocalImagesUploaded = (urls: string[]) => {
    const uploaded = urls[0];
    if (!uploaded) return;
    if (!isValidHeroBannerImageUrl(uploaded)) {
      setUrlError(
        'Unsupported image format for hero banners. Please upload a PNG, JPG, WebP, or GIF image.'
      );
      return;
    }
    setUrlError('');
    updateSelectedSlide({ image: uploaded });
  };

  const handlePublishChanges = async () => {
    for (const slide of draftSlides) {
      if (!slide.badge.trim() || !slide.title.trim() || !slide.cta.trim()) {
        setSelectedSlideId(slide.id);
        addToast(
          'Missing Required Fields',
          'Each hero slide requires a Badge, Headline Title, and CTA Button label.',
          'warning'
        );
        return;
      }
      if (!isValidHeroBannerImageUrl(slide.image)) {
        setSelectedSlideId(slide.id);
        addToast('Invalid Banner Image', `Slide "${slide.title}" needs a valid banner image.`, 'warning');
        return;
      }
    }

    setIsSaving(true);
    try {
      const normalized = draftSlides.map((s, idx) => ({ ...s, sortOrder: idx }));
      const saved = await updateHeroBanners(normalized);
      setDraftSlides(structuredClone(saved));
    } catch (err: any) {
      addToast('Publish Failed', err?.message || 'Unable to save hero banner changes.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsSaving(true);
    try {
      const defaults = await resetHeroBanners();
      setDraftSlides(structuredClone(defaults));
      setSelectedSlideId(defaults[0].id);
      setIsResetConfirming(false);
    } catch (err: any) {
      addToast('Reset Failed', err?.message || 'Unable to reset hero banners.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#ff4300]" />
              <span>Storefront Hero Banner Manager</span>
            </h3>
            {isDirty && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 text-[11px] font-semibold">
                Unsaved Draft
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Customize campaign slides, background imagery, headlines, and target categories shown on your storefront home hero banner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isResetConfirming ? (
            <div className="inline-flex items-center gap-2 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-rose-700 dark:text-rose-300 font-medium">Reset to defaults?</span>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={isSaving}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setIsResetConfirming(false)}
                className="px-2 py-1 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsResetConfirming(true)}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleAddSlide}
            disabled={draftSlides.length >= 10 || isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add Slide ({draftSlides.length}/10)</span>
          </button>

          <button
            type="button"
            onClick={handlePublishChanges}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#465FFF] hover:bg-[#3641F5] disabled:opacity-60 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Publishing...' : 'Save & Publish Banner'}</span>
          </button>
        </div>
      </div>

      {/* Live Storefront Preview Card */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Live Storefront Preview
            </h4>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Exact visual preview of how your banner renders for shoppers on the homepage.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-gray-100 dark:bg-gray-800 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setPreviewMode('selected')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                previewMode === 'selected'
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-gray-600 dark:text-gray-400'
              }`}
            >
              Selected Slide
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('carousel')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                previewMode === 'carousel'
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-gray-600 dark:text-gray-400'
              }`}
            >
              Active Carousel ({activeSlides.length})
            </button>
          </div>
        </div>

        {previewSlide && (
          <div className="relative rounded-[8px] overflow-hidden bg-[#292933] min-h-[250px] sm:min-h-[300px] flex items-center shadow-sm">
            <img
              src={resolveHeroBannerImage(previewSlide.image, MEDIA_ASSETS)}
              alt={previewSlide.title}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55 transition-all duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1b1b28]/95 via-[#1b1b28]/75 to-transparent" />

            <div className="relative z-10 p-6 sm:p-10 max-w-xl space-y-3.5 text-white">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#ff4300] bg-white/10 px-2.5 py-1 rounded">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{previewSlide.badge || 'CAMPAIGN'}</span>
                </span>
                {!previewSlide.isActive && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 text-[10px] font-semibold uppercase">
                    Hidden on Storefront
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-3xl font-bold leading-tight text-white">
                {previewSlide.title || 'Banner Headline'}
              </h1>

              <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                {previewSlide.subtitle || 'Campaign subtitle description'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="px-5 py-2.5 bg-[#ff4300] text-white text-xs font-semibold rounded-[5px]">
                  {previewSlide.cta || 'Shop Now'}
                </span>
                <span className="px-4 py-2.5 bg-white/15 text-white border border-white/30 text-xs font-semibold rounded-[5px]">
                  Collect Vouchers
                </span>
              </div>
            </div>

            {previewMode === 'carousel' && activeSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewCarouselIdx(
                      (prev) => (prev - 1 + activeSlides.length) % activeSlides.length
                    )
                  }
                  className="flex absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-[#ff4300] text-white items-center justify-center cursor-pointer"
                  aria-label="Preview previous slide"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewCarouselIdx((prev) => (prev + 1) % activeSlides.length)
                  }
                  className="flex absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-[#ff4300] text-white items-center justify-center cursor-pointer"
                  aria-label="Preview next slide"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
                  {activeSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPreviewCarouselIdx(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        previewCarouselIdx % activeSlides.length === idx
                          ? 'w-6 bg-[#ff4300]'
                          : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                      aria-label={`Preview slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace: Slide Deck + Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Slide List & Reorder */}
        <div className="xl:col-span-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Banner Slides ({draftSlides.length})
            </h4>
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              {activeSlides.length} active
            </span>
          </div>

          <div className="space-y-2.5">
            {draftSlides.map((slide, index) => {
              const isSelected = selectedSlide?.id === slide.id;
              const catLabel =
                GARMENT_CATEGORIES.find((c) => c.id === slide.category)?.name || slide.category;

              return (
                <div
                  key={slide.id}
                  onClick={() => {
                    setSelectedSlideId(slide.id);
                    setPreviewMode('selected');
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'border-[#465FFF] bg-[#ECF3FF]/45 dark:bg-[#465FFF]/10 dark:border-[#7592FF]'
                      : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveHeroBannerImage(slide.image, MEDIA_ASSETS)}
                      alt={slide.title}
                      className="w-20 h-14 rounded-lg object-cover bg-gray-200 dark:bg-gray-800 shrink-0 border border-gray-200 dark:border-gray-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono-num font-bold uppercase text-[#465FFF] dark:text-[#7592FF]">
                          Slide #{index + 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            slide.isActive
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-gray-200 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                          }`}
                        >
                          {slide.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-1 mt-0.5">
                        {slide.title || 'Untitled Banner'}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {slide.cta} → {catLabel}
                      </p>
                    </div>
                  </div>

                  {/* Quick Slide Actions */}
                  <div
                    className="flex items-center justify-between pt-2 border-t border-gray-200/80 dark:border-gray-800"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveSlide(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900 disabled:opacity-35 cursor-pointer"
                        title="Move slide up"
                        aria-label={`Move slide ${index + 1} up`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSlide(index, 1)}
                        disabled={index === draftSlides.length - 1}
                        className="p-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900 disabled:opacity-35 cursor-pointer"
                        title="Move slide down"
                        aria-label={`Move slide ${index + 1} down`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSlideActive(slide.id)}
                        className="p-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900 cursor-pointer"
                        title={slide.isActive ? 'Hide slide' : 'Activate slide'}
                        aria-label={slide.isActive ? 'Hide slide' : 'Activate slide'}
                      >
                        {slide.isActive ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-gray-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSlide(slide)}
                        disabled={draftSlides.length >= 10}
                        className="p-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-gray-900 disabled:opacity-35 cursor-pointer"
                        title="Duplicate slide"
                        aria-label={`Duplicate slide ${index + 1}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(slide.id)}
                      disabled={draftSlides.length <= 1}
                      className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-100 disabled:opacity-35 cursor-pointer"
                      title="Delete slide"
                      aria-label={`Delete slide ${index + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Slide Editor */}
        {selectedSlide && (
          <div className="xl:col-span-7 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-200 dark:border-gray-800">
              <div>
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                  Edit Slide Content &amp; Background Image
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  Changes preview immediately above; click Save &amp; Publish Banner to update the live storefront.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedSlide.isActive}
                  onChange={() => handleToggleSlideActive(selectedSlide.id)}
                  className="rounded border-gray-300 text-[#465FFF] focus:ring-[#465FFF]"
                />
                <span>Visible on Storefront</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Campaign Badge *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={selectedSlide.badge}
                  onChange={(e) => updateSelectedSlide({ badge: e.target.value })}
                  placeholder="e.g. MEGA CAMPAIGN · UP TO 40% OFF"
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:border-[#465FFF]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  CTA Button Label *
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={selectedSlide.cta}
                  onChange={(e) => updateSelectedSlide({ cta: e.target.value })}
                  placeholder="e.g. Shop Flash Deals"
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:border-[#465FFF]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Headline Title *
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={selectedSlide.title}
                  onChange={(e) => updateSelectedSlide({ title: e.target.value })}
                  placeholder="Enter main promotional headline"
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white font-semibold focus:outline-none focus:border-[#465FFF]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Subtitle / Description
                </label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={selectedSlide.subtitle}
                  onChange={(e) => updateSelectedSlide({ subtitle: e.target.value })}
                  placeholder="Enter supporting details (warranty, delivery, payment offers)"
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:border-[#465FFF]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  CTA Target Category
                </label>
                <select
                  value={selectedSlide.category}
                  onChange={(e) => updateSelectedSlide({ category: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:border-[#465FFF]"
                >
                  {GARMENT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.nameBn})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Banner Image Selection */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-4">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#465FFF]" />
                  <span>Hero Background Image</span>
                </h5>
                <span className="text-[11px] font-mono-num text-gray-400">
                  Recommended 1440×600px landscape
                </span>
              </div>

              {/* Upload from Local Drive */}
              <LocalImageUploader
                multiple={false}
                maxFiles={1}
                maxWidth={1440}
                maxHeight={720}
                quality={0.82}
                onImagesUploaded={handleLocalImagesUploaded}
                label="Upload Custom Hero Banner Image"
                description="Auto-optimized landscape PNG, JPG, WebP, or GIF banner image"
              />

              {/* External Image URL Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Or Paste External Banner Image URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => {
                        setImageUrlInput(e.target.value);
                        setUrlError('');
                      }}
                      placeholder="https://example.com/campaign-banner.jpg"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#465FFF]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyImageUrl}
                    disabled={!imageUrlInput.trim()}
                    className="px-4 h-10 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Apply Image URL
                  </button>
                </div>
                {urlError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{urlError}</p>}
              </div>

              {/* Studio Presets */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Quick-Select Studio Banner Assets
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {HERO_PRESET_OPTIONS.map((preset) => {
                    const selected = selectedSlide.image === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => {
                          setUrlError('');
                          updateSelectedSlide({ image: preset.key });
                        }}
                        className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#465FFF] ring-2 ring-[#465FFF]/30'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-400'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-16 object-cover bg-gray-100 dark:bg-gray-800"
                        />
                        <div className="px-2 py-1.5 bg-white dark:bg-gray-900 flex items-center justify-between gap-1">
                          <span className="text-[10px] font-medium text-gray-700 dark:text-gray-300 truncate">
                            {preset.label}
                          </span>
                          {selected && <Check className="w-3 h-3 text-[#465FFF] shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
