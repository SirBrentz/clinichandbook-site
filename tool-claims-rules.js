// Claims checker rules. Editors: add or change rules here.
//
// Each rule:
//   id        short unique name
//   family    the group shown on the flag
//   match     list of phrases, written as regular expressions (case is ignored).
//             Each phrase must start and end on a whole word: "cure" will not match "manicure".
//   when      optional. The rule runs only if the whole text also matches this.
//   unless    optional. The rule does not run if the whole text matches this.
//   negatable true when "not", "never", "no" and the like just before the phrase make it safe
//             ("not FDA-approved", "we do not guarantee results").
//   why       one plain sentence. It must restate a line that is already on the linked page.
//   links     [label, path] pairs to the pages that hold the sourced line.
//   more      optional extra links that show only when the text matches `when`.
//   ctx       true to add the related pages that fit the text (see CONTEXT at the end): a weight-loss text gets the
//             compounded GLP-1 guide and the Wegovy and Zepbound sheets, a toxin or filler text gets those pages.
//
// Earlier rules win when two rules match the same words, so put the specific ones first.

const ADS = ["Advertising health claims", "/guides/health-advertising/"];
const FDA = ["Toxins and fillers: what FDA has approved", "/guides/fda-injectables-status/"];
const GLP = ["Compounded semaglutide and tirzepatide", "/guides/compounded-glp1/"];
const IV = ["IV therapy: what FDA and the FTC have said", "/guides/iv-therapy/"];
const PHOTOS = ["Patient photos and HIPAA authorization", "/training/patient-photos-and-authorization/"];
const sheet = (slug, label) => [label, `/training/${slug}/`];
const term = (slug, label) => [label, `/glossary/${slug}/`];

const APPROVED = ["fda[- ]?(approved|cleared|certified|registered)", "approved by (the )?fda", "cleared by (the )?fda", "fda approval"];
const GLP_BRANDS = "(ozempic|wegovy|mounjaro|zepbound|saxenda)";
const APPROVED_BRANDS = "(ozempic|wegovy|mounjaro|zepbound|saxenda|rybelsus)";
// Wording that presents a drug as a brand, used by the sentence rule below. SENTENCE stays inside one sentence.
const BRAND_WORDS = "(compound(ed|ing)?|generic|our (own )?(semaglutide|tirzepatide|liraglutide|glp[- ]?1s?|formula|version|blend|shots?|injections?|medication|medicine)|same (results? |effects? |benefits? )?as)";
const SENTENCE = "[^.!?\\n]{0,80}?";

export default [
  // FDA status
  {
    id: "fda-compounded", family: "FDA status", match: APPROVED, negatable: true,
    when: "compound\\w*|semaglutide|tirzepatide|glp[- ]?1",
    why: "Compounded drugs are not FDA-approved. FDA does not review them for safety, effectiveness or quality.",
    links: [GLP, term("compounding-503a", "503A compounding")],
  },
  {
    id: "fda-device", family: "FDA status", match: APPROVED, negatable: true,
    when: "fillers?|lasers?|devices?|microneedl\\w*|\\bipl\\b",
    why: "FDA approved fillers for specific uses, and regulates lasers as medical devices. Check that the claim names the product and a use FDA approved.",
    links: [FDA, term("dermal-fillers", "Dermal fillers"), term("medical-lasers", "Medical lasers")],
  },
  {
    id: "fda-general", family: "FDA status", match: APPROVED, negatable: true,
    why: "FDA approval belongs to a product, for the uses on its label. Check that the claim names the right product and use.",
    links: [FDA, term("off-label-use", "Off-label use")],
  },
  {
    id: "filler-body", family: "FDA status",
    match: ["(butt|buttocks?|bbl|breast|body|hip)\\s+fillers?", "fillers?\\s+(for|in|to)\\s+(the\\s+|your\\s+)?(butt|buttocks?|breasts?|body|hips?)", "non[- ]surgical bbl", "liquid bbl"],
    why: "FDA has not approved fillers for body contouring and enhancement, and recommends against that use.",
    links: [FDA],
  },
  {
    id: "needle-free-filler", family: "FDA status",
    match: ["hyaluron(ic)?[- ]pens?", "needle[- ]?free (lip )?fill(er|ers|ing)", "no[- ]needle (lip )?fillers?", "needleless (lip )?fillers?"],
    why: "FDA has not approved needle-free devices to inject fillers.",
    links: [FDA],
  },
  {
    id: "kybella-area", family: "Label limits", when: "kybella|deoxycholic",
    match: ["jowls?", "stomach", "belly", "abdomen", "upper arms", "arm fat", "thighs?", "bra fat", "love handles", "back fat"],
    why: "The Kybella label says it is not approved for fat outside the area under the chin.",
    links: [sheet("kybella", "Kybella sheet")],
  },

  // Compounded drugs presented as brands
  {
    id: "glp-equivalent", family: "Compounded drugs", negatable: true,
    match: [`generic ${GLP_BRANDS}`, `(same|identical|equivalent) (as|to) ${GLP_BRANDS}`, `${GLP_BRANDS}[- ](equivalent|dupe|generic)`, `(compounded|our|cheap|cheaper|affordable) ${GLP_BRANDS}`, `just like ${GLP_BRANDS}`],
    why: "A compounded drug is not FDA-approved. Do not present it as the same as a brand, or as its generic.",
    links: [GLP, sheet("semaglutide-wegovy", "Wegovy sheet"), sheet("tirzepatide-zepbound", "Zepbound sheet")],
  },
  {
    // An approved brand name in the same sentence as compounded, generic or "same as" wording, in either order.
    // Source: FDA lists "the compounded drug is the same as an FDA-approved drug" as a red flag (compounded GLP-1 guide).
    id: "glp-brand-sentence", family: "Compounded drugs", negatable: true,
    match: [
      `${BRAND_WORDS}${SENTENCE}\\b${APPROVED_BRANDS}`,
      `${APPROVED_BRANDS}${SENTENCE}\\b${BRAND_WORDS}`,
      `(just |works |work |acts |act |feels )?like ${APPROVED_BRANDS}`,
      `(version|alternative|substitute|copy|dupe) (of|to|for) ${APPROVED_BRANDS}`,
    ],
    why: "FDA lists a claim that a compounded drug is the same as an FDA-approved drug as a warning sign. Compounded drugs are not FDA-approved. Check that the text does not present yours as the brand.",
    links: [GLP, sheet("semaglutide-wegovy", "Wegovy sheet"), sheet("tirzepatide-zepbound", "Zepbound sheet"), term("ozempic", "Ozempic"), term("mounjaro", "Mounjaro")],
  },

  // Brand names
  {
    id: "units", family: "Brand names", negatable: true,
    match: ["a unit is a unit", "units are (all )?(the same|interchangeable)", "same units"],
    why: "Units of one botulinum toxin product cannot be converted into units of another.",
    links: [sheet("botox-cosmetic", "Botox Cosmetic sheet"), sheet("dysport", "Dysport sheet")],
  },
  {
    id: "botox-name", family: "Brand names", match: ["botox(?! cosmetic)"],
    why: "Botox Cosmetic is one product with its own label. If you use another toxin, name that product.",
    links: [sheet("botox-cosmetic", "Botox Cosmetic sheet"), FDA],
  },

  // Safety and results
  {
    id: "no-risk", family: "Safety claim",
    match: ["risk[- ]free", "zero risks?", "no risks?", "without (any )?risks?", "no side[- ]effects", "zero side[- ]effects", "without (any )?side[- ]effects", "side[- ]effect[- ]free", "(completely|totally|perfectly|100%) safe", "safe for (everyone|everybody|anyone|all)", "harmless"],
    why: "A safety claim needs evidence. Botulinum toxin labels carry a boxed warning, as do the Wegovy and Zepbound labels.",
    links: [ADS, FDA],
    more: [
      { when: "semaglutide|wegovy|ozempic", links: [sheet("semaglutide-wegovy", "Wegovy sheet")] },
      { when: "tirzepatide|zepbound|mounjaro", links: [sheet("tirzepatide-zepbound", "Zepbound sheet")] },
      { when: "phentermine", links: [sheet("phentermine", "Phentermine sheet")] },
      { when: "testosterone|\\btrt\\b", links: [sheet("testosterone-cypionate", "Testosterone sheet")] },
      { when: "\\bb[- ]?12\\b|cyanocobalamin", links: [sheet("cyanocobalamin-injection", "B12 injection sheet")] },
    ],
  },
  {
    // Plain "safe". Source: the Advertising health claims guide quotes the FTC: claims about the safety of a product need
    // competent and reliable scientific evidence. "Natural", "painless" and "no downtime" are left out: no sourced line yet.
    id: "safe", family: "Safety claim", negatable: true,
    match: ["safe"],
    why: "A claim about safety needs competent and reliable scientific evidence before you make it.",
    links: [ADS, term("advertising-substantiation", "Substantiation")],
    more: [
      { when: "compound\\w*|semaglutide|tirzepatide|glp[- ]?1", links: [GLP] },
      { when: "botox|dysport|xeomin|jeuveau|daxxify|toxin|neurotoxin|fillers?", links: [FDA] },
    ],
  },
  {
    id: "dependence", family: "Label limits", when: "phentermine|adipex|lomaira",
    match: ["non[- ]?addictive", "not addictive", "no risk of (addiction|dependence|getting hooked)", "no (addiction|dependence) risk"],
    why: "The phentermine label says patients must be told about the risk of dependence.",
    links: [sheet("phentermine", "Phentermine sheet")],
  },
  {
    id: "testosterone-performance", family: "Label limits", when: "testosterone|\\btrt\\b|\\blow[- ]t\\b",
    match: ["(boost|improve|enhance|increase)s?\\s+(your\\s+)?(athletic\\s+|gym\\s+|sports?\\s+)?performance", "(athletic|gym|sports?) performance", "build muscle", "muscle gains?"],
    why: "The testosterone label says it has not been shown to be safe and effective for athletic performance.",
    links: [sheet("testosterone-cypionate", "Testosterone sheet")],
  },
  {
    id: "testosterone-aging", family: "Label limits", when: "testosterone|\\btrt\\b|\\blow[- ]t\\b",
    match: ["anti[- ]?aging", "revers(e|es|ing) (the )?(signs of )?aging", "getting older", "age[- ]related", "andropause", "male menopause"],
    why: "The testosterone label says safety and efficacy in age-related hypogonadism have not been established.",
    links: [sheet("testosterone-cypionate", "Testosterone sheet")],
  },
  {
    id: "b12-energy", family: "Label limits", when: "\\bb[- ]?12\\b|cyanocobalamin",
    match: ["(boost|more|increase)s?\\s+(your\\s+)?energy", "energy[- ]boost(ing|er|s)?", "weight[- ]loss", "lose weight", "burns? fat", "fat[- ]burn(ing|er)?", "metabolism"],
    why: "The B12 injection label's approved use is vitamin B12 deficiency due to malabsorption. It does not mention energy or weight loss.",
    links: [sheet("cyanocobalamin-injection", "B12 injection sheet")],
  },
  {
    id: "cure", family: "Health claim", negatable: true,
    match: ["cures?", "cured", "curing"],
    why: "A claim that a treatment cures something needs competent and reliable scientific evidence first.",
    links: [ADS, term("advertising-substantiation", "Substantiation")],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    id: "immune-detox", family: "Health claim", negatable: true,
    match: ["boost(s|ing)?\\s+(your\\s+)?immun(e|ity)(\\s+system)?", "immune[- ]boost(ing|er|ers|s)?", "immunity[- ]boost(ing|er|ers|s)?", "detox(es|ify|ifies|ifying|ification)?", "flush(es)? (out )?toxins"],
    why: "This is a health benefit claim. It needs competent and reliable scientific evidence first.",
    links: [ADS],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    id: "guarantee", family: "Results claim", negatable: true, ctx: true,
    match: ["guaranteed( results?)?", "guarantees? (your )?results?", "results? guaranteed", "100% results"],
    why: "A promised result is a claim. It needs competent and reliable scientific evidence first.",
    links: [ADS],
  },
  {
    id: "permanent", family: "Results claim", negatable: true, ctx: true, match: ["permanent(ly)?(?! make-?up)"],
    why: "A promise about how long a result lasts needs evidence.",
    links: [ADS],
    more: [{ when: "latisse|lash", links: [sheet("latisse", "Latisse sheet")] }],
  },
  {
    // Speed of results. Source: the Advertising health claims guide quotes the FTC: claims about the health benefits of a
    // product need competent and reliable scientific evidence. "Painless", "natural" and "no downtime": still no sourced line.
    id: "fast-results", family: "Results claim", negatable: true, ctx: true,
    match: ["(instant|immediate|overnight) results?", "results? (in|after) (just |only )?(one|1|a single) (session|visit|treatment|appointment)", "(one|1|single)[- ](session|visit|treatment) results?", "results? (overnight|instantly|immediately)"],
    why: "A claim about how fast a treatment works is a claim about its benefit. It needs competent and reliable scientific evidence first.",
    links: [ADS, term("advertising-substantiation", "Substantiation")],
  },
  {
    id: "weight-number", family: "Results claim", negatable: true,
    match: ["(lose|lost|losing|drop|dropped|shed|shedding|melt|melted)\\s+(up to\\s+|over\\s+|more than\\s+)?\\d+(\\.\\d+)?\\s*\\+?\\s*(lbs?|pounds|kgs?|kilos|sizes?|dress sizes?|inches)", "\\d+\\s*(lbs?|pounds)\\s+(down|gone|lost|in\\s+\\d+\\s+(days|weeks|months))"],
    why: "A weight-loss number reads as the result customers can expect. It needs evidence, and if it is one patient's result, show what customers generally get.",
    links: [ADS, sheet("semaglutide-wegovy", "Wegovy sheet")],
  },
  {
    // "Doctor approved" and the like: a claim made through an endorser needs the same evidence as one the clinic makes
    // (16 CFR 255, quoted in the Advertising health claims guide).
    id: "proven", family: "Evidence", negatable: true, ctx: true,
    match: ["(clinically|scientifically|medically) proven", "proven results", "proven to", "(doctor|physician|dermatologist|nurse|expert)[- ](recommended|approved|endorsed|tested)", "(recommended|approved|endorsed) by (doctors|physicians|dermatologists|experts)", "most effective", "safest"],
    why: "A claim like this needs competent and reliable scientific evidence before you make it, including when an endorser makes it.",
    links: [ADS, term("advertising-substantiation", "Substantiation")],
  },

  // Testimonials, photos and endorsers
  {
    id: "disclaimer", family: "Testimonials",
    match: ["results (may|will|can) vary", "individual results (may )?vary", "results not typical", "not typical results"],
    why: "A disclaimer like this does not fix a testimonial that shows better results than customers generally get. Say what they can generally expect.",
    links: [ADS],
  },
  {
    id: "photos", family: "Photos and stories",
    match: ["before[- ]?(and|&|\\+)[- ]?after", "before\\s*/\\s*after", "#beforeandafter", "b&a", "transformations?"],
    why: "A patient's photo in marketing needs their written authorization if HIPAA covers your clinic. Showing better results than customers generally get is likely to be deceptive.",
    links: [PHOTOS, ADS],
  },
  {
    id: "stories", family: "Testimonials",
    match: ["testimonials?", "real (patients?|clients?)", "(patient|client) (story|stories)", "(our|my) (patients?|clients?) (say|said|says|love|loves|lost)"],
    why: "A testimonial does not replace evidence, and it is read as the typical result. A patient's story also needs their authorization if HIPAA covers you.",
    links: [ADS, PHOTOS],
  },
  {
    id: "endorsers", family: "Endorsers",
    match: ["#gifted", "gifted (treatments?|services?|sessions?|botox|fillers?|facials?|products?)", "ambassadors?", "influencers?", "in exchange for (a |an |your )?(post|review|story|tag|video)s?", "(free|discounted|\\d+% off|\\$\\d+ off|gift cards?|credit)[^.!?\\n]{0,40}?\\bfor (a |an |your |every |each )?(5[- ]star |five[- ]star |honest |good )?(reviews?|posts?|tags?|stories|story|videos?)", "for (a |an )?(5[- ]star|five[- ]star) reviews?", "leave (us )?a review and (get|receive|save)"],
    why: "Payment, or a free or discounted treatment, given to someone who posts about you is a material connection. It must be disclosed clearly and conspicuously.",
    links: [ADS],
  },

  // Prescription drugs
  {
    id: "no-rx", family: "Prescription drugs", negatable: true,
    match: ["no (prescription|rx|exam|doctor('s)? visit|consult(ation)?) (needed|required|necessary)", "without (a |an )?(prescription|rx|exam)", "skip the (doctor|exam|consult(ation)?)"],
    why: "Botulinum toxins are prescription only, and your state sets the exam needed before treatment.",
    links: [FDA, ["Exam before treatment, by state", "/rules/good-faith-exam/"], term("prescription-drug", "Prescription drug")],
  },
];

// Related pages chosen by what the text is about, for rules marked ctx. The first match wins.
export const CONTEXT = [
  { when: "glp[- ]?1|semaglutide|tirzepatide|liraglutide|ozempic|wegovy|mounjaro|zepbound|saxenda|weight[- ]?loss|lose weight|losing weight|lbs\\b|pounds", links: [GLP, sheet("semaglutide-wegovy", "Wegovy sheet"), sheet("tirzepatide-zepbound", "Zepbound sheet")] },
  { when: "botox|dysport|xeomin|jeuveau|daxxify|neurotoxin|toxin|\\btox\\b|fillers?|juvederm|restylane|kybella", links: [sheet("botox-cosmetic", "Botox Cosmetic sheet"), FDA] },
];
