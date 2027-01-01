import { PageOnly, Pane } from "../components/Pane";
import { Landing } from "../components/Landing";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { PageName } from "../components/PageName";

/** The policy calculator: a part of a government's spending moved from one area to another. Loaded after the page. */
const PolicyCalculator = React.lazy(() => import("../components/PolicyCalculator"));
import { createPortal } from "react-dom";
import { Buildings, Globe, CaretDown, CaretRight, ArrowSquareOut, Coins, X } from "@phosphor-icons/react";
import { usStatesData } from "../data/statesData";
import { SUBNATION_FLAG_COLOR } from "../data/subnationFlagColors";
import { flagColor, seen } from "../lib/flagColor";
import { countryMilitaryUsd, countryPolicyFigures, countrySpendingUsd, policyCountry, statePolicyFigures, stateTaxes, type PolicyFigures } from "../data/policyFigures";
import { usdFromBillions } from "../lib/money";
import type { DataSource } from "../data/countriesData";
import { has } from "../lib/na";
import { SourceLink } from "../components/SourceLink";
import { FilterBar } from "../components/FilterBar";
import { HeadlinesBanner } from "../components/HeadlinesBanner";
import { inGroups, namesPolicy, policyCount, policyKey, policyLine, useAgenda, usePolicies, usePolicyNames, type Pending, type PlacePolicies, type Policy } from "../lib/policies";
import { AREA_TITLE, CATEGORIES, CATEGORY_CONFIG, areaShort, type PolicyCategory } from "../components/policyAreas";
import { PendingEntry, PolicyAgenda } from "../components/PolicyAgenda";
import { ChipLine } from "../components/ChipLine";
import { POLICIES_RETRIEVED, POLICY_COUNTS, POLICY_SOURCES } from "../data/policyList";

// ── Types ───────────────────────────────────────────────────────────────────

/**
 * A card: a place and a policy area. Neither its figures nor its policies are
 * held here: the card reads them when it is drawn, from data/policyFigures
 * and from the place's file of policies (lib/policies).
 */
interface PolicyCard {
  id: string;
  entityId: string;
  /** The key the figures are held under: a country's ISO code, a state's postal code. */
  code: string;
  entityName: string;
  entityType: "state" | "country";
  category: PolicyCategory;
}

// ── Inline mini country dataset (avoids bundler parsing countriesData.ts) ──

interface MiniCountry {
  id: string;
  name: string;
  code: string;
  continent: string;
  population: number;
  gdp: number;
}

const MINI_COUNTRIES: MiniCountry[] = [
  // ── G20 + Major Economies ─────────────────────────────────────────────────
  {
    id: "us",
    name: "United States",
    code: "us",
    continent: "North America",
    population: 340110988,
    gdp: 30340,
  },
  {
    id: "cn",
    name: "China",
    code: "cn",
    continent: "Asia",
    population: 1419000000,
    gdp: 20410,
  },
  {
    id: "de",
    name: "Germany",
    code: "de",
    continent: "Europe",
    population: 84500000,
    gdp: 4650,
  },
  {
    id: "jp",
    name: "Japan",
    code: "jp",
    continent: "Asia",
    population: 123900000,
    gdp: 4500,
  },
  {
    id: "in",
    name: "India",
    code: "in",
    continent: "Asia",
    population: 1463000000,
    gdp: 4560,
  },
  {
    id: "gb",
    name: "United Kingdom",
    code: "gb",
    continent: "Europe",
    population: 68000000,
    gdp: 3350,
  },
  {
    id: "fr",
    name: "France",
    code: "fr",
    continent: "Europe",
    population: 68400000,
    gdp: 3180,
  },
  {
    id: "br",
    name: "Brazil",
    code: "br",
    continent: "South America",
    population: 218000000,
    gdp: 2450,
  },
  {
    id: "it",
    name: "Italy",
    code: "it",
    continent: "Europe",
    population: 59400000,
    gdp: 2280,
  },
  {
    id: "ca_c",
    name: "Canada",
    code: "ca",
    continent: "North America",
    population: 39500000,
    gdp: 2320,
  },
  {
    id: "kr",
    name: "South Korea",
    code: "kr",
    continent: "Asia",
    population: 51800000,
    gdp: 1860,
  },
  {
    id: "au",
    name: "Australia",
    code: "au",
    continent: "Oceania",
    population: 26600000,
    gdp: 1830,
  },
  {
    id: "es",
    name: "Spain",
    code: "es",
    continent: "Europe",
    population: 48000000,
    gdp: 1790,
  },
  {
    id: "mx_c",
    name: "Mexico",
    code: "mx",
    continent: "North America",
    population: 129000000,
    gdp: 1440,
  },
  {
    id: "id_c",
    name: "Indonesia",
    code: "id",
    continent: "Asia",
    population: 277534122,
    gdp: 1540,
  },
  {
    id: "sa",
    name: "Saudi Arabia",
    code: "sa",
    continent: "Asia",
    population: 36500000,
    gdp: 1170,
  },
  {
    id: "nl",
    name: "Netherlands",
    code: "nl",
    continent: "Europe",
    population: 17900000,
    gdp: 1170,
  },
  {
    id: "tr",
    name: "Turkey",
    code: "tr",
    continent: "Europe",
    population: 85000000,
    gdp: 1180,
  },
  {
    id: "ch",
    name: "Switzerland",
    code: "ch",
    continent: "Europe",
    population: 8800000,
    gdp: 870,
  },
  {
    id: "pl",
    name: "Poland",
    code: "pl",
    continent: "Europe",
    population: 38100000,
    gdp: 810,
  },
  {
    id: "se",
    name: "Sweden",
    code: "se",
    continent: "Europe",
    population: 10600000,
    gdp: 600,
  },
  {
    id: "no",
    name: "Norway",
    code: "no",
    continent: "Europe",
    population: 5500000,
    gdp: 550,
  },
  {
    id: "th",
    name: "Thailand",
    code: "th",
    continent: "Asia",
    population: 71800000,
    gdp: 540,
  },
  {
    id: "be",
    name: "Belgium",
    code: "be",
    continent: "Europe",
    population: 11700000,
    gdp: 630,
  },
  {
    id: "ar_c",
    name: "Argentina",
    code: "ar",
    continent: "South America",
    population: 46100000,
    gdp: 640,
  },
  {
    id: "sg",
    name: "Singapore",
    code: "sg",
    continent: "Asia",
    population: 6030000,
    gdp: 500,
  },
  {
    id: "za",
    name: "South Africa",
    code: "za",
    continent: "Africa",
    population: 61500000,
    gdp: 380,
  },
  {
    id: "ng",
    name: "Nigeria",
    code: "ng",
    continent: "Africa",
    population: 226000000,
    gdp: 370,
  },
  {
    id: "eg",
    name: "Egypt",
    code: "eg",
    continent: "Africa",
    population: 108000000,
    gdp: 390,
  },
  {
    id: "nz",
    name: "New Zealand",
    code: "nz",
    continent: "Oceania",
    population: 5200000,
    gdp: 250,
  },
  {
    id: "ru",
    name: "Russia",
    code: "ru",
    continent: "Europe",
    population: 144000000,
    gdp: 2070,
  },
  {
    id: "ae",
    name: "United Arab Emirates",
    code: "ae",
    continent: "Asia",
    population: 9900000,
    gdp: 520,
  },
  {
    id: "il",
    name: "Israel",
    code: "il",
    continent: "Asia",
    population: 9800000,
    gdp: 520,
  },
  {
    id: "at",
    name: "Austria",
    code: "at",
    continent: "Europe",
    population: 9200000,
    gdp: 480,
  },
  {
    id: "dk",
    name: "Denmark",
    code: "dk",
    continent: "Europe",
    population: 6000000,
    gdp: 420,
  },
  {
    id: "fi_c",
    name: "Finland",
    code: "fi",
    continent: "Europe",
    population: 5600000,
    gdp: 300,
  },
  {
    id: "gr",
    name: "Greece",
    code: "gr",
    continent: "Europe",
    population: 10700000,
    gdp: 240,
  },
  {
    id: "pt",
    name: "Portugal",
    code: "pt",
    continent: "Europe",
    population: 10400000,
    gdp: 310,
  },
  {
    id: "cz",
    name: "Czechia",
    code: "cz",
    continent: "Europe",
    population: 10900000,
    gdp: 330,
  },
  {
    id: "ro",
    name: "Romania",
    code: "ro",
    continent: "Europe",
    population: 19100000,
    gdp: 350,
  },
  {
    id: "hu",
    name: "Hungary",
    code: "hu",
    continent: "Europe",
    population: 9700000,
    gdp: 220,
  },
  {
    id: "ua",
    name: "Ukraine",
    code: "ua",
    continent: "Europe",
    population: 43500000,
    gdp: 180,
  },
  {
    id: "sk",
    name: "Slovakia",
    code: "sk",
    continent: "Europe",
    population: 5500000,
    gdp: 130,
  },
  {
    id: "bg",
    name: "Bulgaria",
    code: "bg",
    continent: "Europe",
    population: 6500000,
    gdp: 110,
  },
  {
    id: "hr",
    name: "Croatia",
    code: "hr",
    continent: "Europe",
    population: 3900000,
    gdp: 80,
  },
  {
    id: "rs",
    name: "Serbia",
    code: "rs",
    continent: "Europe",
    population: 6900000,
    gdp: 70,
  },
  {
    id: "ie",
    name: "Ireland",
    code: "ie",
    continent: "Europe",
    population: 5400000,
    gdp: 590,
  },
  {
    id: "tw",
    name: "Taiwan",
    code: "tw",
    continent: "Asia",
    population: 23600000,
    gdp: 760,
  },
  {
    id: "hk",
    name: "Hong Kong",
    code: "hk",
    continent: "Asia",
    population: 7500000,
    gdp: 370,
  },
  {
    id: "ir",
    name: "Iran",
    code: "ir",
    continent: "Asia",
    population: 87300000,
    gdp: 400,
  },
  {
    id: "iq",
    name: "Iraq",
    code: "iq",
    continent: "Asia",
    population: 43700000,
    gdp: 280,
  },
  {
    id: "my",
    name: "Malaysia",
    code: "my",
    continent: "Asia",
    population: 33200000,
    gdp: 440,
  },
  {
    id: "vn",
    name: "Vietnam",
    code: "vn",
    continent: "Asia",
    population: 98600000,
    gdp: 430,
  },
  {
    id: "ph",
    name: "Philippines",
    code: "ph",
    continent: "Asia",
    population: 117300000,
    gdp: 440,
  },
  {
    id: "bd",
    name: "Bangladesh",
    code: "bd",
    continent: "Asia",
    population: 172000000,
    gdp: 460,
  },
  {
    id: "pk",
    name: "Pakistan",
    code: "pk",
    continent: "Asia",
    population: 230000000,
    gdp: 340,
  },
  {
    id: "lk",
    name: "Sri Lanka",
    code: "lk",
    continent: "Asia",
    population: 22200000,
    gdp: 80,
  },
  {
    id: "np",
    name: "Nepal",
    code: "np",
    continent: "Asia",
    population: 30000000,
    gdp: 40,
  },
  {
    id: "mm",
    name: "Myanmar",
    code: "mm",
    continent: "Asia",
    population: 54400000,
    gdp: 70,
  },
  {
    id: "kh",
    name: "Cambodia",
    code: "kh",
    continent: "Asia",
    population: 17100000,
    gdp: 30,
  },
  {
    id: "uz",
    name: "Uzbekistan",
    code: "uz",
    continent: "Asia",
    population: 35300000,
    gdp: 100,
  },
  {
    id: "kz",
    name: "Kazakhstan",
    code: "kz",
    continent: "Asia",
    population: 19400000,
    gdp: 260,
  },
  {
    id: "kw",
    name: "Kuwait",
    code: "kw",
    continent: "Asia",
    population: 4500000,
    gdp: 160,
  },
  {
    id: "qa",
    name: "Qatar",
    code: "qa",
    continent: "Asia",
    population: 2800000,
    gdp: 220,
  },
  {
    id: "et",
    name: "Ethiopia",
    code: "et",
    continent: "Africa",
    population: 125000000,
    gdp: 170,
  },
  {
    id: "ke",
    name: "Kenya",
    code: "ke",
    continent: "Africa",
    population: 55000000,
    gdp: 120,
  },
  {
    id: "gh",
    name: "Ghana",
    code: "gh",
    continent: "Africa",
    population: 33000000,
    gdp: 80,
  },
  {
    id: "tz",
    name: "Tanzania",
    code: "tz",
    continent: "Africa",
    population: 64000000,
    gdp: 80,
  },
  {
    id: "ao",
    name: "Angola",
    code: "ao",
    continent: "Africa",
    population: 36000000,
    gdp: 100,
  },
  {
    id: "ma",
    name: "Morocco",
    code: "ma",
    continent: "Africa",
    population: 37700000,
    gdp: 140,
  },
  {
    id: "mz",
    name: "Mozambique",
    code: "mz",
    continent: "Africa",
    population: 33900000,
    gdp: 20,
  },
  {
    id: "co",
    name: "Colombia",
    code: "co",
    continent: "South America",
    population: 52200000,
    gdp: 360,
  },
  {
    id: "cl",
    name: "Chile",
    code: "cl",
    continent: "South America",
    population: 19300000,
    gdp: 350,
  },
  {
    id: "pe",
    name: "Peru",
    code: "pe",
    continent: "South America",
    population: 33400000,
    gdp: 270,
  },
  {
    id: "ve",
    name: "Venezuela",
    code: "ve",
    continent: "South America",
    population: 28300000,
    gdp: 100,
  },
  {
    id: "ec",
    name: "Ecuador",
    code: "ec",
    continent: "South America",
    population: 18000000,
    gdp: 120,
  },
  // ── Additional Africa ─────────────────────────────────────────────────────
  {
    id: "dz",
    name: "Algeria",
    code: "dz",
    continent: "Africa",
    population: 45000000,
    gdp: 250,
  },
  {
    id: "sd",
    name: "Sudan",
    code: "sd",
    continent: "Africa",
    population: 46000000,
    gdp: 40,
  },
  {
    id: "ug",
    name: "Uganda",
    code: "ug",
    continent: "Africa",
    population: 48000000,
    gdp: 50,
  },
  {
    id: "ci",
    name: "Ivory Coast",
    code: "ci",
    continent: "Africa",
    population: 27000000,
    gdp: 80,
  },
  {
    id: "cm",
    name: "Cameroon",
    code: "cm",
    continent: "Africa",
    population: 28000000,
    gdp: 50,
  },
  {
    id: "zm",
    name: "Zambia",
    code: "zm",
    continent: "Africa",
    population: 20000000,
    gdp: 28,
  },
  {
    id: "zw",
    name: "Zimbabwe",
    code: "zw",
    continent: "Africa",
    population: 16000000,
    gdp: 24,
  },
  {
    id: "sn",
    name: "Senegal",
    code: "sn",
    continent: "Africa",
    population: 17000000,
    gdp: 32,
  },
  {
    id: "tn",
    name: "Tunisia",
    code: "tn",
    continent: "Africa",
    population: 12000000,
    gdp: 48,
  },
  {
    id: "cd",
    name: "DR Congo",
    code: "cd",
    continent: "Africa",
    population: 100000000,
    gdp: 60,
  },
  {
    id: "rw",
    name: "Rwanda",
    code: "rw",
    continent: "Africa",
    population: 14000000,
    gdp: 14,
  },
  {
    id: "ml",
    name: "Mali",
    code: "ml",
    continent: "Africa",
    population: 22000000,
    gdp: 20,
  },
  {
    id: "bf",
    name: "Burkina Faso",
    code: "bf",
    continent: "Africa",
    population: 22000000,
    gdp: 19,
  },
  {
    id: "ne",
    name: "Niger",
    code: "ne",
    continent: "Africa",
    population: 26000000,
    gdp: 15,
  },
  {
    id: "mg",
    name: "Madagascar",
    code: "mg",
    continent: "Africa",
    population: 28000000,
    gdp: 14,
  },
  {
    id: "na",
    name: "Namibia",
    code: "na",
    continent: "Africa",
    population: 2700000,
    gdp: 13,
  },
  {
    id: "bw",
    name: "Botswana",
    code: "bw",
    continent: "Africa",
    population: 2600000,
    gdp: 20,
  },
  {
    id: "mw",
    name: "Malawi",
    code: "mw",
    continent: "Africa",
    population: 21000000,
    gdp: 12,
  },
  {
    id: "so",
    name: "Somalia",
    code: "so",
    continent: "Africa",
    population: 17000000,
    gdp: 7,
  },
  {
    id: "er",
    name: "Eritrea",
    code: "er",
    continent: "Africa",
    population: 3600000,
    gdp: 2,
  },
  // ── Additional Asia ───────────────────────────────────────────────────────
  {
    id: "af",
    name: "Afghanistan",
    code: "af",
    continent: "Asia",
    population: 41000000,
    gdp: 14,
  },
  {
    id: "om",
    name: "Oman",
    code: "om",
    continent: "Asia",
    population: 4700000,
    gdp: 110,
  },
  {
    id: "jo",
    name: "Jordan",
    code: "jo",
    continent: "Asia",
    population: 10300000,
    gdp: 52,
  },
  {
    id: "lb",
    name: "Lebanon",
    code: "lb",
    continent: "Asia",
    population: 5500000,
    gdp: 18,
  },
  {
    id: "sy",
    name: "Syria",
    code: "sy",
    continent: "Asia",
    population: 21000000,
    gdp: 11,
  },
  {
    id: "ye",
    name: "Yemen",
    code: "ye",
    continent: "Asia",
    population: 34000000,
    gdp: 22,
  },
  {
    id: "az",
    name: "Azerbaijan",
    code: "az",
    continent: "Asia",
    population: 10300000,
    gdp: 78,
  },
  {
    id: "ge_c",
    name: "Georgia",
    code: "ge",
    continent: "Asia",
    population: 3800000,
    gdp: 30,
  },
  {
    id: "am",
    name: "Armenia",
    code: "am",
    continent: "Asia",
    population: 3000000,
    gdp: 24,
  },
  {
    id: "tm",
    name: "Turkmenistan",
    code: "tm",
    continent: "Asia",
    population: 6200000,
    gdp: 55,
  },
  {
    id: "tj",
    name: "Tajikistan",
    code: "tj",
    continent: "Asia",
    population: 10000000,
    gdp: 11,
  },
  {
    id: "kg",
    name: "Kyrgyzstan",
    code: "kg",
    continent: "Asia",
    population: 7000000,
    gdp: 11,
  },
  {
    id: "mn",
    name: "Mongolia",
    code: "mn",
    continent: "Asia",
    population: 3400000,
    gdp: 20,
  },
  {
    id: "la",
    name: "Laos",
    code: "la",
    continent: "Asia",
    population: 7400000,
    gdp: 15,
  },
  {
    id: "bn",
    name: "Brunei",
    code: "bn",
    continent: "Asia",
    population: 450000,
    gdp: 15,
  },
  {
    id: "bt",
    name: "Bhutan",
    code: "bt",
    continent: "Asia",
    population: 780000,
    gdp: 3,
  },
  {
    id: "mv",
    name: "Maldives",
    code: "mv",
    continent: "Asia",
    population: 520000,
    gdp: 7,
  },
  {
    id: "tl",
    name: "Timor-Leste",
    code: "tl",
    continent: "Asia",
    population: 1400000,
    gdp: 2,
  },
  // ── Additional Europe ─────────────────────────────────────────────────────
  {
    id: "by",
    name: "Belarus",
    code: "by",
    continent: "Europe",
    population: 9500000,
    gdp: 75,
  },
  {
    id: "md",
    name: "Moldova",
    code: "md",
    continent: "Europe",
    population: 2600000,
    gdp: 15,
  },
  {
    id: "al",
    name: "Albania",
    code: "al",
    continent: "Europe",
    population: 2800000,
    gdp: 22,
  },
  {
    id: "mk",
    name: "North Macedonia",
    code: "mk",
    continent: "Europe",
    population: 1800000,
    gdp: 14,
  },
  {
    id: "ba",
    name: "Bosnia & Herzegovina",
    code: "ba",
    continent: "Europe",
    population: 3200000,
    gdp: 24,
  },
  {
    id: "me",
    name: "Montenegro",
    code: "me",
    continent: "Europe",
    population: 620000,
    gdp: 7,
  },
  {
    id: "xk",
    name: "Kosovo",
    code: "xk",
    continent: "Europe",
    population: 1800000,
    gdp: 10,
  },
  {
    id: "si",
    name: "Slovenia",
    code: "si",
    continent: "Europe",
    population: 2100000,
    gdp: 68,
  },
  {
    id: "lv",
    name: "Latvia",
    code: "lv",
    continent: "Europe",
    population: 1840000,
    gdp: 43,
  },
  {
    id: "lt",
    name: "Lithuania",
    code: "lt",
    continent: "Europe",
    population: 2800000,
    gdp: 78,
  },
  {
    id: "ee",
    name: "Estonia",
    code: "ee",
    continent: "Europe",
    population: 1400000,
    gdp: 40,
  },
  {
    id: "is",
    name: "Iceland",
    code: "is",
    continent: "Europe",
    population: 380000,
    gdp: 27,
  },
  {
    id: "lu",
    name: "Luxembourg",
    code: "lu",
    continent: "Europe",
    population: 680000,
    gdp: 85,
  },
  {
    id: "cy",
    name: "Cyprus",
    code: "cy",
    continent: "Europe",
    population: 1200000,
    gdp: 30,
  },
  {
    id: "mt",
    name: "Malta",
    code: "mt",
    continent: "Europe",
    population: 530000,
    gdp: 20,
  },
  {
    id: "li",
    name: "Liechtenstein",
    code: "li",
    continent: "Europe",
    population: 39000,
    gdp: 7,
  },
  {
    id: "mc",
    name: "Monaco",
    code: "mc",
    continent: "Europe",
    population: 36000,
    gdp: 7,
  },
  {
    id: "sm",
    name: "San Marino",
    code: "sm",
    continent: "Europe",
    population: 34000,
    gdp: 2,
  },
  // ── Caribbean & Central America ───────────────────────────────────────────
  {
    id: "cu",
    name: "Cuba",
    code: "cu",
    continent: "North America",
    population: 11400000,
    gdp: 107,
  },
  {
    id: "do",
    name: "Dominican Republic",
    code: "do",
    continent: "North America",
    population: 11200000,
    gdp: 120,
  },
  {
    id: "ht",
    name: "Haiti",
    code: "ht",
    continent: "North America",
    population: 11600000,
    gdp: 19,
  },
  {
    id: "gt",
    name: "Guatemala",
    code: "gt",
    continent: "North America",
    population: 17600000,
    gdp: 96,
  },
  {
    id: "hn",
    name: "Honduras",
    code: "hn",
    continent: "North America",
    population: 10400000,
    gdp: 34,
  },
  {
    id: "sv",
    name: "El Salvador",
    code: "sv",
    continent: "North America",
    population: 6300000,
    gdp: 34,
  },
  {
    id: "ni",
    name: "Nicaragua",
    code: "ni",
    continent: "North America",
    population: 6700000,
    gdp: 17,
  },
  {
    id: "cr",
    name: "Costa Rica",
    code: "cr",
    continent: "North America",
    population: 5200000,
    gdp: 72,
  },
  {
    id: "pa",
    name: "Panama",
    code: "pa",
    continent: "North America",
    population: 4400000,
    gdp: 76,
  },
  {
    id: "jm",
    name: "Jamaica",
    code: "jm",
    continent: "North America",
    population: 2800000,
    gdp: 18,
  },
  {
    id: "tt",
    name: "Trinidad & Tobago",
    code: "tt",
    continent: "North America",
    population: 1400000,
    gdp: 26,
  },
  {
    id: "bs",
    name: "Bahamas",
    code: "bs",
    continent: "North America",
    population: 410000,
    gdp: 13,
  },
  {
    id: "bb",
    name: "Barbados",
    code: "bb",
    continent: "North America",
    population: 290000,
    gdp: 5,
  },
  {
    id: "bz",
    name: "Belize",
    code: "bz",
    continent: "North America",
    population: 420000,
    gdp: 3,
  },
  // ── South America ─────────────────────────────────────────────────────────
  {
    id: "uy",
    name: "Uruguay",
    code: "uy",
    continent: "South America",
    population: 3500000,
    gdp: 78,
  },
  {
    id: "py",
    name: "Paraguay",
    code: "py",
    continent: "South America",
    population: 7300000,
    gdp: 44,
  },
  {
    id: "bo",
    name: "Bolivia",
    code: "bo",
    continent: "South America",
    population: 12200000,
    gdp: 44,
  },
  {
    id: "sr",
    name: "Suriname",
    code: "sr",
    continent: "South America",
    population: 620000,
    gdp: 3,
  },
  {
    id: "gy",
    name: "Guyana",
    code: "gy",
    continent: "South America",
    population: 800000,
    gdp: 17,
  },
  // ── Oceania ───────────────────────────────────────────────────────────────
  {
    id: "pg",
    name: "Papua New Guinea",
    code: "pg",
    continent: "Oceania",
    population: 10000000,
    gdp: 26,
  },
  {
    id: "fj",
    name: "Fiji",
    code: "fj",
    continent: "Oceania",
    population: 930000,
    gdp: 5,
  },
  {
    id: "sb",
    name: "Solomon Islands",
    code: "sb",
    continent: "Oceania",
    population: 700000,
    gdp: 2,
  },
  {
    id: "vu",
    name: "Vanuatu",
    code: "vu",
    continent: "Oceania",
    population: 330000,
    gdp: 1,
  },
  {
    id: "ws",
    name: "Samoa",
    code: "ws",
    continent: "Oceania",
    population: 220000,
    gdp: 1,
  },
  {
    id: "to",
    name: "Tonga",
    code: "to",
    continent: "Oceania",
    population: 100000,
    gdp: 0.5,
  },
  // ── Additional Middle East ────────────────────────────────────────────────
  {
    id: "bh",
    name: "Bahrain",
    code: "bh",
    continent: "Asia",
    population: 1500000,
    gdp: 44,
  },
  {
    id: "ps",
    name: "Palestine",
    code: "ps",
    continent: "Asia",
    population: 5300000,
    gdp: 17,
  },
];

/**
 * A card for every place and policy area.
 *
 * The cards used to carry an "allocated" amount, a share of GDP, a score out
 * of ten and a trend, all drawn from a random-number function; and a policy's
 * name and description typed in by hand for each place and area, about 1,600
 * of them, with no source and no date. None of that is made any more. A
 * card's figures are published ones (data/policyFigures.ts), and its policies
 * are laws, orders and programmes that open official records name, each with
 * its date and link (lib/policies.ts, built by build-policies.cjs).
 */
function countryCards(): PolicyCard[] {
  return MINI_COUNTRIES.flatMap((country) =>
    CATEGORIES.map((cat): PolicyCard => ({ id: `country-${country.id}-${cat}`, entityId: country.id, code: country.code, entityName: country.name, entityType: "country", category: cat })),
  );
}

const FEDERAL = new Set<PolicyCategory>(["Defense", "Immigration"]);
function stateCards(): PolicyCard[] {
  return usStatesData.flatMap((state) =>
    // A state has no defence or immigration policy of its own to show: both are the federal government's.
    CATEGORIES.filter((cat) => !FEDERAL.has(cat) || policyCount(policyKey("state", state.id), cat) > 0).map((cat): PolicyCard => ({ id: `state-${state.id}-${cat}`, entityId: state.id, code: state.id, entityName: state.name, entityType: "state", category: cat })),
  );
}

/** The key a card's policies are kept under. */
const keyOf = (card: { entityType: "country" | "state"; code: string }) => policyKey(card.entityType, card.code);

/** A card's published figures. */
const figuresOf = (card: PolicyCard): PolicyFigures =>
  card.entityType === "country" ? countryPolicyFigures(card.code, card.category) : statePolicyFigures(card.code, card.category);

// ── Country meta lookup ──────────────────────────────────────────────────────

const countryMetaMap = new Map(
  MINI_COUNTRIES.map((c) => [
    c.id,
    {
      flagUrl: `https://flagcdn.com/w80/${c.code}.png`,
      continent: c.continent,
      code: c.code,
    },
  ]),
);

function formatPop(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function formatGDP(gdp: number): string {
  if (gdp >= 1000) return `$${(gdp / 1000).toFixed(1)}T`;
  if (gdp >= 1) return `$${gdp.toFixed(0)}B`;
  return `$${Math.round(gdp * 1000)}M`;
}

// ── Group by entity ──────────────────────────────────────────────────────────

interface EntityGroup {
  entityId: string;
  entityName: string;
  entityType: "state" | "country";
  flagUrl?: string;
  continent?: string;
  /** Population and GDP (US$ billions) from the site's sourced country and state data; absent where it has none. */
  population?: number;
  gdp?: number;
  policies: PolicyCard[];
}

const STATE_BY_ID = new Map(usStatesData.map((s) => [s.id, s]));

function groupByEntity(policies: PolicyCard[]): EntityGroup[] {
  const map = new Map<string, EntityGroup>();
  for (const p of policies) {
    const key = `${p.entityType}-${p.entityId}`;
    if (!map.has(key)) {
      let flagUrl: string | undefined;
      let continent: string | undefined;
      let population: number | undefined;
      let gdp: number | undefined;
      if (p.entityType === "country") {
        const meta = countryMetaMap.get(p.entityId);
        flagUrl = meta?.flagUrl;
        continent = meta?.continent;
        // Only figures that carry a source: a country the World Bank does not report has none here.
        const c = policyCountry(p.code);
        if (c?.sources?.population && has(c.population)) population = c.population;
        if (c?.sources?.gdp && has(c.gdp)) gdp = c.gdp;
      } else {
        flagUrl = `https://flagcdn.com/w80/us-${p.entityId}.png`;
        continent = "United States";
        const st = STATE_BY_ID.get(p.entityId);
        population = st?.population;
        gdp = st?.gdp;
      }
      map.set(key, { entityId: p.entityId, entityName: p.entityName, entityType: p.entityType, flagUrl, continent, population, gdp, policies: [] });
    }
    map.get(key)!.policies.push(p);
  }
  for (const group of map.values()) group.policies.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
  // Largest economy first, states among the countries; a place with no published GDP after them, by name.
  return Array.from(map.values()).sort((a, b) => (b.gdp ?? -1) - (a.gdp ?? -1) || a.entityName.localeCompare(b.entityName));
}

// ── Sub-components ───────────────────────────────────────────────────────────

const TABS = ["All", "US States", "Countries"] as const;
type Tab = (typeof TABS)[number];

/**
 * A card: the area, its published figure with a bar where the figure is a
 * share, the policy the page has written for the place, and a Details
 * dropdown with the whole description, what the figure covers, every figure
 * held for the area with its year, and their sources.
 */
/**
 * A policy area's card. Every card in a row is the same height and lays its
 * parts out on the same lines - the name and the description each keep room
 * for two lines whether they fill them or not, and "Details" sits at the foot
 * - so the cards read across as a row. The details themselves open under the
 * row of cards (PolicyDetails), not inside the card: the row scrolls sideways,
 * and a card that grew inside it was cut off at the row's edge.
 */
/**
 * The place's total spending, at the end of its row of areas, as asked: in the cards' own make. A country's is what its
 * government spends against the size of its economy, with the share of it each area in the row takes, the rest worked out
 * here; a state's is its government's general spending in dollars. The figures are the Economy card's.
 */
/** The place's whole spending, and what the areas in its row take of it: each a share of all government spending. */
function totalSpending(group: EntityGroup) {
  const economy = group.policies.find((p) => p.category === "Economy") ?? group.policies[0];
  const fig = group.entityType === "country" ? countryPolicyFigures(economy.code, "Economy") : statePolicyFigures(economy.code, "Economy");
  const head = fig.head;
  if (!head) return null;
  const country = group.entityType === "country";
  // The whole in dollars: a state's is the Census Bureau's own; a country's is worked out from its share of GDP and that year's GDP.
  const whole = country ? countrySpendingUsd(economy.code) : null;
  const extra: DataSource[] = [...(whole?.sources ?? [])];
  const parts = group.policies.flatMap((card) => {
    const h = figuresOf(card).head;
    if (!h?.spending || h.share === undefined) return [];
    // Each area in dollars: a state's as published; a country's defence as SIPRI publishes it, in its year; the rest its share of the whole.
    let usd: string | null = null;
    let when: string | null = null;
    if (!country) usd = h.value;
    else if (card.category === "Defense") {
      const m = countryMilitaryUsd(card.code);
      if (m) {
        usd = usdFromBillions(m.billions);
        when = m.when;
        extra.push(m.source);
      }
    } else if (whole) usd = usdFromBillions((whole.billions * h.share) / 100);
    return [{ cat: card.category, share: h.share, cfg: CATEGORY_CONFIG[card.category], card, usd, when }];
  });
  const sources = [...(fig.figures[0]?.source ? [fig.figures[0].source] : []), ...extra].filter((s, i, all) => all.findIndex((x) => x.label === s.label) === i);
  return { fig, head, parts, sum: parts.reduce((n, p) => n + p.share, 0), whole, sources };
}

/** The bar of the areas' shares, each in its colour, the rest in grey. */
function SpendingBar({ parts, className = "" }: { parts: { cat: string; share: number; cfg: { bar: string } }[]; className?: string }) {
  return (
    <div className={`flex gap-[2px] rounded-full overflow-hidden bg-muted shrink-0 ${className}`} role="img" aria-label={parts.map((p) => `${p.cat} ${p.share.toFixed(1)}%`).join(", ")}>
      {parts.map((p) => (
        <span key={p.cat} className={`h-full rounded-full ${p.cfg.bar}`} style={{ width: `${p.share}%` }} title={`${p.cat}: ${p.share.toFixed(1)}% of spending`} />
      ))}
    </div>
  );
}

/* The whole of what the place spends, after its areas. Pressed, it opens its breakdown under the row, as the other cards open their details. */
function TotalSpendingCard({ group, open, onToggle, panelId }: { group: EntityGroup; open: boolean; onToggle: () => void; panelId: string }) {
  const total = totalSpending(group);
  if (!total) return null;
  const { head, parts } = total;
  return (
    <div
      data-area="total"
      onClick={onToggle}
      className={`bg-card rounded-2xl border p-4 flex flex-col gap-2.5 transition-all duration-200 hover:scale-[1.01] hover:shadow-lg w-64 shrink-0 snap-start cursor-pointer ${
        open ? "border-foreground shadow-sm" : "border-border/50 hover:border-secondary/40"
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted flex-shrink-0">
          <span className="text-[11px] font-semibold text-foreground">Total spending</span>
        </div>
        <span className="ml-auto text-[15px] font-bold text-foreground leading-none">{head.value}</span>
      </div>
      <SpendingBar parts={parts} className="h-1.5" />
      <p className="text-[12px] font-semibold leading-snug text-foreground">{group.entityType === "country" ? "All government spending" : "All state government spending"}</p>
      <p className="text-[11px] text-muted-foreground leading-snug">
        <span className="text-foreground font-semibold">{head.value}</span> {head.label} · {head.when}
      </p>
      <button type="button" aria-expanded={open} aria-controls={panelId} className="mt-auto pt-1 flex items-center gap-1 text-[11px] font-semibold text-foreground cursor-pointer select-none self-start">
        <CaretDown size={11} weight="bold" className={`transition-transform ${open ? "rotate-180" : ""}`} />
        {open ? "Hide details" : "Details"}
      </button>
    </div>
  );
}

/** The breakdown of the whole, under the row of cards and the full width of it, as the other cards' details are. */
function TotalSpendingDetails({ group, held, id, onClose }: { group: EntityGroup; held: PlacePolicies | null | undefined; id: string; onClose: () => void }) {
  const total = totalSpending(group);
  if (!total) return null;
  const { fig, head, parts, sum, whole, sources } = total;
  return (
    <div id={id} role="region" aria-label={`Total spending details for ${group.entityName}`} className="mt-3 bg-card rounded-2xl border border-border/50 overflow-hidden animate-fade-in">
      <SpendingBar parts={parts} className="h-1 !rounded-none !gap-0" />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted flex-shrink-0">
            <span className="text-[11px] font-semibold text-foreground">Total spending</span>
          </div>
          <p className="text-[13px] font-semibold leading-snug flex-1 min-w-0 text-foreground">{group.entityType === "country" ? "All government spending" : "All state government spending"}</p>
          <button type="button" onClick={onClose} className="p-1.5 -m-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer shrink-0" aria-label="Hide details">
            <X size={14} />
          </button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-3 mt-3">
          <div className="flex flex-col gap-2.5 min-w-0">
            <p className="text-[12px] text-foreground/90 leading-relaxed">
              <span className="font-semibold text-foreground">{head.value}</span> {head.label} · {head.when}
            </p>
            {whole && (
              <p className="text-[12px] text-foreground/90 leading-relaxed">
                <span className="font-semibold text-foreground">{usdFromBillions(whole.billions)}</span> spent by government in {whole.year} - worked out here from that share of GDP and
                the World Bank&#39;s GDP for the year.
              </p>
            )}
            {fig.covers && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                <span className="font-semibold text-foreground">What the figure covers.</span> {fig.covers.text}
              </p>
            )}
            {parts.length > 0 && (
              <p className="text-[10px] text-muted-foreground leading-snug">
                Each area&#39;s share of all government spending, its own year; everything else is worked out here.
                {group.entityType === "country"
                  ? " Each area's dollars are its share of the whole, worked out here; defence is SIPRI's own figure, in its year."
                  : " Each area's dollars are the Census Bureau's own."}
              </p>
            )}
          </div>
          <div className="min-w-0">
            {parts.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                {parts.map((p) => {
                  // The area's newest policies, by name; its own card has them all.
                  const said = held ? onFace(held[p.card.category]).map((x) => x.t).join(" · ") : "";
                  return (
                    <li key={p.cat} className="py-1.5 border-t border-border/40 min-w-0">
                      <span className="flex items-center gap-1.5 text-[12px]">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${p.cfg.bar}`} aria-hidden />
                        <span className="text-muted-foreground flex-1 min-w-0 truncate">{p.cat}</span>
                        {p.usd && (
                          <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                            {p.usd}
                            {p.when ? ` · ${p.when}` : ""}
                          </span>
                        )}
                        <span className="font-semibold text-foreground">{p.share.toFixed(1)}%</span>
                      </span>
                      {said && <span className="block mt-0.5 pl-3.5 text-[10px] text-muted-foreground leading-snug line-clamp-2" title={said}>{said}</span>}
                    </li>
                  );
                })}
                {sum < 100 && (
                  <li className="flex items-center gap-1.5 py-1.5 border-t border-border/40 text-[12px]">
                    <span className="w-2 h-2 rounded-full shrink-0 bg-muted-foreground/40" aria-hidden />
                    <span className="text-muted-foreground flex-1">Everything else</span>
                    {whole && <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">{usdFromBillions((whole.billions * (100 - sum)) / 100)}</span>}
                    <span className="font-semibold text-foreground">{(100 - sum).toFixed(1)}%</span>
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-[11px] text-muted-foreground leading-snug">No area's share of the whole is held here.</p>
            )}
            {sources.length > 0 && <SourceLink sources={sources} className="mt-2" />}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The three policies on a card's face: a law its record's list puts first, then the newest, laws before programmes. */
function onFace(list: Policy[] | undefined): Policy[] {
  return inGroups(list ?? []).flatMap(([, l]) => l).slice(0, 3);
}

function PolicyCardItem({ card, policies, pending, open, onToggle, panelId }: { card: PolicyCard; /** The area's policies: undefined while they are read, null where they could not be. */ policies: Policy[] | null | undefined; /** How many bills and proposals are under consideration in it. */ pending: number; open: boolean; onToggle: () => void; panelId: string }) {
  const cfg = CATEGORY_CONFIG[card.category];
  const Icon = cfg.icon;
  const fig = figuresOf(card);
  const head = fig.head;
  const count = policyCount(keyOf(card), card.category);
  const shown = onFace(policies ?? undefined);
  const newest = (policies ?? []).map((p) => (["eu", "wbl", "uis"].includes(p.k) ? "" : (p.d ?? "").slice(0, 4))).sort().reverse()[0];

  return (
    // The whole card opens its details, as asked - a press anywhere on it. The button at its foot is still there for a
    // keyboard and says whether the details are open; its press reaches the card, so it is answered once.
    <div
      data-area={card.category}
      onClick={onToggle}
      // The hover of the site's other cards (a country's, on its page): a slight lift, a deeper shadow, the accent on its border.
      className={`bg-card rounded-2xl border p-4 flex flex-col gap-2.5 transition-all duration-200 hover:scale-[1.01] hover:shadow-lg w-64 shrink-0 snap-start cursor-pointer ${
        open ? "border-foreground shadow-sm" : "border-border/50 hover:border-secondary/40"
      }`}
    >
      {/* Top row: the area | its published figure */}
      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${cfg.bg} flex-shrink-0`}>
          <Icon size={12} weight="fill" className={cfg.color} />
          <span className={`text-[11px] font-semibold ${cfg.color}`}>{card.category}</span>
        </div>
        {head && <span className="ml-auto text-[15px] font-bold text-foreground leading-none">{head.value}</span>}
      </div>

      {/* The figure as a bar, where it is a share */}
      <div className="relative h-1.5 rounded-full bg-muted overflow-hidden shrink-0">
        {head?.share !== undefined && <div className={`absolute inset-y-0 left-0 rounded-full ${cfg.bar}`} style={{ width: `${Math.min(100, Math.max(1, head.share))}%` }} />}
      </div>

      {/* Its policies: the first by name, room for two lines, then two more a line each, and how many there are in all - the
          same room on every card, so the lines below stay level across the row. */}
      <div className="flex flex-col gap-1 min-h-[5.6rem]">
        {shown.length > 0 ? (
          <>
            <p className={`text-[12px] font-semibold leading-snug line-clamp-2 ${cfg.color}`} title={shown[0].t}>
              {shown[0].t}
            </p>
            {shown.slice(1).map((p) => (
              <p key={p.u + p.t} className="flex items-baseline gap-1.5 text-[11px] text-foreground/80 leading-snug min-w-0" title={p.t}>
                <span className={`w-1 h-1 rounded-full shrink-0 -translate-y-[2px] ${cfg.bar}`} aria-hidden />
                <span className="truncate">{p.t}</span>
              </p>
            ))}
            <p className="mt-auto text-[10px] font-semibold text-muted-foreground">
              {count.toLocaleString("en-US")} {count === 1 ? "policy" : "policies"}
              {newest ? `, the newest of ${newest}` : ""}
              {pending > 0 ? ` · ${pending} under consideration` : ""}
            </p>
          </>
        ) : (
          <>
            <p className={`text-[12px] font-semibold leading-snug line-clamp-2 ${cfg.color}`}>{AREA_TITLE[card.category]}</p>
            <p className="text-[11px] text-muted-foreground leading-snug">
              {count > 0 ? (policies === null ? "Its policies could not be read." : "Reading its policies…") : "No open official record read here names a policy in this area."}
            </p>
          </>
        )}
      </div>

      {/* The figure in words, with its year; or why there is none */}
      <p className="text-[11px] text-muted-foreground leading-snug">
        {head ? (
          <>
            <span className="text-foreground font-semibold">{head.value}</span> {head.label}
            {head.share !== undefined && !/%$/.test(head.value) ? ` - ${head.share.toFixed(1)}% of its spending` : ""} · {head.when}
          </>
        ) : (
          fig.none
        )}
      </p>

      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        className="mt-auto pt-1 flex items-center gap-1 text-[11px] font-semibold text-foreground cursor-pointer select-none self-start"
      >
        <CaretDown size={11} weight="bold" className={`transition-transform ${open ? "rotate-180" : ""}`} />
        {open ? "Hide details" : "Details"}
      </button>
    </div>
  );
}

/** How many of a group's policies are listed before "Show all". */
const FIRST = 6;
/** A policy: its title, which opens its record; what it is and when; and what the record says of it. */
function PolicyEntry({ policy: p }: { policy: Policy }) {
  return (
    <li className="py-2 border-t border-border/40 min-w-0 break-inside-avoid">
      <a href={p.u} target="_blank" rel="noopener noreferrer" className="group inline text-[12px] font-semibold text-foreground leading-snug underline decoration-border underline-offset-2 hover:decoration-foreground">
        {p.t}
        <ArrowSquareOut size={10} className="inline ml-1 -mt-0.5 text-muted-foreground group-hover:text-foreground" aria-label="(opens its source)" />
      </a>
      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{policyLine(p)}</p>
      {p.s && <p className="text-[11px] text-foreground/85 leading-relaxed mt-1">{p.s}</p>}
      {p.x && (
        <p className="text-[11px] text-foreground/85 leading-relaxed mt-1">
          <span className="font-semibold text-foreground">Changed since.</span> {p.x}
        </p>
      )}
    </li>
  );
}
function PolicyGroupList({ name, list }: { name: string; list: Policy[] }) {
  const [all, setAll] = useState(false);
  const shown = all || list.length <= FIRST + 1 ? list : list.slice(0, FIRST);
  return (
    <section className="min-w-0">
      <h4 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
        {name} · {list.length}
      </h4>
      <ul className="md:columns-2 gap-x-6">
        {shown.map((p) => (
          <PolicyEntry key={p.k + p.u + p.t} policy={p} />
        ))}
      </ul>
      {shown.length < list.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-1.5 text-[11px] font-semibold text-foreground underline underline-offset-2 cursor-pointer">
          Show all {list.length}
        </button>
      )}
    </section>
  );
}

/** What is under consideration in the area: bills, proposals and draft rules, none of them law yet. */
function PendingGroup({ list }: { list: Pending[] }) {
  const [all, setAll] = useState(false);
  const shown = all || list.length <= FIRST + 1 ? list : list.slice(0, FIRST);
  return (
    <section className="min-w-0">
      <h4 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">Under consideration, not yet law · {list.length}</h4>
      <ul className="md:columns-2 gap-x-6">
        {shown.map((p) => (
          <PendingEntry key={p.k + p.u + p.t} of={p} />
        ))}
      </ul>
      {shown.length < list.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-1.5 text-[11px] font-semibold text-foreground underline underline-offset-2 cursor-pointer">
          Show all {list.length}
        </button>
      )}
    </section>
  );
}

/**
 * A card's details, under the row of cards and the full width of it: what is
 * under consideration in the area and not yet law, then every
 * policy held for the area, in the words of its own record, laws before orders
 * and programmes and each the newest first; then what the figure covers, every
 * figure held for the area with its year, and the sources.
 */
function PolicyDetails({ card, policies, pending, asked, id, onClose }: { card: PolicyCard; policies: Policy[] | null | undefined; pending: Pending[]; /** The policy a link asked for, by its title: told before the rest. */ asked?: string | null; id: string; onClose: () => void }) {
  const cfg = CATEGORY_CONFIG[card.category];
  const Icon = cfg.icon;
  const fig = figuresOf(card);
  const list = policies ?? [];
  const wanted = asked ? list.find((p) => p.t === asked) : undefined;
  const count = policyCount(keyOf(card), card.category);
  const sources = [...[...new Set([...list.map((p) => p.k), ...pending.map((p) => p.k)])].map((k) => POLICY_SOURCES[k]), ...(fig.covers ? [fig.covers.source] : []), ...fig.figures.map((x) => x.source)];
  return (
    <div id={id} role="region" aria-label={`${card.category} details for ${card.entityName}`} className="mt-3 bg-card rounded-2xl border border-border/50 overflow-hidden animate-fade-in">
      <div className={`h-1 ${cfg.bar}`} aria-hidden />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${cfg.bg} flex-shrink-0`}>
            <Icon size={12} weight="fill" className={cfg.color} />
            <span className={`text-[11px] font-semibold ${cfg.color}`}>{card.category}</span>
          </div>
          <p className={`text-[13px] font-semibold leading-snug flex-1 min-w-0 ${cfg.color}`}>
            {AREA_TITLE[card.category]}
            {count > 0 && <span className="font-normal text-muted-foreground"> · {count} {count === 1 ? "policy" : "policies"}</span>}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -m-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer shrink-0"
            aria-label="Hide details"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex flex-col gap-4 mt-3">
          {wanted && (
            <section className="min-w-0">
              <h4 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">What you searched for</h4>
              <ul>
                <PolicyEntry policy={wanted} />
              </ul>
            </section>
          )}
          {pending.length > 0 && <PendingGroup list={pending} />}
          {inGroups(list).map(([name, l]) => (
            <PolicyGroupList key={name} name={name} list={l} />
          ))}
          {list.length === 0 && (
            <p className="text-[11px] text-muted-foreground leading-snug">
              {count > 0 ? (policies === null ? "Its policies could not be read just now." : "Reading its policies…") : `No open official record read here names a policy of ${card.entityName}'s in this area, so none is shown.`}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-3 mt-4 pt-3 border-t border-border/60">
          <div className="flex flex-col gap-2.5 min-w-0">
            {fig.covers && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                <span className="font-semibold text-foreground">What the figure covers.</span> {fig.covers.text}
              </p>
            )}
            <p className="text-[10px] text-muted-foreground leading-snug">
              The figures are {card.entityName}'s for the whole area, not for one policy.
              {list.length > 0
                ? ` Each policy is told in its own record's words, cut only at the end of a sentence, as the records stood on ${new Date(`${POLICIES_RETRIEVED}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. The list is what these records hold, not every policy there is; a law can be changed, or stopped by a court, after its record was written.`
                : ""}
            </p>
          </div>
          <div className="min-w-0">
            {fig.figures.length > 0 ? (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                {fig.figures.map((x, i) => (
                  <div key={i} className="py-1.5 border-t border-border/40">
                    <dt className="text-[10px] text-muted-foreground leading-snug">{x.label}</dt>
                    <dd className="text-[12px] font-semibold text-foreground leading-snug">
                      {x.value}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {x.when}
                        {x.note ? ` · ${x.note}` : ""}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-[11px] text-muted-foreground leading-snug">No published figure is held for this area here.</p>
            )}
            <SourceLink sources={sources} className="mt-2" />
          </div>
        </div>
      </div>
    </div>
  );
}

function EntityFlag({ group }: { group: EntityGroup }) {
  const src = group.flagUrl;
  if (!src) {
    return (
      <div className="w-12 h-8 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
        <Globe size={14} className="text-muted-foreground" />
      </div>
    );
  }
  return (
    // A plain hairline in the border colour. The ring this had named a colour Tailwind could not make (the theme's colours take no opacity), so it fell back to the default ring, which is blue.
    <div className="w-12 h-8 rounded-md overflow-hidden flex-shrink-0 bg-muted border border-border">
      <img
        src={src}
        alt={group.entityName}
        className="w-full h-full object-cover"
        onError={(e) => {
          const el = e.currentTarget as HTMLImageElement;
          el.style.display = "none";
          if (el.parentElement) {
            const initials = document.createElement("span");
            initials.className = "text-[10px] text-muted-foreground px-1";
            initials.textContent = group.entityName.slice(0, 2).toUpperCase();
            el.parentElement.replaceChildren(initials);
          }
        }}
      />
    </div>
  );
}

/**
 * A place's policy areas: its current agenda, a button for each area, its cards in a row that scrolls sideways, the whole of what it spends after them, and the
 * details of the one pressed under the row - on its row here, and on the Worldview page for the country picked there.
 */
function PolicyAreaCards({ group, start }: { group: EntityGroup; start?: Asked | null }) {
  /* The card whose details are open under the row of cards: one at a time. The one a link asks for is open from the start. */
  const [detail, setDetail] = useState<string | null>(() => group.policies.find((p) => p.category === start?.area)?.id ?? null);
  const held = usePolicies(keyOf(group.policies[0]));
  const detailCard = group.policies.find((p) => p.id === detail) ?? null;
  const heldIn = (c: PolicyCard) => (held ? (held[c.category] ?? []) : held);
  const first = group.policies[0];
  const pending = useAgenda(keyOf(first));
  const pendingIn = (c: PolicyCard) => (pending ?? []).filter((p) => p.a === c.category);
  const total = useMemo(() => totalSpending(group), [group]);
  /* An area's button opens its details and brings its card into the row's sight: with thirteen of them, most stand beyond its edge. */
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    const card = start?.area ? el?.querySelector<HTMLElement>(`[data-area="${start.area}"]`) : null;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 8, behavior: "instant" });
  }, [start]);
  const goTo = (area: PolicyCategory | "total") => {
    const id = area === "total" ? "total" : (group.policies.find((p) => p.category === area)?.id ?? null);
    const opening = detail !== id;
    setDetail(opening ? id : null);
    const el = row.current;
    const card = el?.querySelector<HTMLElement>(`[data-area="${area}"]`);
    if (opening && el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 8, behavior: "smooth" });
  };
  const chips = [
    ...group.policies.map((p) => {
      const { icon: Icon, color } = CATEGORY_CONFIG[p.category];
      return { k: p.category as PolicyCategory | "total", label: areaShort(p.category), icon: <Icon size={11} weight="fill" className={detail === p.id ? "" : color} aria-hidden />, n: policyCount(keyOf(p), p.category) };
    }),
    ...(total ? [{ k: "total" as const, label: "Total spending", icon: <Coins size={11} weight="fill" aria-hidden /> }] : []),
  ];
  // A state and a country can share an id ("ca"), so the panel's is made from both.
  const panelId = `policy-details-${group.entityType}-${group.entityId}`;
  return (
    <>
      <PolicyAgenda
        type={group.entityType}
        code={first.code}
        name={group.entityName}
        held={held}
        pending={pending}
        areas={group.policies.map((p) => p.category)}
        whole={group.policies.length > 1}
        money={(total?.parts ?? []).map((p) => ({ cat: p.cat, share: p.share }))}
        whose={group.entityType === "country" ? "government" : "state"}
        when={total?.head.when}
        raised={group.entityType === "state" ? stateTaxes(first.code) : null}
        moneySources={total?.sources ?? []}
      />
      {/* Every area by name, on one line and the rest in a list at its end: the row of cards under it holds more than fit in sight. */}
      {chips.length > 2 && <ChipLine items={chips} value={detail === "total" ? "total" : (detailCard?.category ?? null)} onPick={goTo} label="Policy areas" noun="areas" className="mt-3" />}
      {/* Stretched, so every card is as tall as the tallest. */}
      <div
        ref={row}
        // Room round the cards, so the row does not cut off a card that lifts or its shadow.
        className="flex items-stretch gap-3 mt-1 -mx-1 px-1 pt-2 pb-3 overflow-x-auto snap-x"
        tabIndex={0}
        role="group"
        aria-label="Policy areas — scrolls sideways"
      >
        {group.policies.map((card) => (
          <PolicyCardItem key={card.id} card={card} policies={heldIn(card)} pending={pendingIn(card).length} open={detail === card.id} onToggle={() => setDetail((d) => (d === card.id ? null : card.id))} panelId={panelId} />
        ))}
        {/* The whole of what it spends, after its areas, as asked. */}
        <TotalSpendingCard group={group} open={detail === "total"} onToggle={() => setDetail((d) => (d === "total" ? null : "total"))} panelId={panelId} />
      </div>
      {/* Outside the sideways-scrolling row, so nothing cuts it off. */}
      {start && <Landing id="details" />}
      {detailCard && <PolicyDetails key={detailCard.id} card={detailCard} policies={heldIn(detailCard)} pending={pendingIn(detailCard)} asked={start?.area === detailCard.category ? start.policy : null} id={panelId} onClose={() => setDetail(null)} />}
      {detail === "total" && <TotalSpendingDetails group={group} held={held} id={panelId} onClose={() => setDetail(null)} />}
    </>
  );
}

/** A country's policy areas, by its ISO code, as the Policy page draws them - for the Worldview page, as asked. Nothing where the page holds none for it. */
export function CountryPolicyAreas({ code }: { code: string }) {
  const group = useMemo(() => groupByEntity(countryCards().filter((c) => c.code.toLowerCase() === code.toLowerCase()))[0], [code]);
  if (!group) return null;
  return <PolicyAreaCards group={group} />;
}

/** Every place the page has, largest economy first: grouped once. */
let everyPlace: EntityGroup[] | null = null;
const places = () => (everyPlace ??= groupByEntity([...stateCards(), ...countryCards()]));
/** The places a reader can put on their Dashboard (dashboardLists): "country:fr" or "state:ca", its name and its flag. */
export const policyPlaces = () => places().map((g) => ({ ref: `${g.entityType}:${g.entityId}`, name: g.entityName, kind: g.entityType === "country" ? "Country" : "US state", flag: g.flagUrl ?? null }));
/** A place's row on a reader's Dashboard (DashboardPlaced), as asked: this page's own, opening on its areas where it is. `gone` is what stands where it is no longer listed. */
export function PolicyPlaced({ of, gone }: { of: string; gone: React.ReactNode }) {
  const group = useMemo(() => places().find((g) => `${g.entityType}:${g.entityId}` === of), [of]);
  return group ? <EntityRow group={group} /> : <>{gone}</>;
}

/** What a link asks of the page: a place by its key ("FR", "US-CA"), and there an area, and a policy in it by its title. */
type Asked = { place: string; area: string | null; policy: string | null };

function EntityRow({ group, start }: { group: EntityGroup; start?: Asked | null }) {
  const [open, setOpen] = useState(!!start);

  // How many policies the records name in the areas this row shows.
  const held = group.policies.reduce((n, p) => n + policyCount(keyOf(p), p.category), 0);

  // Each area's share of what the government spends, where its figure is one: the only shares that sit on one scale.
  const shares = useMemo(
    () =>
      group.policies.map((p) => {
        const head = figuresOf(p).head;
        return { cat: p.category, cfg: CATEGORY_CONFIG[p.category], share: head?.spending && head.share !== undefined ? head.share : null };
      }),
    [group.policies],
  );
  /* The mini-bars in the row's heading are the cards' own bars stood on end:
     one for each card, in the cards' order and colours, as full as the card's
     bar is - and empty where the card's is - with the card's figure, in
     words, shown on hover. */
  const bars = useMemo(
    () =>
      group.policies.map((p) => {
        const fig = figuresOf(p);
        const head = fig.head;
        return {
          cat: p.category,
          cfg: CATEGORY_CONFIG[p.category],
          fill: head?.share !== undefined ? Math.min(100, Math.max(1, head.share)) : null,
          says: head
            ? `${head.value} ${head.label}${head.share !== undefined && !/%$/.test(head.value) ? ` - ${head.share.toFixed(1)}% of its spending` : ""} · ${head.when}`
            : (fig.none ?? "No published figure is held for this area."),
        };
      }),
    [group.policies],
  );
  /* The bar the pointer is on, and where: its description is drawn there. */
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null);
  // The largest is named only where there are several to be the largest of.
  const shared = shares.filter((x) => x.share !== null).sort((a, b) => (b.share ?? 0) - (a.share ?? 0));
  const largest = shared.length >= 3 ? shared[0] : undefined;
  const whose = group.entityType === "country" ? "government" : "state";
  // The place's whole spending: against the economy for a country, in dollars for a state.
  const total = useMemo(() => {
    const economy = group.policies.find((p) => p.category === "Economy") ?? group.policies[0];
    const head = (group.entityType === "country" ? countryPolicyFigures(economy.code, "Economy") : statePolicyFigures(economy.code, "Economy")).head;
    if (!head) return null;
    // Fiscal 2024 is the newest published of what the states spend; what they raise in taxes is published to 2026, and stands under it.
    if (group.entityType === "state") return { value: head.value, label: `state spending · ${head.when}`, taxes: stateTaxes(economy.code) };
    return head.share !== undefined ? { value: head.value, label: `spending / GDP · ${head.when}`, taxes: null } : null;
  }, [group.policies, group.entityType]);

  /* Lit in its flag's colour when pointed at, as the state pages' cards are, as asked: a country's flag's, a state's own (subnationFlagColors), lifted where too dark to show. */
  const stateFlag = group.entityType === "state" ? SUBNATION_FLAG_COLOR.US?.[group.entityName] : undefined;
  const glow = group.entityType === "country" ? flagColor(policyCountry(group.policies[0]?.code ?? "")?.code ?? "") : stateFlag ? seen(stateFlag) : null;

  return (
    <div
      className="cs-glow-card modal-tile rounded-2xl overflow-hidden transition-all duration-200 hover:scale-[1.01] hover:shadow-lg hover:border-secondary/40"
      style={{ "--glow": glow ?? undefined } as React.CSSProperties}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-5 py-4 transition-colors text-left"
      >
        <EntityFlag group={group} />

        <div className="flex flex-col items-start min-w-0 flex-1 gap-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13px] font-semibold text-foreground leading-tight">
              {group.entityName}
            </span>
            <span className="text-[9px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded uppercase tracking-wide">
              {group.entityType === "country" ? "Country" : "US State"}
            </span>
            {group.continent && (
              <span className="text-[9px] text-muted-foreground hidden sm:inline">
                {group.continent}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {group.population != null && (
              <span className="text-[10px] text-muted-foreground">
                <span className="text-foreground/70 font-medium">
                  {formatPop(group.population)}
                </span>{" "}
                pop
              </span>
            )}
            {group.gdp != null && (
              <span className="text-[10px] text-muted-foreground">
                <span className="text-foreground/70 font-medium">
                  {formatGDP(group.gdp)}
                </span>{" "}
                GDP
              </span>
            )}
          </div>
          {largest && (
            <div className="hidden sm:flex mt-0.5">
              {(() => {
                const Icon = largest.cfg.icon;
                return (
                  <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${largest.cfg.color}`}>
                    <Icon size={11} weight="fill" />
                    <span>{largest.cat}</span>
                    <span className="opacity-40 font-normal mx-0.5">·</span>
                    <span className="font-medium">
                      largest of these, {largest.share!.toFixed(1)}% of {whose} spending
                    </span>
                  </span>
                );
              })()}
            </div>
          )}
        </div>

        {/* The cards' bars, one each and in their order: see `bars`. Each
            answers the pointer over a wider strip than the bar itself. */}
        {bars.some((b) => b.fill !== null) && (
          <div className="items-end mx-3 hidden md:flex" style={{ height: "36px" }} onMouseLeave={() => setTip(null)}>
            {bars.map(({ cat, fill, cfg, says }, i) => (
              <div
                key={cat}
                role="img"
                aria-label={`${cat}: ${says}`}
                className="flex flex-col items-center justify-end h-full px-[3px]"
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setTip({ i, x: r.left + r.width / 2, y: r.top });
                }}
              >
                <div
                  className={`rounded-full bg-muted overflow-hidden flex items-end transition-all ${tip?.i === i ? "ring-1 ring-foreground" : ""}`}
                  style={{ width: "4px", height: "100%" }}
                >
                  {fill !== null && <div className={`w-full rounded-full ${cfg.bar}`} style={{ height: `${fill}%` }} />}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 flex-shrink-0">
          {total && (
            <div className="text-right hidden sm:block">
              <div className="text-[13px] font-bold text-foreground leading-tight">{total.value}</div>
              <div className="text-[10px] text-muted-foreground">{total.label}</div>
              {total.taxes && (
                <>
                  <div className="text-[13px] font-bold text-foreground leading-tight mt-1">{total.taxes.value}</div>
                  <div className="text-[10px] text-muted-foreground">taxes raised · {total.taxes.when}</div>
                </>
              )}
            </div>
          )}
          <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full whitespace-nowrap">
            {held > 0 ? `${held.toLocaleString("en-US")} ${held === 1 ? "policy" : "policies"}` : `${group.policies.length} ${group.policies.length === 1 ? "area" : "areas"}`}
          </span>
          {open ? (
            <CaretDown size={13} className="text-muted-foreground" />
          ) : (
            <CaretRight size={13} className="text-muted-foreground" />
          )}
        </div>
      </button>

      {tip &&
        bars[tip.i] &&
        createPortal(
          <div
            role="tooltip"
            // Frosted, as asked: the site's drop-down glass (.dropdown-glass), as the Rankings' bars have it too.
            className="fixed z-[60] pointer-events-none max-w-[16rem] rounded-lg border dropdown-glass px-2.5 py-1.5"
            style={{ left: Math.min(window.innerWidth - 140, Math.max(140, tip.x)), top: tip.y - 8, transform: "translate(-50%, -100%)" }}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
              <span className={`w-2 h-2 rounded-full shrink-0 ${bars[tip.i].cfg.bar}`} aria-hidden />
              {bars[tip.i].cat}
            </p>
            <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{bars[tip.i].says}</p>
          </div>,
          document.body,
        )}

      {open && (
        <div className="px-5 pb-5 pt-1 border-t border-border/40 min-w-0">
          <PolicyAreaCards group={group} start={start} />
        </div>
      )}
    </div>
  );
}

const AREA_CHIPS: ("All" | PolicyCategory)[] = ["All", ...CATEGORIES];

// ── Page ─────────────────────────────────────────────────────────────────────

export function PolicyPage() {
  const [tab, setTab] = useState<Tab>("All");
  const [categoryFilter, setCategoryFilter] = useState<"All" | PolicyCategory>(
    "All",
  );
  /* ?place=FR, with &area=Climate and &policy=<its title>, as the header's search links: that place's row is found, first and
     open, on the policy. */
  const [asked] = useState<(Asked & { name: string }) | null>(() => {
    const from = new URLSearchParams(window.location.search);
    const place = from.get("place")?.toLowerCase();
    const group = place ? places().find((g) => keyOf(g.policies[0]).toLowerCase() === place) : undefined;
    return group ? { place: keyOf(group.policies[0]), area: from.get("area"), policy: from.get("policy"), name: group.entityName } : null;
  });
  useEffect(() => {
    if (!asked) return;
    const url = new URL(window.location.href);
    for (const k of ["place", "area", "policy"]) url.searchParams.delete(k);
    window.history.replaceState(window.history.state, "", url);
  }, [asked]);
  const [search, setSearch] = useState(asked?.name ?? "");
  const [page, setPage] = useState(0);
  const [allPolicies, setAllPolicies] = useState<PolicyCard[]>([]);
  const PAGE_SIZE = 40;

  useEffect(() => {
    setAllPolicies([...stateCards(), ...countryCards()]);
  }, []);

  const names = usePolicyNames(search.trim().length > 2);
  const filteredPolicies = useMemo(() => {
    let list = allPolicies;
    if (tab === "US States")
      list = list.filter((c) => c.entityType === "state");
    if (tab === "Countries")
      list = list.filter((c) => c.entityType === "country");
    if (categoryFilter !== "All")
      list = list.filter((c) => c.category === categoryFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.entityName.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          AREA_TITLE[c.category].toLowerCase().includes(q) ||
          (q.length > 2 && !!names && namesPolicy(names, keyOf(c), c.category, q)),
      );
    }
    return list;
  }, [tab, categoryFilter, search, allPolicies, names]);

  const groups = useMemo(() => {
    const all = groupByEntity(filteredPolicies);
    // The place a link asked for comes before the others its name finds.
    if (!asked || search !== asked.name) return all;
    const at = all.findIndex((g) => keyOf(g.policies[0]) === asked.place);
    return at > 0 ? [all[at], ...all.slice(0, at), ...all.slice(at + 1)] : all;
  }, [filteredPolicies, asked, search]);

  // Each policy counted once: the European Union's acts, which stand with every member's own, are not counted again for each.
  const policiesShown = useMemo(
    () => filteredPolicies.reduce((n, c) => n + (POLICY_COUNTS[keyOf(c)]?.[CATEGORIES.indexOf(c.category)] ?? 0), 0) + (tab === "US States" ? 0 : (POLICY_COUNTS.EU ?? []).reduce((n, x, i) => n + (categoryFilter === "All" || CATEGORIES[i] === categoryFilter ? x : 0), 0)),
    [filteredPolicies, tab, categoryFilter],
  );

  const paginatedGroups = useMemo(
    () => groups.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [groups, page],
  );
  const totalPages = Math.ceil(groups.length / PAGE_SIZE);

  const handleTabChange = (t: Tab) => {
    setTab(t);
    setPage(0);
  };
  const handleCatChange = (c: "All" | PolicyCategory) => {
    setCategoryFilter(c);
    setPage(0);
  };
  const handleSearch = (v: string) => {
    setSearch(v);
    setPage(0);
  };

  return (
    <div className="pane-page flex flex-col gap-6 p-6">
      {/* Page header */}
      <PageOnly>
        <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <PageName>Policy</PageName>
        </div>
        {/* pl-8 dropped with the icon — it existed to clear the badge. */}
      </div>
        </PageOnly>

      {/* Controls — unified filter bar (EconomiesPage style) */}
      <PageOnly>
        <FilterBar
        label="Policy filters"
        search={{
          value: search,
          onChange: handleSearch,
          placeholder: "Search countries, states, or policies…",
        }}
        status={<>{groups.length.toLocaleString()} places · {policiesShown.toLocaleString()} policies</>}
      >
        {/* Entity-type tabs */}
        {TABS.map((t) => (
          <button
                aria-pressed={tab === t}
            key={t}
            onClick={() => handleTabChange(t)}
            className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
              tab === t
                ? "chip-selected"
                : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            {t === "All" ? (
              <Globe size={11} />
            ) : t === "US States" ? (
              <Buildings size={11} />
            ) : (
              <Globe size={11} />
            )}
            {t}
          </button>
        ))}
        <div className="w-px h-4 bg-border shrink-0" />
        {/* The areas: as many as fit on the line, and the rest in a list at its end. The icon of the one chosen takes the chip's own ink. */}
        <ChipLine
          items={AREA_CHIPS.map((c) => {
            const Icon = c === "All" ? null : CATEGORY_CONFIG[c].icon;
            return { k: c, label: c === "All" ? "All areas" : areaShort(c), icon: Icon ? <Icon size={11} weight="fill" className={categoryFilter === c ? "" : "text-muted-foreground"} aria-hidden /> : undefined };
          })}
          value={categoryFilter}
          onPick={(c) => handleCatChange(c === categoryFilter ? "All" : c)}
          label="Policy areas"
          noun="areas"
          className="flex-1 basis-28"
        />
      </FilterBar>
        </PageOnly>

      {/* Policy headlines: national politics desks and US statehouse coverage */}
      <Pane id="headlines">
        <HeadlinesBanner
        label="Policy headlines"
        topics={["policy"]}
        days={2}
        read={150}
        note={(outlets) => (
          <>
            The last two days' politics and policy headlines from national politics desks and US statehouse coverage - {outlets}, five
            at most from each - refreshed every half hour. The tag is the country or state a story is about, cyan for more than one.
            Each links to the outlet.
          </>
        )}
      />
        </Pane>

      {/* The policies explorer stood here and was taken off the page, as asked. DataExplorer keeps its policies panel (only="policies"), unmounted. */}

      {/* A calculator for sharing a budget among the states (components/AllocationCalculator) stood here and was taken off the page, as asked: the component is kept, and is not mounted. */}

      {/* The policy calculator: small, and on the page's own spending figures */}
      <Pane id="calculator">
        <React.Suspense fallback={null}>
        <PolicyCalculator />
      </React.Suspense>
        </Pane>

      {/* Entity rows */}
      <PageOnly>
        <Landing id="row" />
        {paginatedGroups.length === 0 ? (
        <div className="modal-tile rounded-xl p-10 text-center text-muted-foreground text-sm">
          No place or policy matches your filters.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {paginatedGroups.map((group) => (
            <EntityRow
              key={`${group.entityType}-${group.entityId}`}
              group={group}
              start={asked && keyOf(group.policies[0]) === asked.place ? asked : null}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 text-[11px] rounded-md bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <span className="text-[11px] text-muted-foreground">
            Page {page + 1} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 text-[11px] rounded-md bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      )}
        </PageOnly>
    </div>
  );
}
