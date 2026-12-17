/**
 * Each state's top personal income tax rate and its state sales tax rate,
 * taken one by one from the state's own revenue department or its laws and
 * checked on 17 December 2026. build-states.cjs reads this file.
 *
 * These replace the Tax Foundation's tables: their licence (CC BY-NC) does not
 * allow use on a site with paid memberships and advertising. The Tax
 * Foundation's "combined" sales rate also added a population-weighted average
 * of local rates that the foundation works out itself; no state publishes that
 * figure, so it is not here.
 *
 * income  The highest rate in the state's personal income tax schedule for
 *         the year given. A surtax that applies to all income above a set
 *         amount is included and named in the note (California, Massachusetts).
 * sales   The state's own sales tax rate, as the state's department or law
 *         gives it. Taxes that cities, counties and districts add, which vary
 *         from place to place, are not included; a note says where every place
 *         adds the same amount.
 *
 * Each entry: v (percent), y (year it applies to), by (who publishes the
 * source), src (the page or document), says (a short passage from it, as
 * read on the day of the check), and a note where the figure needs one.
 *
 * Rates change by law, usually from 1 January. To check every passage is
 * still on its page before a rebuild:   node state-tax-rates.cjs --check
 * Some sites refuse scripted requests; those are reported as not fetched and
 * need opening in a browser.
 */
const CHECKED = "17 December 2026";

const income = {
  AL: { v: 5, y: "2026", by: "Alabama Department of Revenue", src: "https://www.revenue.alabama.gov/faqs/what-is-alabamas-individual-income-tax-rate/", says: "5% All taxable income over $3,000" },
  AK: { v: 0, y: "2026", by: "Alaska Legislature", src: "https://www.akleg.gov/basis/get_documents.asp?session=30&docid=17151", says: "Personal income tax repealed in 1980", note: "No state income tax" },
  AZ: { v: 2.5, y: "2026", by: "Arizona Department of Revenue", src: "https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2026_140iES.pdf", says: "For tax year 2026 estimated tax payments, the tax rate for estimating your tax liability is 2.5%" },
  AR: { v: 3.7, y: "2026", by: "Arkansas House of Representatives", src: "https://www.arkansashouse.org/news/post/35262/tax-cuts-passed-in-special-session", says: "lowers the top individual income tax rate to 3.7% beginning January 1, 2026" },
  CA: { v: 13.3, y: "2026", by: "California Franchise Tax Board", src: "https://www.ftb.ca.gov/forms/2026/2026-540-es-instructions.html", says: "Behavioral Health Services Tax ... taxable income ... more than $1,000,000 ... Tax rate - 1%", note: "Top bracket 12.3%, plus a 1% tax on taxable income over $1 million" },
  CO: { v: 4.4, y: "2025", by: "Colorado Department of Revenue", src: "https://tax.colorado.gov/sites/default/files/documents/Individual_Income_Tax_Guide_January_2026.pdf", says: "2024 4.25% ... 2025 4.4%", note: "The latest year the state lists; it was 4.25% for 2024" },
  CT: { v: 6.99, y: "2026", by: "Connecticut Department of Revenue Services", src: "https://portal.ct.gov/-/media/drs/publications/pubsip/2026/ip-2026-7.pdf", says: "$31,250 plus 6.99% of the excess over $500,000" },
  DE: { v: 6.6, y: "2026", by: "Delaware Division of Revenue", src: "https://revenue.delaware.gov/frequently-asked-questions/personal-income-tax-faqs/", says: "6.60% for income of $60,000 or over" },
  FL: { v: 0, y: "2026", by: "Florida Constitution, Art. VII §5", src: "http://www.leg.state.fl.us/statutes/index.cfm?submenu=3", says: "No tax upon estates or inheritances or upon the income of natural persons who are residents or citizens of the state shall be levied by the state", note: "No state income tax" },
  GA: { v: 4.99, y: "2026", by: "Georgia Department of Revenue", src: "https://dor.georgia.gov/taxes/important-tax-updates", says: "The Georgia income tax rate has been reduced to a flat rate of 4.99%" },
  HI: { v: 11, y: "2026", by: "Hawaii Revised Statutes §235-51", src: "https://www.capitol.hawaii.gov/hrscurrent/Vol04_Ch0201-0257/HRS0235/HRS_0235-0051.htm", says: "plus 11.00% of excess over $400,000" },
  ID: { v: 5.3, y: "2026", by: "Idaho Code §63-3024", src: "https://legislature.idaho.gov/statutesrules/idstat/Title63/T63CH30/SECT63-3024/", says: "at the rate of five and three-tenths percent (5.3%) of taxable income" },
  IL: { v: 4.95, y: "2026", by: "Illinois Department of Revenue", src: "https://tax.illinois.gov/research/taxrates/income.html", says: "Individual Income Tax Effective July 1, 2017: 4.95 percent of net income" },
  IN: { v: 2.95, y: "2026", by: "Indiana Department of Revenue", src: "https://www.in.gov/dor/resources/tax-rates-and-reports/rates-fees-and-penalties/", says: "The Indiana Individual adjusted gross income tax rate for 2026 is 2.95%" },
  IA: { v: 3.8, y: "2026", by: "Iowa Department of Revenue", src: "https://revenue.iowa.gov/press-release/2025-10-21/idr-announces-2026-individual-income-tax-and-interest-rates", says: "Iowa law provides for a flat tax rate of 3.8 percent" },
  KS: { v: 5.58, y: "2026", by: "Kansas Statutes 79-32,110", src: "https://www.ksrevisor.gov/statutes/chapters/ch79/079_032_0110.html", says: "$2,392 plus 5.58% of excess over $46,000" },
  KY: { v: 3.5, y: "2026", by: "Kentucky Department of Revenue", src: "https://revenue.ky.gov/Forms/2026%20Withholding%20Formula.pdf", says: "2026 Kentucky Tax Rate: 3.5%" },
  LA: { v: 3, y: "2026", by: "Louisiana Department of Revenue", src: "https://revenue.louisiana.gov/individuals/general-resources/individual-income-tax/", says: "Tax Years (2025 and after) ... $50,001 and over ... 3%" },
  ME: { v: 7.15, y: "2026", by: "Maine Revenue Services", src: "https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/26_wh_tab_instr.pdf", says: "$64,850 or more $4,117 plus 7.15% of excess over $64,850" },
  MD: { v: 6.5, y: "2026", by: "Comptroller of Maryland", src: "https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf", says: "plus 6.50% of the excess over $1,000,000" },
  MA: { v: 9, y: "2026", by: "Massachusetts Department of Revenue", src: "https://www.mass.gov/info-details/tax-rates", says: "5.00% Tax year 2026: For income exceeding $1,107,750, there is an additional surtax of 4%", note: "5%, plus a 4% surtax on income over $1,107,750" },
  MI: { v: 4.25, y: "2026", by: "Michigan Department of Treasury", src: "https://www.michigan.gov/treasury/news/2026/04/15/state-individual-income-tax-rate-for-2026-tax-year-determined", says: "the individual income tax rate for the 2026 tax year will remain at 4.25%" },
  MN: { v: 9.85, y: "2026", by: "Minnesota Department of Revenue", src: "https://www.revenue.state.mn.us/minnesota-income-tax-rates-and-brackets", says: "Income Tax Rates for 2026 ... 9.85%" },
  MS: { v: 4, y: "2026", by: "Mississippi Department of Revenue", src: "https://www.dor.ms.gov/general-information", says: "Tax Year 2026 Excess of $10,000 of Taxable Income is taxed @ 4%" },
  MO: { v: 4.7, y: "2026", by: "Missouri Department of Revenue", src: "https://dor.mo.gov/personal/whatsnew/index.php", says: "Over $9,436 $263 plus 4.70% of excess over $9,436" },
  MT: { v: 5.65, y: "2026", by: "Montana Department of Revenue", src: "https://revenue.mt.gov/news/recent-news/HB-337", says: "Tax Year 2026 - Montana Individual Income Tax Rates ... 5.65% on taxable income" },
  NE: { v: 4.55, y: "2026", by: "Nebraska Department of Revenue", src: "https://revenue.nebraska.gov/sites/default/files/doc/research/chronology/4-607table1.pdf", says: "Jan. 1, 2026 7 2.46% 3.51% 4.55% 4.55%" },
  NV: { v: 0, y: "2026", by: "Nevada Constitution, Art. 10 §1", src: "https://www.leg.state.nv.us/const/nvconst.html", says: "No income tax shall be levied upon the wages or personal income of natural persons", note: "No state income tax" },
  NH: { v: 0, y: "2026", by: "New Hampshire Department of Revenue Administration", src: "https://www.revenue.nh.gov/taxes-glance/interest-dividends-tax", says: "The State of New Hampshire does not have an income tax on an individual's reported W-2 wages", note: "No tax on wages; the tax on interest and dividends ended after 2024" },
  NJ: { v: 10.75, y: "2026", by: "New Jersey Division of Taxation", src: "https://www.nj.gov/treasury/taxation/git2020taxrate.shtml", says: "Effective January 1, 2020, the tax rate on that income bracket increases from 8.97% to 10.75%" },
  NM: { v: 5.9, y: "2026", by: "New Mexico Taxation and Revenue Department", src: "https://www.nmlegis.gov/Sessions/26%20Regular/AgencyAnalysis/SB0060_333.pdf", says: "HB252 amended the PIT brackets ... effective from tax year 2025 forward ... Over $210,000 5.9%" },
  NY: { v: 10.9, y: "2026", by: "New York State Department of Taxation and Finance", src: "https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf", says: "Multiply line 1 by 10.9%" },
  NC: { v: 3.99, y: "2026", by: "North Carolina General Statutes §105-153.7", src: "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_105/GS_105-153.7.html", says: "In 2026 3.99%" },
  ND: { v: 2.5, y: "2026", by: "North Dakota Office of State Tax Commissioner", src: "https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2026-iit/2026-income-tax-withholding-rates-booklet.pdf", says: "plus 2.50%" },
  OH: { v: 2.75, y: "2026", by: "Ohio Revised Code §5747.02", src: "https://codes.ohio.gov/ohio-revised-code/section-5747.02", says: "For taxable years beginning in 2026 and thereafter, $332.00 plus 2.75% of the amount in excess of $26,050", note: "On income other than business income; taxable business income is taxed at 3%" },
  OK: { v: 4.5, y: "2026", by: "Oklahoma Tax Commission", src: "https://www.oklahoma.gov/content/dam/ok/en/tax/documents/resources/publications/businesses/withholding-tables/WHTables-2026.pdf", says: "plus 4.5% of the net amount of the wage payment" },
  OR: { v: 9.9, y: "2026", by: "Oregon Revised Statutes §316.037", src: "https://www.oregonlegislature.gov/bills_laws/ors/ors316.html", says: "Over $125,000 $10,798 plus 9.9% of the excess over $125,000" },
  PA: { v: 3.07, y: "2026", by: "Pennsylvania Department of Revenue", src: "https://www.revenue.pa.gov/TaxTypes/PIT/Pages/default.aspx", says: "Pennsylvania personal income tax is levied at the rate of 3.07 percent" },
  RI: { v: 5.99, y: "2026", by: "Rhode Island Division of Taxation", src: "https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-11/ADV_2025_22_Inflation_Adjustments.pdf", says: "5.99% ... Uniform tax rate schedule for Tax Year 2026" },
  SC: { v: 5.21, y: "2026", by: "South Carolina Department of Revenue", src: "https://dor.sc.gov/tax/individual-income/", says: "For tax year 2026 ... The tax rate for income from $30,000 and above is 5.21%, minus $966" },
  SD: { v: 0, y: "2026", by: "South Dakota Department of Revenue", src: "https://dor.sd.gov/individuals/taxes/", says: "South Dakota is one of seven states that does not impose a state income tax", note: "No state income tax" },
  TN: { v: 0, y: "2026", by: "Tennessee Department of Revenue", src: "https://www.tn.gov/revenue/taxes/hall-income-tax.html", says: "The Hall Income tax was repealed for tax periods that begin on January 1, 2021, or later", note: "No tax on wages; the tax on interest and dividends ended in 2021" },
  TX: { v: 0, y: "2026", by: "Texas Constitution, Art. 8 §24-a", src: "https://tcss.legis.texas.gov/resources/CN/pdf/CN.8.pdf", says: "The legislature may not impose a tax on the net incomes of individuals", note: "No state income tax" },
  UT: { v: 4.45, y: "2026", by: "Utah Code §59-10-104", src: "https://le.utah.gov/xcode/Title59/Chapter10/C59-10-S104_2026050620260506.pdf", says: "the resident individual's state taxable income for that taxable year; and (b) 4.45%" },
  VT: { v: 8.75, y: "2026", by: "Vermont Department of Taxes", src: "https://tax.vermont.gov/sites/tax/files/documents/GB-1210-2026.pdf", says: "8.75%" },
  VA: { v: 5.75, y: "2026", by: "Code of Virginia §58.1-320", src: "https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-320/", says: "Five and three-quarters percent on income in excess of $17,000 for taxable years beginning on and after January 1, 1990" },
  WA: { v: 0, y: "2026", by: "Washington Department of Revenue", src: "https://dor.wa.gov/taxes-rates/income-tax", says: "Washington does not currently have an individual income tax", note: "No tax on wage income; capital gains only. A 9.9% income tax for incomes over $1 million starts in 2028" },
  WV: { v: 4.58, y: "2026", by: "West Virginia Tax Division", src: "https://tax.wv.gov/Individuals/Pages/PersonalIncomeTaxReductionBill.aspx", says: "plus 4.58% of excess over $60,000" },
  WI: { v: 7.65, y: "2026", by: "Wisconsin Department of Revenue", src: "https://www.revenue.wi.gov/Pages/FAQS/pcs-taxrates.aspx", says: "Wisconsin individual income tax rates vary from 3.50% to 7.65%" },
  WY: { v: 0, y: "2026", by: "Wyoming Legislative Service Office", src: "https://wyoleg.gov/InterimCommittee/2025/03-202506032-01WyomingtaxstructureratesandcollectionsJune32025.pdf", says: "Individual Income Tax 0%", note: "No state income tax" },
};

const sales = {
  AL: { v: 4, y: "2026", by: "Alabama Department of Revenue", src: "https://www.revenue.alabama.gov/sales-use/state-sales-use-tax-rates/", says: "Sales and Use Tax Rates ... General: 4%" },
  AK: { v: 0, y: "2026", by: "Alaska Division of Community and Regional Affairs", src: "https://www.commerce.alaska.gov/web/dcra/LocalGovernmentResourceDesk/TaxationAssessment/SalesTax.aspx", says: "At present, the State of Alaska does not levy a sales tax", note: "No state sales tax; some cities and boroughs levy their own" },
  AZ: { v: 5.6, y: "2026", by: "Arizona Department of Revenue", src: "https://azdor.gov/individuals/income-tax-filing-assistance/understanding-use-tax", says: "the state transaction privilege tax (TPT) rate (sometimes referred to as sales tax), currently at 5.6 percent", note: "Transaction privilege tax, often called sales tax" },
  AR: { v: 6.5, y: "2026", by: "Arkansas Department of Finance and Administration", src: "https://dfa.arkansas.gov/excise-tax/sales-and-use-tax/special-event-sales-tax-info", says: "The current state sales tax rate is 6.5%" },
  CA: { v: 7.25, y: "2026", by: "California Department of Tax and Fee Administration", src: "https://www.cdtfa.ca.gov/taxes-and-fees/sales-use-tax-rates.htm", says: "The statewide tax rate is 7.25%", note: "Statewide rate: 6% for the state and 1.25% for local government, charged everywhere" },
  CO: { v: 2.9, y: "2026", by: "Colorado Department of Revenue", src: "https://tax.colorado.gov/sites/default/files/documents/Sales_Tax_Guide_May_2026.pdf", says: "Colorado state sales tax is imposed at a rate of 2.9%" },
  CT: { v: 6.35, y: "2026", by: "Connecticut Department of Revenue Services", src: "https://portal.ct.gov/drs/sales-tax/tax-information", says: "While the general sales and use tax rate is 6.35%" },
  DE: { v: 0, y: "2026", by: "Delaware Division of Revenue", src: "https://revenue.delaware.gov/business-tax-forms/doing-business-in-delaware/", says: "Delaware does not have a state or local sales tax", note: "No sales tax; sellers pay a gross receipts tax instead" },
  FL: { v: 6, y: "2026", by: "Florida Department of Revenue", src: "https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx", says: "Florida's general state sales tax rate is 6%" },
  GA: { v: 4, y: "2026", by: "Georgia Department of Revenue", src: "https://dor.georgia.gov/taxes/business-taxes/sales-use-tax/tax-rates", says: "state sales tax at the statewide rate of 4%" },
  HI: { v: 4, y: "2026", by: "Hawaii Department of Taxation", src: "https://tax.hawaii.gov/geninfo/get/", says: "and 4% for all others", note: "General excise tax; 4% is the rate on most sales" },
  ID: { v: 6, y: "2026", by: "Idaho Code §63-3619", src: "https://legislature.idaho.gov/statutesrules/idstat/Title63/T63CH36/SECT63-3619/", says: "at the rate of six percent (6%) of the sales price of all retail sales" },
  IL: { v: 6.25, y: "2026", by: "Illinois Department of Revenue", src: "https://tax.illinois.gov/research/taxinformation/sales/rot/pio-101.html", says: "The rate for general merchandise is 6.25% (high rate)" },
  IN: { v: 7, y: "2026", by: "Indiana Department of Revenue", src: "https://www.in.gov/dor/i-am-a/business-corp/county-tax-information/", says: "The sales tax for the entire State of Indiana is 7%" },
  IA: { v: 6, y: "2026", by: "Iowa Code §423.2", src: "https://www.legis.iowa.gov/docs/code/423.2.pdf", says: "There is imposed a tax of six percent upon the sales price of all sales of tangible personal property" },
  KS: { v: 6.5, y: "2026", by: "Kansas Statutes 79-3603", src: "https://www.ksrevisor.gov/statutes/chapters/ch79/079_036_0003.html", says: "there shall be collected and paid a tax at the rate of 6.5%" },
  KY: { v: 6, y: "2026", by: "Kentucky Department of Revenue", src: "https://revenue.ky.gov/Business/Sales-Use-Tax/Pages/default.aspx", says: "Kentucky Sales and Use Tax is imposed at the rate of 6 percent" },
  LA: { v: 5, y: "2026", by: "Louisiana Department of Revenue", src: "https://revenue.louisiana.gov/tax-education-and-faqs/faqs/sales-tax/what-is-the-sales-tax-rate-in-louisiana/", says: "Rate as of January 1, 2025 Sales Tax ; 5.00%" },
  ME: { v: 5.5, y: "2026", by: "Maine Revised Statutes, Title 36 §1811", src: "https://legislature.maine.gov/statutes/36/title36sec1811.html", says: "For sales occurring on or after October 1, 2019, the rate of tax is 5.5%" },
  MD: { v: 6, y: "2026", by: "Comptroller of Maryland", src: "https://www.marylandcomptroller.gov/legal-library/btt-8-jan-31-2022.html", says: "The Maryland sales and use tax rate is 6% on taxable sales" },
  MA: { v: 6.25, y: "2026", by: "Massachusetts Department of Revenue", src: "https://www.mass.gov/info-details/tax-rates", says: "Sales and use tax ... 6.25%" },
  MI: { v: 6, y: "2026", by: "Michigan Department of Treasury", src: "https://www.michigan.gov/taxes/business-taxes/sales-use-tax", says: "are required to remit a 6% sales tax on the total price of their taxable retail sales" },
  MN: { v: 6.875, y: "2026", by: "Minnesota Department of Revenue", src: "https://www.revenue.state.mn.us/guide/taxes-and-rates", says: "combine the state general tax rate (6.875%) and all applicable local tax rates" },
  MS: { v: 7, y: "2026", by: "Mississippi Department of Revenue", src: "https://www.dor.ms.gov/business/sales-tax-rates", says: "subject to sales tax equal to 7% of the gross proceeds of the retail sales" },
  MO: { v: 4.225, y: "2026", by: "Missouri Department of Revenue", src: "https://dor.mo.gov/taxation/business/tax-types/sales-use/", says: "The state sales tax rate is 4.225%" },
  MT: { v: 0, y: "2026", by: "Montana Department of Revenue", src: "https://revenue.mt.gov/taxes/general-sales-tax", says: "Montana does not have a general-use sales tax", note: "No general sales tax" },
  NE: { v: 5.5, y: "2026", by: "Nebraska Department of Revenue", src: "https://revenue.nebraska.gov/sites/default/files/doc/research/chronology/4-607table1.pdf", says: "Jan. 1, 2026 ... 4.55% 5.5%" },
  NV: { v: 6.85, y: "2026", by: "Nevada Department of Taxation", src: "https://tax.nv.gov/tax-types/sales-use-tax/", says: "The base state sales tax rate in Nevada is 6.85%" },
  NH: { v: 0, y: "2026", by: "New Hampshire Department of Revenue Administration", src: "https://www.revenue.nh.gov/faq/does-new-hampshire-have-sales-tax", says: "No, there is no general sales tax on goods purchased in New Hampshire", note: "No general sales tax" },
  NJ: { v: 6.625, y: "2026", by: "New Jersey Division of Taxation", src: "https://www.nj.gov/treasury/taxation/salestax.shtml", says: "Sales Tax is to be charged at the rate of 6.625% on January 1, 2018" },
  NM: { v: 4.875, y: "2026", by: "New Mexico Taxation and Revenue Department", src: "https://www.tax.newmexico.gov/governments/municipal-county-governments/local-option-taxes/", says: "Generally speaking, the state rate of 4.875% is the base", note: "Gross receipts tax, state rate" },
  NY: { v: 4, y: "2026", by: "New York State Department of Taxation and Finance", src: "https://www.tax.ny.gov/bus/st/rates.htm", says: "the state rate (currently 4%) plus any local tax rate" },
  NC: { v: 4.75, y: "2026", by: "North Carolina General Statutes §105-164.4", src: "https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_105/GS_105-164.4.html", says: "The general rate of tax is four and three-quarters percent (4.75%)" },
  ND: { v: 5, y: "2026", by: "North Dakota Office of State Tax Commissioner", src: "https://www.tax.nd.gov/business/sales-and-use-tax", says: "The North Dakota sales tax rate is 5% for most retail sales" },
  OH: { v: 5.75, y: "2026", by: "Ohio Revised Code §5739.02", src: "https://codes.ohio.gov/ohio-revised-code/section-5739.02", says: "The rate of the tax shall be five and three-fourths per cent" },
  OK: { v: 4.5, y: "2026", by: "Oklahoma Statutes, 68 O.S. §1354", src: "https://www.oscn.net/applications/oscn/DeliverDocument.asp?CiteID=440447", says: "an excise tax of four and one-half percent (4.5%) of the gross receipts" },
  OR: { v: 0, y: "2026", by: "Oregon Department of Revenue", src: "https://www.oregon.gov/dor/programs/businesses/pages/sales-tax.aspx", says: "Oregon doesn't have a general sales or use/transaction tax", note: "No general sales tax" },
  PA: { v: 6, y: "2026", by: "Pennsylvania Department of Revenue", src: "https://www.revenue.pa.gov/TaxTypes/SUT/Pages/default.aspx", says: "The Pennsylvania sales tax rate is 6 percent" },
  RI: { v: 7, y: "2026", by: "Rhode Island General Laws §44-18-18", src: "http://webserver.rilegislature.gov/Statutes/TITLE44/44-18/44-18-18.htm", says: "for the period commencing July 1, 1990, the tax rate is seven percent (7%)" },
  SC: { v: 6, y: "2026", by: "South Carolina Department of Revenue", src: "https://dor.sc.gov/tax/sales", says: "The statewide Sales & Use Tax rate is 6%" },
  SD: { v: 4.2, y: "2026", by: "South Dakota Department of Revenue", src: "https://dor.sd.gov/businesses/taxes/sales-use-tax/", says: "The state sales and use tax rate is 4.2%" },
  TN: { v: 7, y: "2026", by: "Tennessee Department of Revenue", src: "https://www.tn.gov/revenue/taxes/sales-and-use-tax.html", says: "The general state tax rate is 7%" },
  TX: { v: 6.25, y: "2026", by: "Texas Comptroller of Public Accounts", src: "https://comptroller.texas.gov/taxes/sales/", says: "Texas imposes a 6.25 percent state sales and use tax" },
  UT: { v: 4.85, y: "2026", by: "Utah State Tax Commission", src: "https://files.tax.utah.gov/tax/salestax/rate/26q4combined.pdf", says: "ST = State Sales & Use Tax ... 4.85%", note: "Every place also adds a 1% local and 0.25% county tax" },
  VT: { v: 6, y: "2026", by: "Vermont Department of Taxes", src: "https://tax.vermont.gov/business/sales-and-use-tax", says: "The sales tax rate is 6%" },
  VA: { v: 4.3, y: "2026", by: "Code of Virginia §58.1-603", src: "https://law.lis.virginia.gov/vacode/title58.1/chapter6/section58.1-603/", says: "in the amount of 4.3 percent", note: "Every city and county adds 1%, making 5.3%; some regions add more, up to 7%" },
  WA: { v: 6.5, y: "2026", by: "Revised Code of Washington 82.08.020", src: "https://app.leg.wa.gov/RCW/default.aspx?cite=82.08.020", says: "a tax equal to six and five-tenths percent of the selling price on each retail sale" },
  WV: { v: 6, y: "2026", by: "West Virginia Code §11-15-3", src: "https://code.wvlegislature.gov/11-15-3/", says: "shall be at the rate of six cents on the dollar of sales or services" },
  WI: { v: 5, y: "2026", by: "Wisconsin Statutes §77.52", src: "https://docs.legis.wisconsin.gov/statutes/statutes/77/iii/52", says: "a tax is imposed upon all retailers at the rate of 5 percent of the sales price" },
  WY: { v: 4, y: "2026", by: "Wyoming Statutes §39-15-104", src: "https://wyoleg.gov/statutes/compress/title39.pdf", says: "as if the tax rate under subsection (a) of this section was increased from three percent (3%) to four percent (4%)" },
};

/** A rate as stateIndicators.ts holds it: { v, y, note? }. */
const figure = (e) => ({ v: e.v, y: e.y, ...(e.note ? { note: e.note } : {}) });

/**
 * The STATE_TAX_SOURCES block of stateIndicators.ts: each state's own source
 * for each rate. `states` is a list of { id, abbreviation }.
 */
const sourcesTs = (states) => {
  const link = (e, what) => `{ label: ${JSON.stringify(`${e.by} — ${what}`)}, url: ${JSON.stringify(e.src)} }`;
  const rows = states.map((s) => {
    const i = income[s.abbreviation];
    const t = sales[s.abbreviation];
    if (!i || !t) throw new Error(`state-tax-rates.cjs: no rates for ${s.abbreviation}`);
    return `  ${s.id}: { income: ${link(i, "income tax rates")}, sales: ${link(t, "sales tax rate")} },`;
  });
  return `/**
 * Where each state's two tax rates come from: its own revenue department or
 * its laws, checked one by one on ${CHECKED} (state-tax-rates.cjs).
 */
export const STATE_TAX_SOURCES: Record<string, { income: { label: string; url: string }; sales: { label: string; url: string } }> = {
${rows.join("\n")}
};
`;
};

module.exports = { CHECKED, income, sales, figure, sourcesTs };

// node state-tax-rates.cjs --check: fetch every source and look for its passage.
if (require.main === module && process.argv.includes("--check")) {
  const { execFileSync } = require("child_process");
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  // Letters, digits and the signs a rate is written with; everything else,
  // markup and entities included, is dropped before comparing.
  const squash = (s) =>
    s
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#?\w+;/g, " ")
      .toLowerCase()
      .replace(/[^a-z0-9%$.]/g, "");
  const pages = new Map();
  const read = (url) => {
    if (pages.has(url)) return pages.get(url);
    let body = null;
    try {
      const f = path.join(os.tmpdir(), "state-tax-check");
      const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
      const code = Number(execFileSync("curl", ["-sL", "--compressed", "--max-time", "120", "-A", ua, "-o", f, "-w", "%{http_code}", url]).toString());
      if (code < 400) {
        const raw = fs.readFileSync(f);
        body = raw.slice(0, 5).toString() === "%PDF-" ? execFileSync("pdftotext", ["-layout", f, "-"], { stdio: ["ignore", "pipe", "ignore"] }).toString() : raw.toString();
      }
    } catch {
      body = null;
    }
    pages.set(url, body === null ? null : squash(body));
    return pages.get(url);
  };
  for (const [kind, table] of [["income", income], ["sales", sales]]) {
    for (const [st, e] of Object.entries(table)) {
      const page = read(e.src);
      const parts = e.says.split(" ... ").map(squash);
      const status = page === null ? "NOT FETCHED" : parts.every((p) => page.includes(p)) ? "ok" : "PASSAGE NOT FOUND";
      if (status !== "ok") console.log(`${st} ${kind} ${e.v}%: ${status}  ${e.src}`);
    }
  }
  console.log("checked " + (Object.keys(income).length + Object.keys(sales).length) + " figures");
}
