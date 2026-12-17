/**
 * Who runs the site, and the ages its terms set - its operator's own answers, in the one place the Terms & Policies page and
 * the forms that create an account read them from.
 */
export const OPERATOR = { name: "Julian A. Young", place: "Maryland, United States", email: "commonsphere1@gmail.com" };

/** The youngest a person may be to have an account: under 13, US law (COPPA) asks for a parent's verifiable consent. */
export const MIN_ACCOUNT_AGE = 13;

/** The youngest a person may be to buy a membership. */
export const MIN_BUYER_AGE = 18;

/** What a form says when the box is not ticked. */
export const AGE_PROBLEM = `An account is for people aged ${MIN_ACCOUNT_AGE} or over. Tick the box to confirm that you are.`;

/** What a form says when the terms are not agreed to. */
export const TERMS_PROBLEM = "Tick the box to agree to the Terms of Use.";
