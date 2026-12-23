/** Names that take "the" in a sentence: "the United States", "the Netherlands", "the Cayman Islands" - and "France". */
const WITH_THE = /^(United |Democratic Republic|Republic of|Isle of|US |British (Virgin|Indian))|(Islands|Netherlands|Philippines|Bahamas|Maldives|Comoros|Gambia|Republic|Territories|Territory)$/;
/** A country's name as it reads in a sentence. */
export const inSentence = (name: string) => (WITH_THE.test(name) && !/^the /i.test(name) ? `the ${name}` : name);
