"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, RotateCcw } from "lucide-react";

const BRANDS = [
  "Porsche",
  "BMW",
  "Audi",
  "Mercedes-AMG",
  "Ferrari",
  "Lamborghini",
  "Land Rover",
  "Range Rover",
  "Nissan",
  "Toyota",
  "Ford",
  "Skoda",
  "Volkswagen",
  "Mahindra",
  "Tata",
  "BYD",
  "Hyundai",
  "Kia",
  "Aston Martin",
  "Jaguar",
  "Maserati",
];

const CITIES = [
  "Mumbai",
  "New Delhi",
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Gurugram",
  "Ahmedabad",
  "Chandigarh",
  "Kolkata",
];

const FUELS = ["Petrol", "Diesel", "Hybrid", "Electric"];
const TRANSMISSIONS = ["Automatic", "DCT", "PDK", "Manual"];

type Props = {
  targetPath?: string;
  initialValues?: Record<string, string | undefined>;
};

export default function AdvancedSearchBar({ targetPath = "/explore", initialValues = {} }: Props) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState(initialValues.searchTerm ?? "");
  const [make, setMake] = useState(initialValues.make ?? "");
  const [model, setModel] = useState(initialValues.model ?? "");
  const [minPrice, setMinPrice] = useState(initialValues.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(initialValues.maxPrice ?? "");
  const [minYear, setMinYear] = useState(initialValues.minYear ?? "");
  const [fuelType, setFuelType] = useState(initialValues.fuelType ?? "");
  const [transmission, setTransmission] = useState(initialValues.transmission ?? "");
  const [city, setCity] = useState(initialValues.city ?? "");
  const [maxMileage, setMaxMileage] = useState(initialValues.maxMileage ?? "");

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set("searchTerm", searchTerm.trim());
    if (make) params.set("make", make);
    if (model.trim()) params.set("model", model.trim());
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minYear) params.set("minYear", minYear);
    if (fuelType) params.set("fuelType", fuelType);
    if (transmission) params.set("transmission", transmission);
    if (city) params.set("city", city);
    if (maxMileage) params.set("maxMileage", maxMileage);
    params.set("filterBy", initialValues.filterBy || "live");
    params.set("pageNumber", "1");

    router.push(`${targetPath}?${params.toString()}`);
  };

  const resetAll = () => {
    setSearchTerm("");
    setMake("");
    setModel("");
    setMinPrice("");
    setMaxPrice("");
    setMinYear("");
    setFuelType("");
    setTransmission("");
    setCity("");
    setMaxMileage("");
    router.push(targetPath);
  };

  const inputCls =
    "w-full bg-[#09090B] border border-zinc-800 focus:border-[#C6FF00] outline-none px-3 py-2.5 text-xs text-white rounded-[2px]";

  return (
    <form
      onSubmit={submitSearch}
      className="bg-[#121316] border border-zinc-800 p-5 sm:p-6 rounded-[2px] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#C6FF00]" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white">
            Precision Vehicle Search
          </h2>
        </div>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-zinc-400 hover:text-white"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Filters
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Keyword (e.g. GT3, V10, Competition, Mumbai)..."
            className={`${inputCls} pl-9`}
          />
        </div>

        <select value={make} onChange={(e) => setMake(e.target.value)} className={inputCls}>
          <option value="">All Brands</option>
          {BRANDS.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>

        <input
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="Model (e.g. M4, R8, Thar)"
          className={inputCls}
        />

        <select value={city} onChange={(e) => setCity(e.target.value)} className={inputCls}>
          <option value="">All Indian Cities</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <select value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className={inputCls}>
          <option value="">Min Price (INR)</option>
          <option value="1000000">₹10 Lakh</option>
          <option value="2500000">₹25 Lakh</option>
          <option value="5000000">₹50 Lakh</option>
          <option value="10000000">₹1 Crore</option>
          <option value="20000000">₹2 Crore</option>
        </select>

        <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={inputCls}>
          <option value="">Max Price (INR)</option>
          <option value="3000000">₹30 Lakh</option>
          <option value="7500000">₹75 Lakh</option>
          <option value="15000000">₹1.5 Crore</option>
          <option value="25000000">₹2.5 Crore</option>
          <option value="45000000">₹4.5 Crore</option>
        </select>

        <select value={minYear} onChange={(e) => setMinYear(e.target.value)} className={inputCls}>
          <option value="">Min Mfg Year</option>
          {[2024, 2023, 2022, 2021, 2020, 2018].map((y) => (
            <option key={y} value={String(y)}>{y}+</option>
          ))}
        </select>

        <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className={inputCls}>
          <option value="">Fuel Type</option>
          {FUELS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>

        <select value={transmission} onChange={(e) => setTransmission(e.target.value)} className={inputCls}>
          <option value="">Transmission</option>
          {TRANSMISSIONS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>

        <select value={maxMileage} onChange={(e) => setMaxMileage(e.target.value)} className={inputCls}>
          <option value="">Max Mileage (km)</option>
          <option value="5000">Under 5,000 km</option>
          <option value="10000">Under 10,000 km</option>
          <option value="20000">Under 20,000 km</option>
          <option value="30000">Under 30,000 km</option>
        </select>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="px-6 py-2.5 bg-[#C6FF00] text-[#09090B] font-display font-bold text-xs uppercase tracking-[0.14em] rounded-[2px] hover:bg-[#d8ff4d] transition-colors"
        >
          Search Vehicles
        </button>
      </div>
    </form>
  );
}
