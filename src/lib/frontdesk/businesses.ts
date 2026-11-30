import type { Business, BusinessId } from "./types";

const dental: Business = {
  id: "dental",
  name: "Bright Smile Dental",
  industry: "Family & cosmetic dentistry",
  shortIndustry: "Dental clinic",
  tagline: "Gentle, modern dentistry for the whole family.",
  city: "Austin, TX",
  address: "2400 S Lamar Blvd, Suite 110, Austin, TX 78704",
  phone: "(512) 555-0142",
  timeZone: "America/Chicago",
  hours: { 1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 18], 5: [8, 14] },
  services: [
    { id: "cleaning", name: "Cleaning & checkup", durationMin: 60, price: 140, priceLabel: "$140 without insurance, usually fully covered by insurance", description: "Professional cleaning, exam and polish." },
    { id: "new-patient", name: "New patient exam & X-rays", durationMin: 90, price: 195, priceLabel: "$195, or $99 with our new-patient special", description: "Full exam, digital X-rays and a treatment plan." },
    { id: "whitening", name: "Teeth whitening", durationMin: 90, price: 349, priceLabel: "$349 for in-office whitening", description: "In-office professional whitening, up to 8 shades brighter." },
    { id: "filling", name: "Tooth-colored filling", durationMin: 60, price: 185, priceLabel: "from $185 per tooth", description: "Composite filling for cavities." },
    { id: "emergency", name: "Emergency visit", durationMin: 30, price: 175, priceLabel: "$175 for the emergency exam", description: "Same-day visit for pain, swelling or a broken tooth." },
  ],
  staff: [
    { name: "Dr. Priya Patel", role: "Lead dentist" },
    { name: "Dr. James Lee", role: "Cosmetic dentist" },
    { name: "Maria Gonzalez", role: "Dental hygienist" },
  ],
  knowledge: [
    { topic: "Insurance", keywords: ["insurance", "delta", "cigna", "aetna", "metlife", "guardian", "medicaid", "covered", "plan", "ppo", "hmo"], answer: "We are in-network with Delta Dental PPO, Cigna, Aetna, MetLife and Guardian. We don't accept Medicaid or HMO plans. Without insurance, our Smile Club membership is $29 a month and covers two cleanings a year." },
    { topic: "Payment & financing", keywords: ["pay", "payment", "financing", "carecredit", "credit", "cash", "cost", "afford", "plan"], answer: "We take all major cards, HSA/FSA cards and CareCredit, with 0% financing for 12 months on treatments over $500." },
    { topic: "Location & parking", keywords: ["where", "address", "location", "parking", "park", "directions", "located"], answer: "We're at 2400 South Lamar Boulevard, Suite 110 in Austin, with free parking right in front of the building." },
    { topic: "Hours", keywords: ["hours", "open", "close", "closing", "weekend", "saturday", "sunday", "friday", "time"], answer: "We're open Monday to Wednesday 8 AM to 5 PM, Thursday 8 AM to 6 PM and Friday 8 AM to 2 PM. We're closed on weekends." },
    { topic: "Cancellation policy", keywords: ["cancel", "cancellation", "late", "no show", "fee", "reschedule"], answer: "Please give us 24 hours' notice to cancel or reschedule. Late cancellations may have a $50 fee." },
    { topic: "Kids", keywords: ["kid", "kids", "child", "children", "son", "daughter", "baby", "age"], answer: "Yes, we see children from age 3 and up. Kids' cleanings are $95 without insurance." },
    { topic: "Sedation & anxiety", keywords: ["nervous", "anxiety", "scared", "sedation", "laughing gas", "nitrous", "pain", "afraid"], answer: "Many patients are nervous, and that's okay. We offer nitrous oxide (laughing gas) for $65, noise-cancelling headphones and a very gentle approach." },
    { topic: "Invisalign", keywords: ["invisalign", "aligner", "braces", "straighten", "crooked"], answer: "Yes, Dr. Lee offers Invisalign. Treatment usually ranges from $3,800 to $5,500, and the consultation is free." },
    { topic: "New patient special", keywords: ["new patient", "special", "offer", "deal", "discount", "promo"], answer: "New patients without insurance get the exam, X-rays and cleaning for $99." },
  ],
  safetyRules: [
    "If the caller has difficulty breathing or swallowing, or swelling spreading to the eye or neck, tell them to call 911 or go to the ER now, then transfer to a human.",
    "Severe tooth pain, a knocked-out tooth or facial swelling WITHOUT breathing or swallowing trouble is URGENT: offer the earliest Emergency visit today or tomorrow. For a knocked-out tooth, advise keeping it in milk and coming in within the hour.",
    "Never give a diagnosis or recommend medication doses; say the dentist will assess at the visit.",
  ],
  emergencyPatterns: [
    { pattern: "(hard|trouble|difficult\\w*|can'?t|cannot|struggling) (to )?(swallow|breath)", say: "If you're having trouble breathing or swallowing, please call 911 or go to the nearest emergency room right now." },
    { pattern: "swelling (is )?(spreading|going) (to|into|down) (my |the )?(eye|neck|throat)", say: "Swelling that spreads to your eye or neck needs emergency care, so please call 911 or go to the nearest emergency room right now." },
  ],
  bookingStyle: "Appointments are booked in exact time slots.",
  brand: { color: "#0e7490", soft: "#ecfeff", ink: "#083344" },
  voiceId: "tiffany",
  receptionistName: "Ava",
  greeting: "Thanks for calling Bright Smile Dental, this is Ava. How can I help you today?",
  dailyVolume: 22,
  suggestedPrompts: [
    { label: "Book a cleaning", text: "Hi, I need to book a cleaning next week, preferably in the afternoon." },
    { label: "Insurance question", text: "Do you take Delta Dental, and how much is whitening?" },
    { label: "Dental emergency", text: "I cracked a tooth and it really hurts. Can someone see me today?" },
    { label: "Reschedule", text: "I need to move my appointment. My number is 512-555-0188." },
  ],
};

const hvac: Business = {
  id: "hvac",
  name: "CoolBreeze Heating & Air",
  industry: "HVAC repair & installation",
  shortIndustry: "HVAC company",
  tagline: "Fast, honest heating & cooling repair across the Phoenix valley.",
  city: "Phoenix, AZ",
  address: "1820 W Indian School Rd, Phoenix, AZ 85015",
  phone: "(602) 555-0177",
  timeZone: "America/Phoenix",
  hours: { 1: [7, 18], 2: [7, 18], 3: [7, 18], 4: [7, 18], 5: [7, 18], 6: [8, 14] },
  services: [
    { id: "ac-repair", name: "AC repair visit", durationMin: 120, price: 389, priceLabel: "$89 diagnostic fee, waived if you go ahead with the repair", description: "Technician diagnoses and repairs your AC or heat pump. Average repair is around $389." },
    { id: "tune-up", name: "AC tune-up", durationMin: 120, price: 129, priceLabel: "$129 for a full 21-point tune-up", description: "Seasonal maintenance to prevent breakdowns." },
    { id: "furnace-repair", name: "Furnace repair visit", durationMin: 120, price: 329, priceLabel: "$89 diagnostic fee, waived with the repair", description: "Diagnosis and repair for furnaces and heating." },
    { id: "estimate", name: "New system estimate", durationMin: 120, price: 0, priceLabel: "free in-home estimate; new systems typically run $7,500 to $14,000", description: "Comfort specialist visits to quote a new AC or heat pump." },
    { id: "emergency", name: "Emergency service", durationMin: 120, price: 489, priceLabel: "$189 after-hours dispatch fee plus repair", description: "Priority dispatch, including evenings and weekends." },
  ],
  staff: [
    { name: "Marcus Reyes", role: "Lead technician" },
    { name: "Tasha Brooks", role: "Service manager" },
    { name: "Kevin Wu", role: "Comfort specialist" },
  ],
  knowledge: [
    { topic: "Service area", keywords: ["area", "zip", "serve", "service", "scottsdale", "tempe", "mesa", "glendale", "chandler", "gilbert", "peoria", "far", "come out"], answer: "We serve Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert, Glendale and Peoria. There's no trip charge inside the valley." },
    { topic: "Arrival windows", keywords: ["window", "arrive", "arrival", "when", "time", "how long", "text", "on the way"], answer: "We book two-hour arrival windows, and the technician texts you when they're on the way." },
    { topic: "Maintenance plan", keywords: ["plan", "membership", "club", "maintenance", "discount", "priority"], answer: "Our CoolBreeze Club is $15 a month. It includes two tune-ups a year, priority scheduling, no after-hours fees and 15% off repairs." },
    { topic: "Financing", keywords: ["financing", "finance", "payment", "monthly", "afford", "credit", "pay"], answer: "We offer financing from $99 a month for new systems, with 0% options for 18 months on approved credit." },
    { topic: "Warranty", keywords: ["warranty", "guarantee", "guaranteed", "covered"], answer: "All repairs have a 1-year parts and labor guarantee. New systems come with a 10-year parts warranty." },
    { topic: "Brands", keywords: ["brand", "trane", "carrier", "lennox", "goodman", "rheem", "make"], answer: "We service all major brands, and we install Trane and Carrier systems." },
    { topic: "Hours", keywords: ["hours", "open", "close", "weekend", "saturday", "sunday", "night", "24"], answer: "Office hours are Monday to Friday 7 AM to 6 PM and Saturday 8 AM to 2 PM. Emergency service is available 24/7." },
    { topic: "Thermostat tips", keywords: ["thermostat", "blank", "breaker", "filter", "reset", "troubleshoot"], answer: "Before a visit, check that the thermostat is set to cool, replace a dirty filter and check that the breaker hasn't tripped." },
  ],
  safetyRules: [
    "If the caller smells gas or a carbon monoxide alarm is going off, tell them to leave the home immediately and call 911 and the gas company from outside, then transfer to a human with urgency emergency.",
    "No cooling when it's very hot outside, especially with elderly people, infants or pets at home, is URGENT: offer the earliest slot today, or Emergency service, and mention cool-down tips (close the blinds, go to a cool room).",
    "Never tell callers to open or repair electrical or gas components themselves.",
  ],
  emergencyPatterns: ["smell\\w* (of |like )?gas", "gas (smell|leak|odou?r)", "carbon monoxide", "\\bco (alarm|detector)", "rotten eggs?"].map((pattern) => ({
    pattern,
    say: "Please leave the home right now, and once you're outside, call 911 and your gas company.",
  })),
  bookingStyle: "Visits are booked as two-hour technician arrival windows (e.g., 8 to 10 AM). Say 'arrival window' rather than an exact appointment time.",
  brand: { color: "#2563eb", soft: "#eff6ff", ink: "#172554" },
  voiceId: "matthew",
  receptionistName: "Max",
  greeting: "Thanks for calling CoolBreeze Heating and Air, this is Max. What's going on with your system today?",
  dailyVolume: 28,
  suggestedPrompts: [
    { label: "AC not cooling", text: "My AC is blowing warm air and it's 108 outside. Can someone come today?" },
    { label: "Tune-up", text: "I'd like to schedule a tune-up before summer. What does it cost?" },
    { label: "New system quote", text: "Our unit is 18 years old. How much is a new system?" },
    { label: "Gas smell", text: "I think I smell gas near my furnace." },
  ],
};

const salon: Business = {
  id: "salon",
  name: "Luxe Hair Studio",
  industry: "Hair salon & color bar",
  shortIndustry: "Hair salon",
  tagline: "Modern cuts, lived-in color and blowouts in Miami Beach.",
  city: "Miami, FL",
  address: "1650 Alton Rd, Miami Beach, FL 33139",
  phone: "(305) 555-0123",
  timeZone: "America/New_York",
  hours: { 2: [10, 19], 3: [10, 19], 4: [10, 20], 5: [10, 20], 6: [9, 18], 0: [11, 16] },
  services: [
    { id: "womens-cut", name: "Women's cut & style", durationMin: 60, price: 85, priceLabel: "$85, or $110 with a senior stylist", description: "Consultation, wash, cut and blow-dry." },
    { id: "mens-cut", name: "Men's cut", durationMin: 30, price: 45, priceLabel: "$45", description: "Precision cut and style." },
    { id: "color", name: "Single-process color", durationMin: 120, price: 140, priceLabel: "from $140", description: "All-over color, including root touch-ups." },
    { id: "balayage", name: "Balayage", durationMin: 180, price: 260, priceLabel: "from $260, depending on length", description: "Hand-painted, lived-in highlights." },
    { id: "blowout", name: "Blowout", durationMin: 45, price: 55, priceLabel: "$55", description: "Wash and professional blow-dry styling." },
  ],
  staff: [
    { name: "Sofia Martinez", role: "Senior stylist & color specialist" },
    { name: "Jordan Kim", role: "Stylist" },
    { name: "Elena Russo", role: "Salon manager" },
  ],
  knowledge: [
    { topic: "Hours", keywords: ["hours", "open", "close", "monday", "sunday", "weekend", "late"], answer: "We're open Tuesday and Wednesday 10 AM to 7 PM, Thursday and Friday 10 AM to 8 PM, Saturday 9 AM to 6 PM and Sunday 11 AM to 4 PM. We're closed Mondays." },
    { topic: "Patch test", keywords: ["patch", "allergy", "allergic", "sensitive", "test", "first time color"], answer: "First-time color clients need a quick patch test at least 48 hours before the color appointment. It's free and takes 5 minutes." },
    { topic: "Cancellation & deposit", keywords: ["cancel", "deposit", "late", "no show", "fee", "reschedule"], answer: "Color and balayage need a $30 deposit. Please give 24 hours' notice to cancel, or the deposit is kept." },
    { topic: "Parking", keywords: ["parking", "park", "where", "address", "location", "located"], answer: "We're at 1650 Alton Road in Miami Beach, with metered parking out front and a city garage on 17th Street." },
    { topic: "Bridal & events", keywords: ["wedding", "bridal", "bride", "event", "party", "group", "updo"], answer: "We do bridal and event styling, including on-site. Bridal packages start at $250. Elena can put together a custom quote." },
    { topic: "Products", keywords: ["product", "products", "brand", "olaplex", "kerastase", "shampoo", "sell"], answer: "We use and sell Olaplex, Kérastase and Oribe products." },
    { topic: "Walk-ins", keywords: ["walk", "walk-in", "walk in", "today", "now", "same day"], answer: "We take walk-ins when there's space, but booking ahead is best, especially on weekends." },
  ],
  safetyRules: [
    "If a caller reports a reaction after a color service (burning, swelling, blistering, trouble breathing), advise them to seek medical care right away (911 for breathing problems), then transfer to a human with high urgency.",
  ],
  emergencyPatterns: ["(hard|trouble|difficult\\w*|can'?t|cannot) (to )?breath", "throat (is )?(closing|swelling|tight)", "blister\\w*"].map((pattern) => ({
    pattern,
    say: "Please get medical care right away, and call 911 if you have any trouble breathing.",
  })),
  bookingStyle: "Appointments are booked in exact time slots. Ask whether they have a stylist preference.",
  brand: { color: "#be185d", soft: "#fdf2f8", ink: "#500724" },
  voiceId: "tiffany",
  receptionistName: "Mia",
  greeting: "Hi, thanks for calling Luxe Hair Studio, this is Mia. How can I help?",
  dailyVolume: 25,
  suggestedPrompts: [
    { label: "Book balayage", text: "I'd love to book balayage with Sofia this Saturday morning." },
    { label: "Price check", text: "How much is a women's cut, and do you take walk-ins?" },
    { label: "Bridal party", text: "I'm getting married in June and need hair for 5 bridesmaids." },
    { label: "Cancel", text: "I need to cancel my appointment, my number is 305-555-0199." },
  ],
};

export const BUSINESSES: Record<BusinessId, Business> = { dental, hvac, salon };
export const BUSINESS_IDS = Object.keys(BUSINESSES) as BusinessId[];

export function getBusiness(id: string | null | undefined): Business {
  return BUSINESSES[(id ?? "") as BusinessId] ?? dental;
}

export function isBusinessId(id: unknown): id is BusinessId {
  return typeof id === "string" && id in BUSINESSES;
}
