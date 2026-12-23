/** The colours a US state's face card and its window share: each Census region's chip and each party's. */
import { TONE } from "./chipTone";

/** Each Census region's chip, as each continent has its own on the Countries page's cards. */
export const REGION_TONE: Record<string, string> = { West: TONE.blue, South: TONE.amber, Northeast: TONE.violet, Midwest: TONE.emerald };

export const partyColor = {
  Democrat: TONE.blue,
  Republican: TONE.red,
  Independent: TONE.violet,
};
