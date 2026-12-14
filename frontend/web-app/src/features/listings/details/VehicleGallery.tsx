"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Expand, RotateCw, X, ZoomIn } from "lucide-react";

type Props = {
  images: string[];
  panoramaImages: string[];
  has360View: boolean;
  title: string;
};

export default function VehicleGallery({
  images,
  panoramaImages,
  has360View,
  title,
}: Props) {
  const gallery = images.length > 0 ? images : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [mode360, setMode360] = useState(false);
  const [angleStep, setAngleStep] = useState(0);

  const activeImages = mode360 && panoramaImages.length > 0 ? panoramaImages : gallery;
  const currentUrl =
    mode360 && panoramaImages.length > 0
      ? panoramaImages[angleStep % panoramaImages.length]
      : activeImages[activeIndex] ?? gallery[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-16/10 bg-[#121316] border border-zinc-800 rounded-[2px] overflow-hidden group">
        {currentUrl ? (
          <img
            src={currentUrl}
            alt={title}
            onClick={() => setLightboxOpen(true)}
            className="w-full h-full object-cover cursor-zoom-in transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
            No vehicle imagery available
          </div>
        )}

        <div className="absolute top-3 right-3 flex items-center gap-2">
          {has360View && panoramaImages.length > 1 && (
            <button
              type="button"
              onClick={() => setMode360((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider border rounded-[2px] transition-colors ${
                mode360
                  ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00] font-bold"
                  : "bg-black/80 text-zinc-100 border-zinc-700 hover:border-[#C6FF00]"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              {mode360 ? "360° Active" : "360° View"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open fullscreen gallery"
            className="p-2 bg-black/80 border border-zinc-700 text-zinc-100 hover:border-[#C6FF00] hover:text-[#C6FF00] rounded-[2px]"
          >
            <Expand className="w-4 h-4" />
          </button>
        </div>

        {!mode360 && activeImages.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => setActiveIndex((i) => (i - 1 + activeImages.length) % activeImages.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-black/75 border border-zinc-700 text-white hover:border-[#C6FF00] rounded-[2px]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => setActiveIndex((i) => (i + 1) % activeImages.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-black/75 border border-zinc-700 text-white hover:border-[#C6FF00] rounded-[2px]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {mode360 && panoramaImages.length > 1 && (
        <div className="p-3 bg-[#121316] border border-zinc-800 rounded-[2px] flex items-center gap-4">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#C6FF00] shrink-0">
            360° Scrub ({angleStep + 1}/{panoramaImages.length})
          </span>
          <input
            type="range"
            min={0}
            max={panoramaImages.length - 1}
            value={angleStep}
            onChange={(e) => setAngleStep(Number(e.target.value))}
            className="w-full accent-[#C6FF00]"
          />
        </div>
      )}

      {gallery.length > 1 && !mode360 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {gallery.map((url, idx) => (
            <button
              key={url + idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-16/10 overflow-hidden border rounded-[2px] transition-all ${
                idx === activeIndex
                  ? "border-[#C6FF00] ring-1 ring-[#C6FF00]"
                  : "border-zinc-800 opacity-70 hover:opacity-100"
              }`}
            >
              <img src={url} alt={`${title} view ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && currentUrl && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
            <span className="font-display text-sm font-semibold text-white">{title}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-[2px] ${
                  zoomed ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]" : "border-zinc-700 text-white"
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                {zoomed ? "Reset Zoom" : "Zoom 1.75x"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setLightboxOpen(false);
                }}
                className="p-2 border border-zinc-700 text-white rounded-[2px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            <img
              src={currentUrl}
              alt={title}
              onClick={() => setZoomed((z) => !z)}
              className={`max-h-[82vh] transition-transform duration-300 cursor-zoom-in ${
                zoomed ? "scale-175 cursor-zoom-out" : "scale-100 object-contain"
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
