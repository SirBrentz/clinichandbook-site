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
//   note      optional. A plain hint shown after `why`, about when the flag may not apply. Not a sourced line.
//   ctx       true to add the related pages that fit the text (see CONTEXT at the end): every product named anywhere in
//             the text (weight-loss drugs, toxins, fillers, IV drips) adds its own pages.
//
// Each link goes to the section that holds the sourced line (#h1 and the like on guides, the section's own id on sheets).
// The test suite opens every link here and checks that its section exists.
// Earlier rules win when two rules match the same words, so put the specific ones first.

const at = ([label, href], hash) => [label, href + hash];
const ADS_ = ["Advertising health claims", "/guides/health-advertising/"];
const ADS = at(ADS_, "#h1"); // Claims need evidence first
const ADS_TESTI = at(ADS_, "#h2"), ADS_TYPICAL = at(ADS_, "#h3"), ADS_PAID = at(ADS_, "#h4");
const FDA_ = ["Toxins and fillers: what FDA has approved", "/guides/fda-injectables-status/"];
const FDA = at(FDA_, "#h1"), FDA_NAMES = at(FDA_, "#h2"), FDA_FILLERS = at(FDA_, "#h4"), FDA_NOT = at(FDA_, "#h5");
const GLP_ = ["Compounded semaglutide and tirzepatide", "/guides/compounded-glp1/"];
const GLP = at(GLP_, "#h1"), GLP_SAME = at(GLP_, "#h2");
const IV = ["IV therapy: what FDA and the FTC have said", "/guides/iv-therapy/#h4"];
const PHOTOS = ["Patient photos and HIPAA authorization", "/training/patient-photos-and-authorization/#h2"];
const sheet = (slug, label, sec = "") => [label, `/training/${slug}/${sec ? "#" + sec : ""}`];
const term = (slug, label) => [label, `/glossary/${slug}/`];
const WEGOVY_SAME = sheet("semaglutide-wegovy", "Wegovy sheet", "is-it-the-same-as-ozempic-is-it-fda-approved");
const ZEPBOUND_SAME = sheet("tirzepatide-zepbound", "Zepbound sheet", "is-it-the-same-as-mounjaro-is-it-fda-approved");
const SUBST = term("advertising-substantiation", "Substantiation");

const APPROVED = ["fda[- ]?(approved|cleared|certified|registered)", "approved by (the )?fda", "cleared by (the )?fda", "fda approval"];
const APPROVED_NOTE = "If your text says the product is not FDA approved, this flag may not apply.";
const GLP_BRANDS = "(ozempic|wegovy|mounjaro|zepbound|saxenda)";
const APPROVED_BRANDS = "(ozempic|wegovy|mounjaro|zepbound|saxenda|rybelsus)";
// Wording that presents a drug as a brand, used by the sentence rule below. SENTENCE stays inside one sentence.
const BRAND_WORDS = "(compound(ed|ing)?|generic|our (own )?(semaglutide|tirzepatide|liraglutide|glp[- ]?1s?|formula|version|blend|shots?|injections?|medication|medicine)|same (results? |effects? |benefits? )?as)";
const SENTENCE = "[^.!?\\n]{0,80}?";

// Up to five words between two parts of a phrase, inside one sentence: "same (active) ingredient ... as Ozempic".
const NEAR = (n) => `(?:[^.!?\\n\\s]+\\s+){0,${n}}?`;
// Conditions a treatment may be said to treat, heal or prevent (health benefit claims).
const CONDITIONS = "(anxiety|depression|insomnia|chronic fatigue|fatigue|hangovers?|colds?|the flu|flu|influenza|covid(-19)?|long covid|infections?|inflammation|arthritis|diabetes|cancers?|autism|adhd|fibromyalgia|lyme disease|ptsd|neuropathy|dementia|alzheimer'?s|brain fog|hair loss|erectile dysfunction|low libido|menopause|asthma|allergies|high blood pressure|hypertension|heart disease)";
const PREVENTABLE = "(colds?|the flu|flu|influenza|covid(-19)?|coronavirus|cancers?|infections?|illness(es)?|diseases?|heart disease|heart attacks?|strokes?|diabetes|dementia|alzheimer'?s|viruses|viral infections?)";
const NUM = "(\\d+(\\.\\d+)?|a|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|eighteen|twenty)";

export default [
  // FDA status
  {
    id: "fda-compounded", family: "FDA status", match: APPROVED, negatable: true, note: APPROVED_NOTE,
    when: "compound\\w*|semaglutide|tirzepatide|glp[- ]?1",
    why: "Compounded drugs are not FDA-approved. FDA does not review them for safety, effectiveness or quality before they are marketed.",
    links: [GLP, term("compounding-503a", "503A compounding")],
  },
  {
    id: "fda-device", family: "FDA status", match: APPROVED, negatable: true, note: APPROVED_NOTE,
    when: "fillers?|lasers?|devices?|microneedl\\w*|\\bipl\\b",
    why: "FDA approved fillers for specific uses, and regulates lasers as medical devices. Check that the claim names the product and a use FDA approved.",
    links: [FDA_FILLERS, term("dermal-fillers", "Dermal fillers"), term("medical-lasers", "Medical lasers")],
  },
  {
    id: "fda-general", family: "FDA status", match: APPROVED, negatable: true, note: APPROVED_NOTE,
    why: "FDA approval belongs to a product, for the uses on its label. Check that the claim names the right product and use.",
    links: [FDA_NAMES, term("off-label-use", "Off-label use")],
  },
  {
    id: "filler-body", family: "FDA status",
    match: ["(butt|buttocks?|bbl|breast|body|hip)\\s+fillers?", "fillers?\\s+(for|in|to)\\s+(the\\s+|your\\s+)?(butt|buttocks?|breasts?|body|hips?)", "non[- ]surgical bbl", "liquid bbl"],
    why: "FDA has not approved fillers for body contouring and enhancement, and recommends against that use.",
    links: [FDA_NOT],
  },
  {
    id: "needle-free-filler", family: "FDA status",
    match: ["hyaluron(ic)?[- ]pens?", "needle[- ]?free (lip )?fill(er|ers|ing)", "no[- ]needle (lip )?fillers?", "needleless (lip )?fillers?"],
    why: "FDA has not approved needle-free devices to inject fillers.",
    links: [FDA_NOT],
  },
  {
    id: "kybella-area", family: "Label limits", when: "kybella|deoxycholic",
    match: ["jowls?", "stomach", "belly", "abdomen", "upper arms", "arm fat", "thighs?", "bra fat", "love handles", "back fat"],
    why: "The Kybella label says it is not approved for fat outside the area under the chin.",
    links: [sheet("kybella", "Kybella sheet", "what-it-is")],
  },

  // Compounded drugs presented as brands
  {
    id: "glp-equivalent", family: "Compounded drugs", negatable: true,
    match: [`generic ${GLP_BRANDS}`, `(same|identical|equivalent) (as|to) ${GLP_BRANDS}`, `${GLP_BRANDS}[- ](equivalent|dupe|generic)`, `(compounded|our|cheap|cheaper|affordable) ${GLP_BRANDS}`, `just like ${GLP_BRANDS}`],
    why: "A compounded drug is not FDA-approved, and FDA lists a claim that it is the same as an FDA-approved drug as a warning sign. Check that the text does not present it as a brand or its generic.",
    links: [GLP_SAME, WEGOVY_SAME, ZEPBOUND_SAME],
  },
  {
    // A brand named near "active ingredient", in a text about semaglutide, tirzepatide or compounding. Source: FDA lists
    // "the compounded drug is the same as an FDA-approved drug" as a warning sign, and says semaglutide salt forms are
    // different active ingredients from the one in the approved drugs (compounded GLP-1 guide, section 2).
    id: "glp-active-ingredient", family: "Compounded drugs", negatable: true,
    when: "compound\\w*|semaglutide|tirzepatide|liraglutide|glp[- ]?1",
    match: [`active ingredients?\\s+${NEAR(5)}${APPROVED_BRANDS}`, `${APPROVED_BRANDS}('s)?\\s+${NEAR(5)}active ingredients?`],
    why: "FDA lists a claim that a compounded drug is the same as an FDA-approved drug as a warning sign, and says semaglutide salt forms are different active ingredients from the one in the approved drugs.",
    links: [GLP_SAME, WEGOVY_SAME, ZEPBOUND_SAME],
  },
  {
    // An approved brand name in the same sentence as compounded, generic or "same as" wording, in either order, or within
    // about six words of "same", "version" or "generic" ("like" within three).
    // Source: FDA lists "the compounded drug is the same as an FDA-approved drug" as a red flag (compounded GLP-1 guide).
    id: "glp-brand-sentence", family: "Compounded drugs", negatable: true,
    match: [
      `${BRAND_WORDS}${SENTENCE}\\b${APPROVED_BRANDS}`,
      `${APPROVED_BRANDS}${SENTENCE}\\b${BRAND_WORDS}`,
      `(same|identical|equivalent|generic|version|versions)\\s+${NEAR(5)}${APPROVED_BRANDS}`,
      `${APPROVED_BRANDS}('s)?\\s+${NEAR(5)}(same|identical|equivalent|generic|version)`,
      `(just |works |work |acts |act |feels )?like\\s+${NEAR(2)}${APPROVED_BRANDS}`,
      `(version|alternative|substitute|copy|dupe) (of|to|for) ${APPROVED_BRANDS}`,
    ],
    why: "FDA lists a claim that a compounded drug is the same as an FDA-approved drug as a warning sign. Compounded drugs are not FDA-approved. Check that the text does not present yours as the brand.",
    links: [GLP_SAME, WEGOVY_SAME, ZEPBOUND_SAME, term("ozempic", "Ozempic"), term("mounjaro", "Mounjaro")],
  },

  // Brand names
  {
    id: "units", family: "Brand names", negatable: true,
    match: ["a unit is a unit", "units are (all )?(the same|interchangeable)", "same units"],
    why: "Units of one botulinum toxin product cannot be converted into units of another.",
    links: [sheet("botox-cosmetic", "Botox Cosmetic sheet", "units-are-not-the-same-across-brands"), sheet("dysport", "Dysport sheet", "units-are-not-the-same-across-brands")],
  },
  {
    id: "botox-name", family: "Brand names", match: ["botox(?! cosmetic)"],
    why: "Botox Cosmetic is one product with its own label. If you use another toxin, name that product.",
    links: [sheet("botox-cosmetic", "Botox Cosmetic sheet", "one-way-to-say-it"), FDA_NAMES],
  },

  // Safety and results
  {
    id: "no-risk", family: "Safety claim",
    match: ["risk[- ]free", "zero risks?", "no risks?", "without (any )?risks?", "no side[- ]effects", "zero side[- ]effects", "without (any )?side[- ]effects", "side[- ]effect[- ]free", "(completely|totally|perfectly|100%) safe", "safe for (everyone|everybody|anyone|all)", "harmless"],
    why: "As a general rule, a safety claim needs competent and reliable scientific evidence. FDA-approved botulinum toxin products carry a boxed warning.",
    links: [ADS, FDA],
    more: [
      { when: "semaglutide|wegovy|ozempic", links: [sheet("semaglutide-wegovy", "Wegovy sheet", "who-must-not-get-it")] },
      { when: "tirzepatide|zepbound|mounjaro", links: [sheet("tirzepatide-zepbound", "Zepbound sheet", "who-must-not-get-it")] },
      { when: "phentermine", links: [sheet("phentermine", "Phentermine sheet", "who-must-not-get-it")] },
      { when: "testosterone|\\btrt\\b", links: [sheet("testosterone-cypionate", "Testosterone sheet", "who-must-not-get-it")] },
      { when: "\\bb[- ]?12\\b|cyanocobalamin", links: [sheet("cyanocobalamin-injection", "B12 injection sheet", "who-must-not-get-it")] },
      { when: "botox|dysport|xeomin|jeuveau|daxxify|toxin", links: [sheet("botox-cosmetic", "Botox Cosmetic sheet", "the-boxed-warning")] },
    ],
  },
  {
    // Plain "safe". Source: the Advertising health claims guide quotes the FTC: claims about the safety of a product need
    // competent and reliable scientific evidence. "Natural", "painless" and "no downtime" are left out: no sourced line yet.
    id: "safe", family: "Safety claim", negatable: true,
    match: ["safe"],
    why: "A claim about safety needs competent and reliable scientific evidence before you make it.",
    links: [ADS, SUBST],
    more: [
      { when: "compound\\w*|semaglutide|tirzepatide|glp[- ]?1", links: [GLP] },
      { when: "botox|dysport|xeomin|jeuveau|daxxify|toxin|neurotoxin|fillers?", links: [FDA] },
    ],
  },
  {
    id: "dependence", family: "Label limits", when: "phentermine|adipex|lomaira",
    match: ["non[- ]?addictive", "not addictive", "no risk of (addiction|dependence|getting hooked)", "no (addiction|dependence) risk"],
    why: "The phentermine label says to tell the patient about the risk of dependence.",
    links: [sheet("phentermine", "Phentermine sheet", "what-the-label-tells-the-clinic-to-teach")],
  },
  {
    id: "testosterone-performance", family: "Label limits", when: "testosterone|\\btrt\\b|\\blow[- ]t\\b",
    match: ["(boost|improve|enhance|increase)s?\\s+(your\\s+)?(athletic\\s+|gym\\s+|sports?\\s+)?performance", "(athletic|gym|sports?) performance", "build muscle", "muscle gains?"],
    why: "The testosterone label says it has not been shown to be safe and effective for athletic performance.",
    links: [sheet("testosterone-cypionate", "Testosterone sheet", "what-it-is")],
  },
  {
    id: "testosterone-aging", family: "Label limits", when: "testosterone|\\btrt\\b|\\blow[- ]t\\b",
    match: ["anti[- ]?aging", "revers(e|es|ing) (the )?(signs of )?aging", "getting older", "age[- ]related", "andropause", "male menopause"],
    why: "The testosterone label says safety and efficacy in age-related hypogonadism have not been established.",
    links: [sheet("testosterone-cypionate", "Testosterone sheet", "what-it-is")],
  },
  {
    id: "b12-energy", family: "Label limits", when: "\\bb[- ]?12\\b|cyanocobalamin",
    match: ["(boost|more|increase)s?\\s+(your\\s+)?energy", "energy[- ]boost(ing|er|s)?", "weight[- ]loss", "lose weight", "burns? fat", "fat[- ]burn(ing|er)?", "metabolism"],
    why: "The B12 injection label's main approved use is vitamin B12 deficiency due to malabsorption. Neither of its uses mentions energy or weight loss.",
    links: [sheet("cyanocobalamin-injection", "B12 injection sheet", "what-it-is")],
  },
  {
    // Treats, heals or reverses a named condition. Source: the FTC line in the Advertising health claims guide (section 1):
    // claims about health benefits need competent and reliable scientific evidence. "We treat every patient" names no
    // condition, so it is not matched. "Fights", "beats" and "combats" a named condition are the same claim.
    id: "treat-condition", family: "Health claim", negatable: true,
    match: [`(treats?|treating|treated|heals?|healing|reverses?|reversing|relieves?|relieving|eliminates?|fights?|fighting|beats?|beating|combats?|combating)\\s+${NEAR(2)}${CONDITIONS}`],
    why: "A claim that a treatment treats or heals a condition is a health benefit claim. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS, SUBST],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    id: "cure", family: "Health claim", negatable: true,
    match: ["cures?", "cured", "curing"],
    why: "As a general rule, a claim that a treatment cures something needs competent and reliable scientific evidence first.",
    links: [ADS, SUBST],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    // Prevents a named disease. Same source as treat-condition.
    id: "prevent-disease", family: "Health claim", negatable: true,
    match: [`(prevents?|preventing|prevention of|wards? off|protects? (you )?(against|from))\\s+${NEAR(1)}${PREVENTABLE}`],
    why: "A claim that a treatment prevents a disease is a health benefit claim. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS, SUBST],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    id: "immune-detox", family: "Health claim", negatable: true,
    match: ["boost(s|ing)?\\s+(your\\s+)?immun(e|ity)(\\s+system)?", "immune[- ]boost(ing|er|ers|s)?", "immunity[- ]boost(ing|er|ers|s)?", "detox(es|ify|ifies|ifying|ification)?", "flush(es)? (out )?toxins"],
    why: "This is a health benefit claim. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS],
    more: [{ when: "\\bivs?\\b|drips?|infusions?", links: [IV] }],
  },
  {
    id: "guarantee", family: "Results claim", negatable: true, ctx: true,
    match: ["guaranteed( results?)?", "guarantees? (your )?results?", "results? guaranteed", "100% results"],
    why: "A promised result is a claim. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS],
  },
  {
    id: "permanent", family: "Results claim", negatable: true, ctx: true, match: ["permanent(ly)?(?! make-?up)"],
    why: "A promise about how long a result lasts needs evidence.",
    links: [ADS],
    more: [{ when: "latisse|lash", links: [sheet("latisse", "Latisse sheet", "side-effects-the-label-lists-as-most-common")] }],
  },
  {
    // How long a result lasts, as a number. Same line as "permanent". "Appointments last 30 minutes" is not matched.
    id: "lasting", family: "Results claim", negatable: true, ctx: true,
    match: [`(lasts?|lasting)\\s+(up to |for up to |for |over |at least |as long as |nearly |almost )?${NUM}\\+?[- ](full )?(months?|years?|yrs?)`, `${NUM}[- ](months?|years?)[- ]long(-lasting)? results?`],
    why: "A promise about how long a result lasts needs evidence.",
    links: [ADS],
  },
  {
    // "10 years younger": a promised result. Same line as "guaranteed".
    id: "younger", family: "Results claim", negatable: true, ctx: true,
    match: [`${NUM}\\+?\\s*(years?|yrs?)\\s+younger`],
    why: "A promised result is a claim. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS],
  },
  {
    // Speed of results. Source: the Advertising health claims guide quotes the FTC: claims about the health benefits of a
    // product need competent and reliable scientific evidence. "Painless", "natural" and "no downtime": still no sourced line.
    id: "fast-results", family: "Results claim", negatable: true, ctx: true,
    match: ["(instant|immediate|overnight) results?", "results? (in|after) (just |only )?(one|1|a single) (session|visit|treatment|appointment)", "(one|1|single)[- ](session|visit|treatment) results?", "results? (overnight|instantly|immediately)", "(feel|see|notice) (the |a |your )?(difference|results?|change) (instantly|immediately|overnight|right away)"],
    why: "A claim about how fast a treatment works is a claim about its benefit. As a general rule, it needs competent and reliable scientific evidence first.",
    links: [ADS, SUBST],
  },
  {
    id: "weight-number", family: "Results claim", negatable: true,
    match: ["(lose|lost|losing|drop|dropped|shed|shedding|melt|melted)\\s+(up to\\s+|over\\s+|more than\\s+|as much as\\s+)?\\d+(\\.\\d+)?\\s*\\+?\\s*(lbs?|pounds|kgs?|kilos|sizes?|dress sizes?|inches|%|percent|per cent)", "\\d+\\s*(lbs?|pounds)\\s+(down|gone|lost|in\\s+\\d+\\s+(days|weeks|months))"],
    why: "A patient's weight-loss number in an ad is read as the typical result. If it is not typical, the ad must clearly disclose what customers can generally expect.",
    links: [ADS_TYPICAL, sheet("semaglutide-wegovy", "Wegovy sheet", "what-it-is")],
  },
  {
    // "Doctor approved" and the like: a claim made through an endorser needs the same evidence as one the clinic makes
    // (16 CFR 255, quoted in the Advertising health claims guide).
    id: "proven", family: "Evidence", negatable: true, ctx: true,
    match: ["(clinically|scientifically|medically) proven", "proven results", "proven to", "(doctor|physician|dermatologist|nurse|expert)[- ](recommended|approved|endorsed|tested)", "(recommended|approved|endorsed) by (doctors|physicians|dermatologists|experts)", "most effective", "safest"],
    why: "A claim like this needs competent and reliable scientific evidence before you make it, including when an endorser makes it.",
    links: [ADS, SUBST],
  },

  // Testimonials, photos and endorsers
  {
    id: "disclaimer", family: "Testimonials",
    match: ["results (may|will|can) vary", "individual results (may )?vary", "results not typical", "not typical results"],
    why: "A disclaimer like this does not fix a testimonial that shows better results than customers generally get. Say what they can generally expect.",
    links: [ADS_TYPICAL],
  },
  {
    id: "photos", family: "Photos and stories",
    match: ["before[- ]?(and|&|\\+)[- ]?after", "before\\s*/\\s*after", "#beforeandafter", "b&a", "transformations?"],
    why: "If HIPAA covers your clinic, using a patient's photo in marketing needs their authorization. A testimonial that shows better results than customers generally get is likely to be deceptive.",
    links: [PHOTOS, ADS_TYPICAL],
  },
  {
    id: "stories", family: "Testimonials",
    match: ["testimonials?", "real (patients?|clients?)", "(patient|client) (story|stories)", "(our|my) (patients?|clients?) (say|said|says|love|loves|lost)"],
    why: "A testimonial does not replace evidence: a claim made through it needs the same substantiation as one you make directly. If HIPAA covers you, using a patient's story in marketing also needs their authorization.",
    links: [ADS_TESTI, PHOTOS],
  },
  {
    id: "endorsers", family: "Endorsers",
    match: ["#gifted", "gifted (treatments?|services?|sessions?|botox|fillers?|facials?|products?)", "ambassadors?", "influencers?", "in exchange for (a |an |your )?(post|review|story|tag|video)s?", "(free|discounted|\\d+% off|\\$\\d+ off|gift cards?|credit)[^.!?\\n]{0,40}?\\bfor (a |an |your |every |each )?(5[- ]star |five[- ]star |honest |good )?(reviews?|posts?|tags?|stories|story|videos?)", "for (a |an )?(5[- ]star|five[- ]star) reviews?", "leave (us )?a review and (get|receive|save)"],
    why: "A material connection with an endorser, which can include payment or a free or discounted treatment, must be disclosed clearly and conspicuously.",
    links: [ADS_PAID],
  },

  // Prescription drugs
  {
    id: "no-rx", family: "Prescription drugs", negatable: true,
    match: ["no (prescription|rx|exam|doctor('s)? visit|consult(ation)?) (needed|required|necessary)", "without (a |an )?(prescription|rx|exam)", "skip the (doctor|exam|consult(ation)?)"],
    why: "FDA-approved botulinum toxin products are available only by prescription. What exam comes before treatment is a question for your state.",
    links: [FDA, ["Exam before treatment, by state", "/rules/good-faith-exam/"], term("prescription-drug", "Prescription drug")],
  },
];

// Related pages chosen by the products named anywhere in the text, for rules marked ctx. Every product that is named adds
// its pages, in the order the products first appear. Whole words only: "flush out toxins" is not a toxin product.
export const CONTEXT = [
  { when: "\\b(glp[- ]?1s?|semaglutide|tirzepatide|liraglutide|ozempic|wegovy|mounjaro|zepbound|saxenda|weight[- ]?loss|lose weight|losing weight|lbs|pounds)\\b", links: [GLP, sheet("semaglutide-wegovy", "Wegovy sheet", "what-it-is"), sheet("tirzepatide-zepbound", "Zepbound sheet", "what-it-is")] },
  { when: "\\b(botox|dysport|xeomin|jeuveau|daxxify|neurotoxins?|botulinum|tox|wrinkle relaxers?|lip flip)\\b", links: [sheet("botox-cosmetic", "Botox Cosmetic sheet", "what-it-is"), FDA] },
  { when: "\\b(fillers?|juvederm|restylane|lip augmentation)\\b", links: [FDA_FILLERS, term("dermal-fillers", "Dermal fillers")] },
  { when: "\\b(ivs?|iv therapy|drips?|infusions?|iv hydration|hydration therapy)\\b", links: [IV] },
];
