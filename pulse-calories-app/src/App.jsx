import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Apple,
  Settings,
  Trash2,
  Flame,
  Save,
  Search,
  Loader2,
  PackageSearch,
  CalendarDays,
  User,
  Sparkles,
  ChevronRight,
} from "lucide-react";

const STORAGE_KEY = "simple-calorie-tracker-v1";

const defaultProfile = {
  firstName: "",
  age: "",
  sex: "male",
  weightKg: "",
  heightCm: "",
  goalWeightKg: "",
};

function getEnergyPer100g(product) {
  const nutriments = product?.nutriments ?? {};
  return (
    nutriments["energy-kcal_100g"] ??
    nutriments["energy-kcal_value"] ??
    nutriments["energy-kcal"] ??
    null
  );
}

function normalizeProduct(product) {
  const kcalPer100g = getEnergyPer100g(product);
  return {
    id:
      product?.id ||
      product?.code ||
      product?.product_name ||
      Math.random().toString(36),
    name: product?.product_name || product?.generic_name || "Produit sans nom",
    brand: product?.brands || "Marque inconnue",
    image:
      product?.image_front_small_url ||
      product?.image_small_url ||
      product?.image_url ||
      "",
    kcalPer100g:
      typeof kcalPer100g === "number"
        ? kcalPer100g
        : Number(kcalPer100g) || null,
  };
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function calculateBmr(profile) {
  const weight = Number(profile.weightKg) || 0;
  const height = Number(profile.heightCm) || 0;
  const age = Number(profile.age) || 0;

  if (!weight || !height || !age) return 0;

  if (profile.sex === "female") {
    return Math.round(10 * weight + 6.25 * height - 5 * age - 161);
  }

  return Math.round(10 * weight + 6.25 * height - 5 * age + 5);
}

function calculateDailyTarget(profile) {
  const bmr = calculateBmr(profile);
  if (!bmr) return 2000;

  const currentWeight = Number(profile.weightKg) || 0;
  const goalWeight = Number(profile.goalWeightKg) || 0;

  if (goalWeight && currentWeight) {
    const diff = currentWeight - goalWeight;

    if (diff > 0) {
      const deficit = 800;
      return Math.max(800, bmr - deficit);
    }

    if (diff < 0) {
      return bmr + 300;
    }
  }

  return bmr;
}

function formatFrenchDate(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`);
  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function estimateGoalTime(profile) {
  const currentWeight = Number(profile.weightKg) || 0;
  const goalWeight = Number(profile.goalWeightKg) || 0;

  if (!currentWeight || !goalWeight) {
    return null;
  }

  const weightDiff = Math.abs(currentWeight - goalWeight);
  if (weightDiff === 0) {
    return { weeks: 0, months: 0, direction: "stable" };
  }

  const diff = currentWeight - goalWeight;
  const dailyDelta = diff > 0 ? 800 : 300;

  const totalCalories = weightDiff * 7700;
  const totalDays = Math.ceil(totalCalories / dailyDelta);

  return {
    weeks: Math.ceil(totalDays / 7),
    months: Math.ceil(totalDays / 30),
    direction: goalWeight < currentWeight ? "loss" : "gain",
  };
}

function BottomNavButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5 text-[11px] font-medium transition-all duration-300 ${
        active ? "text-white" : "text-white/70 hover:text-white"
      }`}
    >
      {active ? (
        <div className="absolute inset-0 rounded-2xl bg-white/20 shadow-[0_8px_30px_rgba(255,255,255,0.15)] backdrop-blur-xl" />
      ) : null}
      <div className="relative z-10 flex flex-col items-center gap-1">
        <Icon
          className={`h-5 w-5 transition-transform duration-300 ${
            active ? "scale-110" : "scale-100"
          }`}
        />
        <span>{label}</span>
      </div>
    </button>
  );
}

function GlassCard({ className = "", children }) {
  return (
    <Card
      className={`overflow-hidden rounded-[28px] border border-white/20 bg-white/10 shadow-[0_20px_80px_rgba(15,23,42,0.25)] backdrop-blur-2xl ${className}`}
    >
      {children}
    </Card>
  );
}

function AnimatedTab({ children, tabKey }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={tabKey}
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.98 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-4"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  const [profile, setProfile] = useState(defaultProfile);
  const [entriesByDate, setEntriesByDate] = useState({});
  const [selectedDate, setSelectedDate] = useState(getTodayKey());
  const [foodSearch, setFoodSearch] = useState("");
  const [foodQuantity, setFoodQuantity] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeTab, setActiveTab] = useState("nutrition");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setProfile(parsed.profile ?? defaultProfile);
        setEntriesByDate(parsed.entriesByDate ?? {});
        setSelectedDate(parsed.selectedDate ?? getTodayKey());
      }
    } catch (error) {
      console.error("Impossible de charger les données locales", error);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile, entriesByDate, selectedDate }),
    );
  }, [profile, entriesByDate, selectedDate, loaded]);

  const dailyTarget = useMemo(() => calculateDailyTarget(profile), [profile]);
  const todayEntries = entriesByDate[selectedDate] ?? [];

  const consumedCalories = useMemo(
    () => todayEntries.reduce((sum, entry) => sum + (Number(entry.calories) || 0), 0),
    [todayEntries],
  );

  const remainingCalories = dailyTarget - consumedCalories;
  const progressValue = dailyTarget > 0
    ? Math.min(100, Math.round((consumedCalories / dailyTarget) * 100))
    : 0;

  const savedDays = useMemo(
    () => Object.keys(entriesByDate).sort((a, b) => b.localeCompare(a)),
    [entriesByDate],
  );

  const maxHistoryCalories = useMemo(() => {
    const totals = savedDays.map((day) =>
      (entriesByDate[day] ?? []).reduce((sum, entry) => sum + (Number(entry.calories) || 0), 0),
    );
    return Math.max(dailyTarget, ...totals, 1);
  }, [savedDays, entriesByDate, dailyTarget]);

  const goalTimeEstimate = useMemo(() => estimateGoalTime(profile), [profile]);

  const handleProfileChange = (field, value) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const searchFood = async () => {
    const trimmed = foodSearch.trim();

    if (!trimmed) {
      setSearchError("Tape un aliment ou un produit.");
      setSearchResults([]);
      setSelectedProduct(null);
      return;
    }

    setSearchLoading(true);
    setSearchError("");

    try {
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(trimmed)}&search_simple=1&action=process&json=1&page_size=8`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Erreur réseau");
      }

      const data = await response.json();
      const mapped = (data?.products ?? [])
        .map(normalizeProduct)
        .filter((item) => item.name && item.kcalPer100g !== null);

      setSearchResults(mapped);
      setSelectedProduct(mapped[0] ?? null);

      if (mapped.length === 0) {
        setSearchError("Aucun produit exploitable trouvé.");
      }
    } catch (error) {
      console.error(error);
      setSearchError("Impossible de récupérer les produits en ligne pour le moment.");
      setSearchResults([]);
      setSelectedProduct(null);
    } finally {
      setSearchLoading(false);
    }
  };

  const addEntry = () => {
    const quantity = Number(foodQuantity);

    if (!selectedProduct || !quantity || quantity <= 0) return;

    const calories = Math.round((quantity / 100) * selectedProduct.kcalPer100g);

    const newEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: selectedProduct.name,
      quantity,
      calories,
    };

    setEntriesByDate((prev) => ({
      ...prev,
      [selectedDate]: [...(prev[selectedDate] ?? []), newEntry],
    }));

    setFoodSearch("");
    setFoodQuantity("");
    setSearchResults([]);
    setSelectedProduct(null);
    setSearchError("");
  };

  const removeEntry = (entryId) => {
    setEntriesByDate((prev) => {
      const updatedEntries = (prev[selectedDate] ?? []).filter((entry) => entry.id !== entryId);
      return {
        ...prev,
        [selectedDate]: updatedEntries,
      };
    });
  };

  const resetAllData = () => {
    setProfile(defaultProfile);
    setEntriesByDate({});
    setSelectedDate(getTodayKey());
    setFoodSearch("");
    setFoodQuantity("");
    setSearchResults([]);
    setSelectedProduct(null);
    setSearchError("");
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="min-h-screen overflow-hidden bg-[#070b1a] text-white">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 30, -20, 0], y: [0, -20, 20, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-16 top-8 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -30, 10, 0], y: [0, 25, -10, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-[-60px] top-32 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, 10, -25, 0], y: [0, -15, 18, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-10 left-1/3 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.06),transparent_35%),linear-gradient(180deg,#0b1022_0%,#0a0f1f_45%,#050816_100%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-md flex-col">
        <div className="flex-1 px-4 pb-28 pt-5">
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-4 rounded-[32px] border border-white/15 bg-white/10 p-5 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-gradient-to-br from-orange-400 via-pink-500 to-fuchsia-600 p-3 shadow-[0_10px_30px_rgba(236,72,153,0.35)]">
                  <Flame className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Pulse Calories</h1>
                  <p className="text-sm text-white/70">Salut {profile.firstName || "toi"}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-right">
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/50">Aujourd'hui</div>
                <div className="text-sm font-semibold text-white/90">{formatFrenchDate(selectedDate)}</div>
              </div>
            </div>
          </motion.div>

          {activeTab === "nutrition" ? (
            <AnimatedTab tabKey="nutrition">
              <GlassCard>
                <CardContent className="p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="mb-1 flex items-center gap-2 text-sm text-cyan-200/90">
                        <Sparkles className="h-4 w-4" />
                        Objectif quotidien
                      </div>
                      <div className="text-4xl font-black tracking-tight">{remainingCalories}</div>
                      <div className="text-sm text-white/70">kcal restantes</div>
                    </div>
                    <div className="rounded-3xl bg-white/10 px-4 py-3 text-right">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-white/45">Cible</div>
                      <div className="text-xl font-bold">{dailyTarget} kcal</div>
                    </div>
                  </div>

                  <div className="mb-3 grid grid-cols-2 gap-3">
                    <div className="rounded-3xl border border-white/10 bg-black/10 p-4">
                      <div className="text-xs text-white/50">Consommées</div>
                      <div className="mt-1 text-2xl font-bold text-white">{consumedCalories}</div>
                    </div>
                    <div className="rounded-3xl border border-white/10 bg-black/10 p-4">
                      <div className="text-xs text-white/50">Progression</div>
                      <div className="mt-1 text-2xl font-bold text-white">{progressValue}%</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm text-white/65">
                      <span>Avancement</span>
                      <span>{consumedCalories} / {dailyTarget}</span>
                    </div>
                    <div className="rounded-full bg-white/10 p-1">
                      <Progress value={progressValue} className="h-3 bg-transparent" />
                    </div>
                  </div>
                </CardContent>
              </GlassCard>

              <GlassCard>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-lg text-white">
                    <Apple className="h-5 w-5 text-pink-300" />
                    Nutrition
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-5 pt-0">
                  <div className="space-y-2">
                    <Label className="text-white/80">Date</Label>
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Recherche produit</Label>
                    <div className="flex gap-2">
                      <Input
                        value={foodSearch}
                        onChange={(e) => setFoodSearch(e.target.value)}
                        placeholder="Ex : skyr vanille, coca cola, cordon bleu"
                        className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") searchFood();
                        }}
                      />
                      <Button
                        type="button"
                        onClick={searchFood}
                        className="rounded-2xl bg-white text-slate-900 hover:bg-white/90"
                      >
                        {searchLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  {searchError ? (
                    <div className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">
                      {searchError}
                    </div>
                  ) : null}

                  {searchResults.length > 0 ? (
                    <div className="max-h-72 space-y-2 overflow-auto pr-1">
                      {searchResults.map((item, index) => {
                        const active = selectedProduct?.id === item.id;
                        return (
                          <motion.button
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: index * 0.03 }}
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedProduct(item)}
                            className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-300 ${
                              active
                                ? "border-white/30 bg-white/20 shadow-[0_10px_30px_rgba(255,255,255,0.08)]"
                                : "border-white/10 bg-white/10 hover:bg-white/15"
                            }`}
                          >
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-white/10">
                              {item.image ? (
                                <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-white/40">
                                  <PackageSearch className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-white">{item.name}</div>
                              <div className="truncate text-sm text-white/55">{item.brand}</div>
                              <div className="text-sm text-cyan-200/90">{item.kcalPer100g} kcal / 100 g</div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-white/35" />
                          </motion.button>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="rounded-[24px] border border-white/10 bg-black/10 p-4">
                    {selectedProduct ? (
                      <>
                        <div className="text-sm text-white/50">Produit sélectionné</div>
                        <div className="mt-1 font-semibold text-white">{selectedProduct.name}</div>
                        <div className="text-sm text-white/55">{selectedProduct.brand}</div>
                        <div className="mt-1 text-sm text-cyan-200/90">{selectedProduct.kcalPer100g} kcal / 100 g</div>
                      </>
                    ) : (
                      <div className="text-sm text-white/45">Choisis un produit trouvé en ligne.</div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Quantité mangée (g)</Label>
                    <Input
                      type="number"
                      value={foodQuantity}
                      onChange={(e) => setFoodQuantity(e.target.value)}
                      placeholder="Ex : 120"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") addEntry();
                      }}
                    />
                  </div>

                  <Button
                    onClick={addEntry}
                    className="h-12 w-full rounded-2xl bg-gradient-to-r from-fuchsia-500 via-pink-500 to-orange-400 text-white shadow-[0_12px_35px_rgba(236,72,153,0.4)] transition-transform duration-300 hover:scale-[1.01] hover:from-fuchsia-400 hover:to-orange-300"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    Ajouter au journal
                  </Button>
                </CardContent>
              </GlassCard>
            </AnimatedTab>
          ) : null}

          {activeTab === "history" ? (
            <AnimatedTab tabKey="history">
              <GlassCard>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg text-white">
                    <CalendarDays className="h-5 w-5 text-cyan-300" />
                    Historique
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-5 pt-0">
                  <div className="rounded-[28px] border border-white/10 bg-black/10 p-3">
                    <svg viewBox="0 0 320 240" className="h-auto w-full">
                      <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22d3ee" />
                          <stop offset="100%" stopColor="#a855f7" />
                        </linearGradient>
                        <linearGradient id="activeBarGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#fb7185" />
                          <stop offset="100%" stopColor="#f59e0b" />
                        </linearGradient>
                      </defs>
                      <rect x="0" y="0" width="320" height="240" rx="24" fill="rgba(255,255,255,0.04)" />
                      <text x="20" y="30" fontSize="16" fontWeight="700" fill="#ffffff">Calories par jour</text>
                      <line x1="40" y1="190" x2="300" y2="190" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
                      <line x1="40" y1="50" x2="40" y2="190" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
                      {savedDays.slice(0, 7).reverse().map((day, index) => {
                        const total = (entriesByDate[day] ?? []).reduce(
                          (sum, entry) => sum + (Number(entry.calories) || 0),
                          0,
                        );
                        const barHeight = Math.max(6, (total / maxHistoryCalories) * 120);
                        const x = 55 + index * 34;
                        const y = 190 - barHeight;
                        const isActive = day === selectedDate;

                        return (
                          <g key={day}>
                            <rect x={x} y={y} width="20" height={barHeight} rx="7" fill={isActive ? "url(#activeBarGradient)" : "url(#barGradient)"} />
                            <text x={x + 10} y="206" textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.55)">{day.slice(8, 10)}</text>
                            <text x={x + 10} y={y - 6} textAnchor="middle" fontSize="9" fill="#ffffff">{total}</text>
                          </g>
                        );
                      })}
                      <line x1="40" y1={190 - (dailyTarget / maxHistoryCalories) * 120} x2="300" y2={190 - (dailyTarget / maxHistoryCalories) * 120} stroke="#fb7185" strokeDasharray="4 4" />
                      <text x="298" y={186 - (dailyTarget / maxHistoryCalories) * 120} textAnchor="end" fontSize="9" fill="#fecdd3">objectif {dailyTarget}</text>
                    </svg>
                  </div>

                  <div className="space-y-3">
                    {savedDays.length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-white/45">
                        Aucune journée sauvegardée pour le moment.
                      </div>
                    ) : (
                      savedDays.map((day) => {
                        const total = (entriesByDate[day] ?? []).reduce(
                          (sum, entry) => sum + (Number(entry.calories) || 0),
                          0,
                        );
                        const active = day === selectedDate;

                        return (
                          <button
                            key={day}
                            onClick={() => setSelectedDate(day)}
                            className={`w-full rounded-2xl border p-4 text-left transition-all duration-300 ${
                              active
                                ? "border-white/25 bg-white/15 text-white shadow-[0_10px_30px_rgba(255,255,255,0.07)]"
                                : "border-white/10 bg-white/10 text-white hover:bg-white/15"
                            }`}
                          >
                            <div className="font-semibold">{formatFrenchDate(day)}</div>
                            <div className="text-sm text-white/55">{(entriesByDate[day] ?? []).length} aliment(s) • {total} kcal</div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-semibold text-white/75">Repas du {formatFrenchDate(selectedDate)}</div>
                    {todayEntries.length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-white/45">
                        Aucun aliment enregistré pour cette journée.
                      </div>
                    ) : (
                      todayEntries.map((entry) => (
                        <motion.div layout key={entry.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 p-4">
                          <div>
                            <div className="font-medium text-white">{entry.name}</div>
                            <div className="text-sm text-white/55">{entry.quantity ? `${entry.quantity} g • ` : ""}{entry.calories} kcal</div>
                          </div>
                          <Button
                            variant="outline"
                            size="icon"
                            className="rounded-xl border-white/10 bg-transparent text-white hover:bg-white/10"
                            onClick={() => removeEntry(entry.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </motion.div>
                      ))
                    )}
                  </div>
                </CardContent>
              </GlassCard>
            </AnimatedTab>
          ) : null}

          {activeTab === "settings" ? (
            <AnimatedTab tabKey="settings">
              <GlassCard>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg text-white">
                    <User className="h-5 w-5 text-violet-300" />
                    Données perso
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 p-5 pt-0 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label className="text-white/80">Prénom</Label>
                    <Input
                      value={profile.firstName}
                      onChange={(e) => handleProfileChange("firstName", e.target.value)}
                      placeholder="Ton prénom"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Âge</Label>
                    <Input
                      type="number"
                      value={profile.age}
                      onChange={(e) => handleProfileChange("age", e.target.value)}
                      placeholder="25"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Sexe</Label>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className={`rounded-2xl border-white/10 ${profile.sex === "male" ? "bg-white text-slate-900" : "bg-white/10 text-white hover:bg-white/15"}`}
                        onClick={() => handleProfileChange("sex", "male")}
                      >
                        Homme
                      </Button>
                      <Button
                        variant="outline"
                        className={`rounded-2xl border-white/10 ${profile.sex === "female" ? "bg-white text-slate-900" : "bg-white/10 text-white hover:bg-white/15"}`}
                        onClick={() => handleProfileChange("sex", "female")}
                      >
                        Femme
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Poids actuel (kg)</Label>
                    <Input
                      type="number"
                      value={profile.weightKg}
                      onChange={(e) => handleProfileChange("weightKg", e.target.value)}
                      placeholder="70"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-white/80">Taille (cm)</Label>
                    <Input
                      type="number"
                      value={profile.heightCm}
                      onChange={(e) => handleProfileChange("heightCm", e.target.value)}
                      placeholder="170"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>

                  <div className="space-y-2 sm:col-span-2">
                    <Label className="text-white/80">Objectif de poids (kg)</Label>
                    <Input
                      type="number"
                      value={profile.goalWeightKg}
                      onChange={(e) => handleProfileChange("goalWeightKg", e.target.value)}
                      placeholder="65"
                      className="rounded-2xl border-white/10 bg-white/10 text-white placeholder:text-white/35"
                    />
                  </div>
                </CardContent>
              </GlassCard>

              <GlassCard>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg text-white">
                    <Settings className="h-5 w-5 text-cyan-300" />
                    Réglages
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-5 pt-0 text-sm text-white/70">
                  <div className="rounded-[24px] border border-white/10 bg-black/10 p-4">
                    <div className="text-sm text-white/50">Objectif journalier estimé</div>
                    <div className="mt-1 text-4xl font-black text-white">{dailyTarget}</div>
                    <div className="text-sm text-white/55">kcal par jour</div>
                  </div>

                  <div className="rounded-[24px] border border-white/10 bg-black/10 p-4">
                    <div className="text-sm text-white/50">Temps estimé pour atteindre l'objectif</div>
                    {goalTimeEstimate ? (
                      goalTimeEstimate.direction === "stable" ? (
                        <>
                          <div className="mt-1 text-2xl font-bold text-white">Objectif atteint</div>
                          <div className="text-sm text-white/55">Ton poids actuel correspond déjà à ton objectif.</div>
                        </>
                      ) : (
                        <>
                          <div className="mt-1 text-2xl font-bold text-white">~ {goalTimeEstimate.weeks} semaine(s)</div>
                          <div className="text-sm text-white/55">Soit environ {goalTimeEstimate.months} mois si tu gardes ce rythme.</div>
                        </>
                      )
                    ) : (
                      <div className="mt-1 text-sm text-white/55">Renseigne ton poids actuel, ton objectif, ton âge et ta taille pour voir une estimation.</div>
                    )}
                  </div>

                  <p>Les données sont enregistrées automatiquement dans le navigateur.</p>
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteModal(true)}
                    className="h-12 w-full rounded-2xl bg-rose-500 text-white hover:bg-rose-400"
                  >
                    Supprimer toutes les données
                  </Button>
                </CardContent>
              </GlassCard>
            </AnimatedTab>
          ) : null}
        </div>

        <div className="fixed bottom-0 left-0 right-0 z-20">
          <div className="mx-auto max-w-md p-4 pt-2">
            <div className="rounded-[30px] border border-white/15 bg-white/10 p-2 shadow-[0_20px_80px_rgba(0,0,0,0.4)] backdrop-blur-2xl">
              <div className="flex gap-2">
                <BottomNavButton active={activeTab === "nutrition"} onClick={() => setActiveTab("nutrition")} icon={Apple} label="Nutrition" />
                <BottomNavButton active={activeTab === "history"} onClick={() => setActiveTab("history")} icon={CalendarDays} label="Suivi" />
                <BottomNavButton active={activeTab === "settings"} onClick={() => setActiveTab("settings")} icon={Settings} label="Profil" />
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {showDeleteModal ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.22 }}
                className="w-full max-w-sm rounded-[28px] border border-white/15 bg-[#11182b]/95 p-5 text-white shadow-[0_20px_80px_rgba(0,0,0,0.45)]"
              >
                <div className="mb-3 flex items-center gap-3">
                  <div className="rounded-2xl bg-rose-500/20 p-3 text-rose-300">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-lg font-bold">Supprimer les données</div>
                    <div className="text-sm text-white/55">Confirmation requise</div>
                  </div>
                </div>

                <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm leading-6 text-white/80">
                  <div className="font-semibold text-rose-200">Warning</div>
                  <div className="mt-1">
                    Tu es sur le point de supprimer <span className="font-semibold text-white">toutes</span> tes données locales : ton profil, ton historique et tes repas enregistrés.
                  </div>
                  <div className="mt-2 text-rose-200">Cette action est irréversible.</div>
                </div>

                <div className="mt-5 flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setShowDeleteModal(false)}
                    className="flex-1 rounded-2xl border-white/10 bg-white/10 text-white hover:bg-white/15"
                  >
                    Annuler
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      resetAllData();
                      setShowDeleteModal(false);
                    }}
                    className="flex-1 rounded-2xl bg-rose-500 text-white hover:bg-rose-400"
                  >
                    Supprimer
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
