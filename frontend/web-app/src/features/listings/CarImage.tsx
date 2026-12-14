"use client";

import { useState } from "react";
import { CarFront } from "lucide-react";

type Props = {
  imageUrl: string;
  alt?: string;
  className?: string;
};

export default function CarImage({ imageUrl, alt = "Vehicle photograph", className = "" }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  if (errored || !imageUrl) {
    return (
      <div
        className={`w-full aspect-16/10 bg-[#14151a] flex flex-col items-center justify-center text-zinc-500 border-b border-zinc-800 ${className}`}
      >
        <CarFront className="w-10 h-10 mb-2 text-zinc-600" />
        <span className="text-[11px] uppercase tracking-[0.16em]">Image Unavailable</span>
      </div>
    );
  }

  return (
    <div className={`relative w-full aspect-16/10 overflow-hidden bg-[#14151a] ${className}`}>
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        className={`h-full w-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.03] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
      {!loaded && (
        <div className="absolute inset-0 bg-zinc-900 animate-pulse" />
      )}
    </div>
  );
}
