import en from "./locales/en.json";
import hi from "./locales/hi.json";
import mr from "./locales/mr.json";
import ta from "./locales/ta.json";
import te from "./locales/te.json";
import bn from "./locales/bn.json";
import gu from "./locales/gu.json";
import kn from "./locales/kn.json";
import ml from "./locales/ml.json";
import pa from "./locales/pa.json";
import ur from "./locales/ur.json";
import as_ from "./locales/as.json";
import or_ from "./locales/or.json";
import ne from "./locales/ne.json";
import kok from "./locales/kok.json";
import mai from "./locales/mai.json";
import doi from "./locales/doi.json";
import brx from "./locales/brx.json";
import sa from "./locales/sa.json";
import mni from "./locales/mni.json";
import sat from "./locales/sat.json";
import ks from "./locales/ks.json";
import sd from "./locales/sd.json";
import { LanguageCode } from "./languages";

export type TranslationDict = typeof en;

export const LOCALE_BUNDLES: Record<LanguageCode, TranslationDict> = {
  en,
  hi,
  mr,
  ta,
  te,
  bn,
  gu,
  kn,
  ml,
  pa,
  ur,
  as: as_,
  or: or_,
  ne,
  kok,
  mai,
  doi,
  brx,
  sa,
  mni,
  sat,
  ks,
  sd,
};

function getByPath(obj: unknown, path: string): string | undefined {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === "string" ? current : undefined;
}

export function translate(
  lang: LanguageCode,
  key: string,
  params?: Record<string, string | number>
): string {
  const bundle = LOCALE_BUNDLES[lang] ?? en;
  let template = getByPath(bundle, key) ?? getByPath(en, key) ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

export * from "./languages";
