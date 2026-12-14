"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Auction, PriceEstimateResponse } from "@/lib/types";
import {
  createListing,
  estimateVehiclePrice,
  updateListing,
} from "@/features/listings/actions";
import { toast } from "@/components/ui/toast";
import { formatInrCompact, formatKm, parseJsonArray } from "@/lib/utils";

type Props = {
  auction?: Auction;
};

type WizardData = {
  make: string;
  model: string;
  variant: string;
  year: number;
  color: string;
  bodyType: string;
  city: string;
  state: string;
  registrationNumber: string;
  registrationYear: number;

  engineCapacity: string;
  horsepower: number;
  torque: string;
  topSpeedKmh: number;
  accelerationZeroToHundred: string;
  fuelType: string;
  transmission: string;
  drivetrain: string;
  mileage: number;

  ownershipCount: string;
  conditionGrade: string;
  inspectionScore: number;
  inspectionSummary: string;
  description: string;

  imageUrl: string;
  galleryUrls: string[];
  has360View: boolean;
  documents: { name: string; url: string }[];

  reservePrice: number;
  minBidIncrement: number;
  startMode: "now" | "scheduled";
  startsAt: string;
  auctionEnd: string;
};

const STEPS = [
  "Basic Info",
  "Technical Specs",
  "Condition",
  "Photos",
  "Documents",
  "Reserve & AI",
  "Schedule",
  "Preview",
];

const DRAFT_KEY = "apexbid_seller_wizard_draft_v1";

function defaultEndDate(days = 7) {
  const d = new Date(Date.now() + days * 86400 * 1000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function AuctionForm({ auction }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [step, setStep] = useState(0);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [estimate, setEstimate] = useState<PriceEstimateResponse | null>(null);
  const [estimating, setEstimating] = useState(false);

  const [form, setForm] = useState<WizardData>(() => {
    if (auction) {
      return {
        make: auction.make,
        model: auction.model,
        variant: auction.variant ?? "",
        year: auction.year,
        color: auction.color,
        bodyType: auction.bodyType || "Coupe",
        city: auction.city || "Mumbai",
        state: auction.state || "Maharashtra",
        registrationNumber: auction.registrationNumber || "MH-01-XX-0001",
        registrationYear: auction.registrationYear || auction.year,
        engineCapacity: auction.engineCapacity || "2,998 cc",
        horsepower: auction.horsepower || 340,
        torque: auction.torque || "500 Nm",
        topSpeedKmh: auction.topSpeedKmh || 250,
        accelerationZeroToHundred: auction.accelerationZeroToHundred || "4.5s",
        fuelType: auction.fuelType || "Petrol",
        transmission: auction.transmission || "Automatic",
        drivetrain: auction.drivetrain || "RWD",
        mileage: auction.mileage,
        ownershipCount: auction.ownershipCount || "1st Owner",
        conditionGrade: auction.conditionGrade || "Excellent (A)",
        inspectionScore: auction.inspectionScore || 92,
        inspectionSummary: auction.inspectionSummary || "",
        description: auction.description,
        imageUrl: auction.imageUrl,
        galleryUrls: parseJsonArray<string>(auction.imageUrlsJson, [auction.imageUrl]),
        has360View: auction.has360View,
        documents: parseJsonArray<{ name: string; url: string }>(auction.documentsJson, []),
        reservePrice: auction.reservePrice,
        minBidIncrement: auction.minBidIncrement || 25000,
        startMode: "now",
        startsAt: "",
        auctionEnd: auction.auctionEnd.slice(0, 16),
      };
    }

    return {
      make: "",
      model: "",
      variant: "",
      year: 2023,
      color: "",
      bodyType: "Coupe",
      city: "Mumbai",
      state: "Maharashtra",
      registrationNumber: "MH-01-XX-9001",
      registrationYear: 2023,
      engineCapacity: "2,998 cc Twin-Turbo",
      horsepower: 450,
      torque: "550 Nm",
      topSpeedKmh: 280,
      accelerationZeroToHundred: "4.1s",
      fuelType: "Petrol",
      transmission: "Automatic",
      drivetrain: "AWD",
      mileage: 8500,
      ownershipCount: "1st Owner",
      conditionGrade: "Excellent (A)",
      inspectionScore: 94,
      inspectionSummary: "Single-owner clean service history, zero accident record.",
      description: "",
      imageUrl: "",
      galleryUrls: [],
      has360View: false,
      documents: [],
      reservePrice: 4500000,
      minBidIncrement: 25000,
      startMode: "now",
      startsAt: "",
      auctionEnd: defaultEndDate(7),
    };
  });

  useEffect(() => {
    if (auction) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<WizardData>;
          setForm((prev) => ({ ...prev, ...parsed }));
        }
      } catch {}
    });
    return () => {
      cancelled = true;
    };
  }, [auction]);

  const update = <K extends keyof WizardData>(key: K, val: WizardData[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      toast.add({ title: "Draft Saved", description: "Listing progress saved locally." });
    } catch {}
  };

  const uploadFile = async (file: File, kind: "photo" | "doc") => {
    setUploadProgress(20);
    const body = new FormData();
    body.append("file", file);

    try {
      setUploadProgress(55);
      const res = await fetch("/api/upload", { method: "POST", body });
      setUploadProgress(90);
      if (!res.ok) {
        const err = await res.json();
        toast.add({ type: "error", title: "Upload Failed", description: err.error || "Unable to upload" });
        setUploadProgress(null);
        return;
      }

      const data = (await res.json()) as { url: string; fileName: string };
      if (kind === "photo") {
        setForm((prev) => ({
          ...prev,
          imageUrl: prev.imageUrl || data.url,
          galleryUrls: [...prev.galleryUrls, data.url],
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          documents: [...prev.documents, { name: data.fileName, url: data.url }],
        }));
      }
      setUploadProgress(100);
      setTimeout(() => setUploadProgress(null), 500);
    } catch {
      setUploadProgress(null);
      toast.add({ type: "error", title: "Upload Failed", description: "Network error during upload" });
    }
  };

  const runAiEstimate = async () => {
    if (!form.make || !form.model) {
      toast.add({ type: "error", title: "Missing info", description: "Enter Make and Model first." });
      return;
    }
    setEstimating(true);
    const res = await estimateVehiclePrice({
      make: form.make,
      model: form.model,
      year: form.year,
      mileage: form.mileage,
      conditionGrade: form.conditionGrade,
      fuelType: form.fuelType,
      city: form.city,
    });
    setEstimating(false);
    if (res.ok) {
      setEstimate(res.data);
    } else {
      toast.add({ type: "error", title: "Valuation error", description: res.error });
    }
  };

  const validateStep = (s: number): string | null => {
    if (s === 0 && (!form.make.trim() || !form.model.trim() || !form.color.trim())) {
      return "Make, Model, and Color are required.";
    }
    if (s === 2 && form.description.trim().length < 10) {
      return "Please provide a detailed vehicle description (at least 10 characters).";
    }
    if (s === 3 && !form.imageUrl.trim()) {
      return "Provide at least one primary vehicle photograph URL or upload an image.";
    }
    if (s === 6 && new Date(form.auctionEnd) <= new Date()) {
      return "Auction end date must be in the future.";
    }
    return null;
  };

  const nextStep = () => {
    const err = validateStep(step);
    if (err) {
      toast.add({ type: "error", title: "Validation", description: err });
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = () => {
    for (let i = 0; i < STEPS.length - 1; i++) {
      const err = validateStep(i);
      if (err) {
        setStep(i);
        toast.add({ type: "error", title: `Step ${i + 1}: ${STEPS[i]}`, description: err });
        return;
      }
    }

    const gallery = form.galleryUrls.length > 0 ? form.galleryUrls : [form.imageUrl];
    const payload = {
      ...(auction ? { id: auction.id } : {}),
      make: form.make.trim(),
      model: form.model.trim(),
      variant: form.variant.trim(),
      year: Number(form.year),
      color: form.color.trim(),
      bodyType: form.bodyType,
      city: form.city,
      state: form.state,
      registrationNumber: form.registrationNumber,
      registrationYear: Number(form.registrationYear),
      engineCapacity: form.engineCapacity,
      horsepower: Number(form.horsepower),
      torque: form.torque,
      topSpeedKmh: Number(form.topSpeedKmh),
      accelerationZeroToHundred: form.accelerationZeroToHundred,
      fuelType: form.fuelType,
      transmission: form.transmission,
      drivetrain: form.drivetrain,
      mileage: Number(form.mileage),
      ownershipCount: form.ownershipCount,
      conditionGrade: form.conditionGrade,
      inspectionScore: Number(form.inspectionScore),
      inspectionSummary: form.inspectionSummary,
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      imageUrlsJson: JSON.stringify(gallery),
      has360View: form.has360View,
      panoramaImagesJson: form.has360View ? JSON.stringify(gallery) : "[]",
      documentsJson: JSON.stringify(form.documents),
      reservePrice: Number(form.reservePrice || 0),
      minBidIncrement: Number(form.minBidIncrement || 10000),
      startsAt: form.startMode === "scheduled" && form.startsAt ? new Date(form.startsAt).toISOString() : null,
      auctionEnd: new Date(form.auctionEnd).toISOString(),
    };

    startTransition(async () => {
      if (auction) {
        const res = await updateListing(payload);
        if (!res.ok) {
          toast.add({ type: "error", title: `Update failed (${res.status})`, description: res.error });
          return;
        }
        toast.add({ title: "Listing Updated" });
        router.push(`/listings/${auction.id}`);
      } else {
        const res = await createListing(payload);
        if (!res.ok) {
          toast.add({ type: "error", title: `Creation failed (${res.status})`, description: res.error });
          return;
        }
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
        toast.add({ title: "Lot Published Live", description: `${res.data.year} ${res.data.make} ${res.data.model}` });
        router.push(`/listings/${res.data.id}`);
      }
    });
  };

  const inputCls =
    "w-full bg-[#09090B] border border-zinc-800 focus:border-[#C6FF00] outline-none px-3.5 py-2.5 text-xs text-white rounded-[2px]";
  const labelCls = "block text-[11px] uppercase tracking-[0.14em] text-zinc-400 mb-1.5";

  return (
    <div className="space-y-6">
      {/* Stepper Header */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`p-2 text-left border rounded-[2px] transition-colors ${
              idx === step
                ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]"
                : idx < step
                ? "bg-[#121316] text-emerald-400 border-emerald-500/40"
                : "bg-[#09090B] text-zinc-500 border-zinc-800"
            }`}
          >
            <div className="text-[10px] font-mono font-bold">0{idx + 1}</div>
            <div className="text-[11px] font-semibold truncate">{label}</div>
          </button>
        ))}
      </div>

      {/* Step Content */}
      <div className="bg-[#09090B] border border-zinc-800 p-6 rounded-[2px] space-y-5">
        {step === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Make *</label>
              <input className={inputCls} value={form.make} onChange={(e) => update("make", e.target.value)} placeholder="Porsche, BMW, Audi..." />
            </div>
            <div>
              <label className={labelCls}>Model *</label>
              <input className={inputCls} value={form.model} onChange={(e) => update("model", e.target.value)} placeholder="911, M4, RS5..." />
            </div>
            <div>
              <label className={labelCls}>Variant / Trim</label>
              <input className={inputCls} value={form.variant} onChange={(e) => update("variant", e.target.value)} placeholder="Competition, GT3, Performance..." />
            </div>
            <div>
              <label className={labelCls}>Exterior Color *</label>
              <input className={inputCls} value={form.color} onChange={(e) => update("color", e.target.value)} placeholder="Shark Blue, Isle of Man Green..." />
            </div>
            <div>
              <label className={labelCls}>Manufacturing Year</label>
              <input type="number" className={inputCls} value={form.year} onChange={(e) => update("year", Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Body Type</label>
              <select className={inputCls} value={form.bodyType} onChange={(e) => update("bodyType", e.target.value)}>
                <option>Coupe</option>
                <option>Sedan</option>
                <option>SUV</option>
                <option>Supercar</option>
                <option>Convertible</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>City (India)</label>
              <input className={inputCls} value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="Mumbai, Bengaluru, New Delhi..." />
            </div>
            <div>
              <label className={labelCls}>State</label>
              <input className={inputCls} value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="Maharashtra, Karnataka..." />
            </div>
            <div>
              <label className={labelCls}>Indian RTO Registration</label>
              <input className={inputCls} value={form.registrationNumber} onChange={(e) => update("registrationNumber", e.target.value)} placeholder="MH-01-XX-9113" />
            </div>
            <div>
              <label className={labelCls}>Registration Year</label>
              <input type="number" className={inputCls} value={form.registrationYear} onChange={(e) => update("registrationYear", Number(e.target.value))} />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Engine / Battery</label>
              <input className={inputCls} value={form.engineCapacity} onChange={(e) => update("engineCapacity", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Horsepower (HP)</label>
              <input type="number" className={inputCls} value={form.horsepower} onChange={(e) => update("horsepower", Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Torque</label>
              <input className={inputCls} value={form.torque} onChange={(e) => update("torque", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Top Speed (km/h)</label>
              <input type="number" className={inputCls} value={form.topSpeedKmh} onChange={(e) => update("topSpeedKmh", Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>0–100 km/h</label>
              <input className={inputCls} value={form.accelerationZeroToHundred} onChange={(e) => update("accelerationZeroToHundred", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Odometer (km)</label>
              <input type="number" className={inputCls} value={form.mileage} onChange={(e) => update("mileage", Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Fuel Type</label>
              <select className={inputCls} value={form.fuelType} onChange={(e) => update("fuelType", e.target.value)}>
                <option>Petrol</option>
                <option>Diesel</option>
                <option>Hybrid</option>
                <option>Electric</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Transmission</label>
              <select className={inputCls} value={form.transmission} onChange={(e) => update("transmission", e.target.value)}>
                <option>Automatic</option>
                <option>DCT</option>
                <option>PDK</option>
                <option>Manual</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Drivetrain</label>
              <select className={inputCls} value={form.drivetrain} onChange={(e) => update("drivetrain", e.target.value)}>
                <option>AWD</option>
                <option>RWD</option>
                <option>4WD</option>
                <option>FWD</option>
              </select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Ownership History</label>
                <select className={inputCls} value={form.ownershipCount} onChange={(e) => update("ownershipCount", e.target.value)}>
                  <option>1st Owner</option>
                  <option>2nd Owner</option>
                  <option>3rd Owner</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Condition Grade</label>
                <select className={inputCls} value={form.conditionGrade} onChange={(e) => update("conditionGrade", e.target.value)}>
                  <option>Concours (A+)</option>
                  <option>Excellent (A)</option>
                  <option>Very Good (B+)</option>
                  <option>Good (B)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Self-Inspection Score (1–100)</label>
                <input type="number" min={50} max={100} className={inputCls} value={form.inspectionScore} onChange={(e) => update("inspectionScore", Number(e.target.value))} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Inspection Notes</label>
              <input className={inputCls} value={form.inspectionSummary} onChange={(e) => update("inspectionSummary", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Detailed Description *</label>
              <textarea
                rows={4}
                className={inputCls}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Describe service history, modifications, PPF, tyres, warranty, and highlights..."
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>Primary Hero Photo URL *</label>
              <input
                className={inputCls}
                value={form.imageUrl}
                onChange={(e) => update("imageUrl", e.target.value)}
                placeholder="https://... or upload below"
              />
            </div>

            <div className="p-4 border border-dashed border-zinc-700 rounded-[2px] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs text-zinc-300">
                <ImagePlus className="w-5 h-5 text-[#C6FF00]" />
                <span>Upload vehicle photos (JPG, PNG, WEBP up to 10 MB)</span>
              </div>
              <label className="px-4 py-2 bg-[#121316] border border-zinc-700 hover:border-[#C6FF00] text-xs font-semibold uppercase tracking-wider text-white rounded-[2px] cursor-pointer inline-flex items-center gap-2">
                <Upload className="w-3.5 h-3.5" />
                Select Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadFile(f, "photo");
                  }}
                />
              </label>
            </div>

            {uploadProgress !== null && (
              <div className="w-full bg-zinc-900 h-2 rounded-[2px] overflow-hidden">
                <div className="bg-[#C6FF00] h-full transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={form.has360View}
                onChange={(e) => update("has360View", e.target.checked)}
                className="accent-[#C6FF00]"
              />
              Enable 360° interactive scrub mode across uploaded gallery angles
            </label>

            {(form.imageUrl || form.galleryUrls.length > 0) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[...(form.imageUrl && !form.galleryUrls.includes(form.imageUrl) ? [form.imageUrl] : []), ...form.galleryUrls].map((url, idx) => (
                  <div key={url + idx} className="relative aspect-16/10 border border-zinc-800 rounded-[2px] overflow-hidden group">
                    <img src={url} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          galleryUrls: prev.galleryUrls.filter((u) => u !== url),
                          imageUrl: prev.imageUrl === url ? prev.galleryUrls.find((u) => u !== url) ?? "" : prev.imageUrl,
                        }))
                      }
                      className="absolute top-1.5 right-1.5 p-1 bg-black/80 text-red-400 rounded-[2px] opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400">
              Upload optional RC copy, insurance certificate, or authorized service invoices (PDF / image).
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#121316] border border-zinc-700 hover:border-[#C6FF00] text-xs font-semibold uppercase tracking-wider text-white rounded-[2px] cursor-pointer">
              <FileText className="w-4 h-4 text-[#C6FF00]" />
              Upload Document (PDF / Image)
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadFile(f, "doc");
                }}
              />
            </label>

            {form.documents.length > 0 ? (
              <div className="space-y-2">
                {form.documents.map((doc, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-[#121316] border border-zinc-800 rounded-[2px] text-xs">
                    <span className="text-zinc-200">{doc.name}</span>
                    <button
                      type="button"
                      onClick={() => update("documents", form.documents.filter((_, idx) => idx !== i))}
                      className="text-red-400 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500">No documents attached yet.</div>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Reserve Price (INR) — 0 for No Reserve</label>
                <input type="number" min={0} step={10000} className={inputCls} value={form.reservePrice} onChange={(e) => update("reservePrice", Number(e.target.value))} />
                <span className="text-[11px] font-mono text-[#C6FF00] mt-1 block">
                  {formatInrCompact(form.reservePrice)}
                </span>
              </div>
              <div>
                <label className={labelCls}>Minimum Bid Increment (INR)</label>
                <input type="number" min={10000} step={5000} className={inputCls} value={form.minBidIncrement} onChange={(e) => update("minBidIncrement", Number(e.target.value))} />
                <span className="text-[11px] font-mono text-zinc-400 mt-1 block">
                  {formatInrCompact(form.minBidIncrement)} per step
                </span>
              </div>
            </div>

            <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C6FF00]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-white">
                    APEXBID AI Vehicle Price Estimator
                  </span>
                </div>
                <button
                  type="button"
                  onClick={runAiEstimate}
                  disabled={estimating}
                  className="px-3.5 py-1.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
                >
                  {estimating ? "Estimating..." : "Run Valuation"}
                </button>
              </div>

              {estimate && (
                <div className="space-y-3 pt-2 border-t border-zinc-800">
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-zinc-500">Min Estimate</div>
                      <div className="font-mono font-bold text-white">{formatInrCompact(estimate.estimatedMinInr)}</div>
                    </div>
                    <div>
                      <div className="text-[#C6FF00]">Fair Value</div>
                      <div className="font-mono font-bold text-[#C6FF00]">{formatInrCompact(estimate.estimatedFairValueInr)}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Max Estimate</div>
                      <div className="font-mono font-bold text-white">{formatInrCompact(estimate.estimatedMaxInr)}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {estimate.methodology} — {estimate.disclaimer}
                  </div>
                  <button
                    type="button"
                    onClick={() => update("reservePrice", estimate.estimatedFairValueInr)}
                    className="text-xs text-[#C6FF00] hover:underline"
                  >
                    Apply Fair Value ({formatInrCompact(estimate.estimatedFairValueInr)}) as Reserve
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => update("startMode", "now")}
                className={`p-3 text-left border rounded-[2px] ${
                  form.startMode === "now" ? "border-[#C6FF00] bg-[#C6FF00]/10" : "border-zinc-800"
                }`}
              >
                <div className="text-xs font-semibold text-white">Go Live Immediately</div>
                <div className="text-[11px] text-zinc-400">Bidding opens as soon as submitted.</div>
              </button>
              <button
                type="button"
                onClick={() => update("startMode", "scheduled")}
                className={`p-3 text-left border rounded-[2px] ${
                  form.startMode === "scheduled" ? "border-[#C6FF00] bg-[#C6FF00]/10" : "border-zinc-800"
                }`}
              >
                <div className="text-xs font-semibold text-white">Schedule Upcoming Lot</div>
                <div className="text-[11px] text-zinc-400">Preview in Upcoming Auctions before live start.</div>
              </button>
            </div>

            {form.startMode === "scheduled" && (
              <div>
                <label className={labelCls}>Start Date &amp; Time</label>
                <input type="datetime-local" className={inputCls} value={form.startsAt} onChange={(e) => update("startsAt", e.target.value)} />
              </div>
            )}

            <div>
              <label className={labelCls}>Auction End Date &amp; Time *</label>
              <input type="datetime-local" className={inputCls} value={form.auctionEnd} onChange={(e) => update("auctionEnd", e.target.value)} />
            </div>

            <div className="flex flex-wrap gap-2">
              {[3, 7, 10, 14].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => update("auctionEnd", defaultEndDate(d))}
                  className="px-3 py-1.5 bg-[#121316] border border-zinc-800 hover:border-[#C6FF00] text-xs text-zinc-300 rounded-[2px]"
                >
                  +{d} Days
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-5">
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt="Listing preview"
                  className="w-full sm:w-64 aspect-16/10 object-cover border border-zinc-800 rounded-[2px]"
                />
              )}
              <div className="space-y-2 text-xs">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#C6FF00]">
                  Final Consignment Preview
                </div>
                <h3 className="font-display text-2xl font-bold text-white">
                  {form.year} {form.make} {form.model} {form.variant}
                </h3>
                <div className="text-zinc-400">
                  {form.city}, {form.state} · {form.registrationNumber} · {formatKm(form.mileage)}
                </div>
                <div className="text-zinc-300">
                  {form.engineCapacity} · {form.horsepower} HP · {form.fuelType} · {form.transmission}
                </div>
                <div className="font-mono text-sm font-bold text-[#C6FF00] pt-1">
                  Reserve: {formatInrCompact(form.reservePrice)} · Min Step: {formatInrCompact(form.minBidIncrement)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {!auction && (
            <button
              type="button"
              onClick={saveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-zinc-800 bg-[#121316] text-xs text-zinc-300 hover:border-zinc-600 rounded-[2px]"
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </button>
          )}
          <button
            type="button"
            onClick={() => router.back()}
            className="px-3.5 py-2 border border-zinc-800 text-xs text-zinc-400 hover:text-white rounded-[2px]"
          >
            Cancel
          </button>
        </div>

        <div className="flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1 px-4 py-2 border border-zinc-700 bg-[#121316] text-xs font-semibold text-white rounded-[2px]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
          )}

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              className="inline-flex items-center gap-1 px-5 py-2 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
            >
              Next Step
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px] disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {isPending ? "Publishing..." : auction ? "Save Changes" : "Publish Auction Lot"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
