/**
 * The publishers whose figures a site with memberships and adverts may show,
 * and the licence each gives them under.
 *
 * Asked for on 31 December 2026: "official sources for commercial use". Each
 * was read that day at the publisher's own page or in its own record of the
 * series, not taken from a list:
 *
 *   World Bank            its API's record of each series: CC BY 4.0
 *   V-Dem                 its terms: CC BY-SA 4.0, "including for commercial purposes"
 *   Uppsala (UCDP)        its downloads page: CC BY 4.0
 *   UNDP                  hdr.undp.org/terms-use: CC BY 3.0 IGO, "even commercially"
 *   UN Population Div.    its reports' copyright pages: CC BY 3.0 IGO
 *   UNESCO Statistics     databrowser.uis.unesco.org/terms-and-conditions: CC BY-SA 4.0
 *   Transparency Intl.    its copyright page: the index and datasets are CC BY 4.0
 *   ILO                   ilo.org/rights-and-permissions: data since 3 May 2023, CC BY 4.0
 *   OECD                  its terms: data for any purpose, "even for commercial use", with credit
 *   US federal agencies   works of the government, in the public domain
 *
 * A publisher not named here has no licence as far as this goes, and its
 * figures are not shown where this is asked. Left out on purpose:
 *
 *   SIPRI                 sites that earn from adverts must pay for a licence
 *   UNODC's own portal    under the UN's general terms, for non-commercial use
 *   IMF                   asks to be written to before commercial reuse
 *   World Prison Brief, the Pacific Community, the Asian Development Bank and
 *   Taiwan's statistics office: no licence found that says so plainly
 *
 * Add one only after reading its terms.
 */
export interface Licence {
  /** The publisher, in a word or two. */
  by: string;
  /** The licence's name, as its publisher gives it. */
  name: string;
  /** The licence itself. */
  url?: string;
}

const BY4 = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
const BYSA4 = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" };
const IGO = { name: "CC BY 3.0 IGO", url: "https://creativecommons.org/licenses/by/3.0/igo/" };
const US = { name: "US public domain", url: "https://www.usa.gov/government-copyright" };

/** By how the site writes each publisher's name at the head of a source. The first that fits is the one. */
const OPEN: [RegExp, Licence][] = [
  [/^UNHCR, via the World Bank/, { by: "UNHCR, World Bank", ...BY4 }],
  [/^FAO land use, via World Bank/, { by: "FAO, World Bank", ...BY4 }],
  [/^World Bank —/, { by: "World Bank", ...BY4 }],
  [/^V-Dem Institute/, { by: "V-Dem Institute", ...BYSA4 }],
  [/^Uppsala Conflict Data Program/, { by: "Uppsala University, UCDP", ...BY4 }],
  [/^UNDP —/, { by: "UNDP", ...IGO }],
  [/^UN — World (Population|Urbanization) Prospects/, { by: "UN Population Division", ...IGO }],
  [/^UNESCO Institute for Statistics/, { by: "UNESCO", ...BYSA4 }],
  [/^Transparency International/, { by: "Transparency International", ...BY4 }],
  [/^(ILO —|ILOSTAT)/, { by: "ILO", ...BY4 }],
  [/^OECD —/, { by: "OECD", name: "Free to reuse, with credit", url: "https://www.oecd.org/en/about/terms-conditions.html" }],
  [/^US Census Bureau/, { by: "US Census Bureau", ...US }],
  [/^US BEA/, { by: "US Bureau of Economic Analysis", ...US }],
  [/^US BLS/, { by: "US Bureau of Labor Statistics", ...US }],
  [/^US BJS/, { by: "US Bureau of Justice Statistics", ...US }],
  [/^US EIA/, { by: "US Energy Information Administration", ...US }],
  [/^US Department of Labor/, { by: "US Department of Labor", ...US }],
  [/^NCES/, { by: "US National Center for Education Statistics", ...US }],
  [/^CDC/, { by: "US CDC", ...US }],
  [/^CIA World Factbook/, { by: "CIA World Factbook", ...US }],
  [/^Wikidata \(CC0\)/, { by: "Wikidata", name: "CC0", url: "https://creativecommons.org/publicdomain/zero/1.0/" }],
];

/** A state's own tax rate, from its law or the office that collects it: what the law says is nobody's to license. */
const STATE_LAW = / — (income tax rates|sales tax rate)$/;

/** The licence a source's figures are given under; null where none that lets this site use them is known. */
export function licenceOf(s: { label: string }): Licence | null {
  const found = OPEN.find(([name]) => name.test(s.label))?.[1];
  if (found) return found;
  return STATE_LAW.test(s.label) ? { by: s.label.replace(STATE_LAW, ""), name: "State law, public record" } : null;
}
