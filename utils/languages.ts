/** Turkish names of the languages YouTube captions are most often in. */
const LANGUAGES: Record<string, string> = {
  tr: "Türkçe", en: "İngilizce", de: "Almanca", fr: "Fransızca", es: "İspanyolca", it: "İtalyanca",
  pt: "Portekizce", ru: "Rusça", ar: "Arapça", fa: "Farsça", ku: "Kürtçe", az: "Azerbaycan Türkçesi",
  nl: "Felemenkçe", pl: "Lehçe", uk: "Ukraynaca", el: "Yunanca", bg: "Bulgarca", ro: "Rumence",
  sv: "İsveççe", no: "Norveççe", nb: "Norveççe", da: "Danca", fi: "Fince", cs: "Çekçe", hu: "Macarca",
  ja: "Japonca", ko: "Korece", zh: "Çince", hi: "Hintçe", bn: "Bengalce", ur: "Urduca", id: "Endonezce",
  ms: "Malayca", th: "Tayca", vi: "Vietnamca", he: "İbranice", iw: "İbranice", kk: "Kazakça",
  uz: "Özbekçe", ky: "Kırgızca", tk: "Türkmence", sq: "Arnavutça", sr: "Sırpça", hr: "Hırvatça",
  bs: "Boşnakça", ka: "Gürcüce", hy: "Ermenice", ta: "Tamilce", fil: "Filipince",
};
const REGIONS: Record<string, string> = {
  BR: "Brezilya", PT: "Portekiz", US: "ABD", GB: "Birleşik Krallık", "419": "Latin Amerika", ES: "İspanya",
  MX: "Meksika", DE: "Almanya", AT: "Avusturya", CH: "İsviçre", FR: "Fransa", CA: "Kanada", BE: "Belçika",
  CN: "Çin", TW: "Tayvan", HK: "Hong Kong", Hans: "Basitleştirilmiş", Hant: "Geleneksel",
};

export const baseLanguage = (code: string) => code.toLowerCase().split(/[-_]/)[0] ?? code;

/**
 * "Türkçe", "Portekizce (Brezilya)", "İngilizce (otomatik)", "İngilizce (yapay zekâ)".
 * Unknown languages use YouTube's own name.
 */
export function trackLabel(track: { languageCode: string; name: string; automatic: boolean; source?: "ai" }): string {
  const [, region] = track.languageCode.split(/[-_]/);
  const known = LANGUAGES[baseLanguage(track.languageCode)];
  const regionName = region ? REGIONS[region] ?? REGIONS[region.toUpperCase()] : undefined;
  const name = known ? (regionName ? `${known} (${regionName})` : known) : track.name.replace(/\s*\(auto-generated\)\s*/i, "") || track.languageCode;
  if (track.source === "ai") return `${name} (yapay zekâ)`;
  return track.automatic ? `${name} (otomatik)` : name;
}
