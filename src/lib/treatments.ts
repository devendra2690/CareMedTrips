export interface TreatmentFaq {
  question: string;
  answer: string;
}

export interface TreatmentGuide {
  slug: string;
  title: string;
  shortTitle: string;
  specialty: string;
  summary: string;
  priceRangeUsd: string;
  hospitalStayDays: string;
  totalTripDays: string;
  typicalSavingsNote: string;
  imageUrl: string;
  imageAlt: string;
  overview: string[];
  includedInQuotes: string[];
  recommendedDocuments: string[];
  faqs: TreatmentFaq[];
}

export const TREATMENT_GUIDES: TreatmentGuide[] = [
  {
    slug: "knee-replacement-india",
    title: "Knee Replacement Surgery in India",
    shortTitle: "Knee Replacement",
    specialty: "Orthopedics",
    summary:
      "Compare total and robotic-assisted knee replacement at JCI & NABH accredited hospitals in India with NMC/FRCS verified orthopedic surgeons.",
    priceRangeUsd: "$4,500 – $8,500",
    hospitalStayDays: "4–5 days",
    totalTripDays: "14–21 days",
    typicalSavingsNote:
      "Indicative ranges are typically 60–75% lower than self-pay rates in the US, UK, or Australia. Final written quotes depend on unilateral vs. bilateral surgery and implant selection.",
    imageUrl: "/images/treatment-knee.jpg",
    imageAlt: "Modern orthopedic robotic surgical suite in India",
    overview: [
      "Indian tertiary hospitals perform high volumes of primary, bilateral, and robotic-assisted total knee arthroplasty (TKA) using FDA- and CE-approved implants.",
      "Patients start with an online video consultation and X-ray/MRI review so the orthopedic surgeon can confirm surgical candidacy, implant options, and a written hospital package estimate before booking flights.",
      "Post-operative physiotherapy typically begins within 24 hours of surgery, followed by structured follow-up checks before medical clearance to fly home.",
    ],
    includedInQuotes: [
      "Surgeon, anesthetist, and operating theater charges",
      "Standard implant cost (confirmed in writing prior to deposit)",
      "4–5 days inpatient room stay and routine nursing care",
      "In-hospital physiotherapy and standard post-op medications",
    ],
    recommendedDocuments: [
      "Recent standing knee X-rays (AP & lateral views)",
      "MRI report (if previously completed)",
      "Current medication list & medical history summary",
      "Passport bio-data page (for Visa Invitation Letter)",
    ],
    faqs: [
      {
        question: "How much does knee replacement surgery cost in India?",
        answer:
          "Indicative packages for a single total knee replacement at JCI/NABH accredited hospitals typically range from $4,500 to $8,500 USD, depending on city, hospital room category, robotic assistance, and implant brand. Exact pricing is confirmed in a written hospital quote after surgeon review.",
      },
      {
        question: "How long do I need to stay in India after knee replacement?",
        answer:
          "Most international patients spend 4–5 days in the hospital and remain in India for 14–21 days total to complete early physiotherapy, wound review, and fit-to-fly clearance.",
      },
      {
        question: "Do I pay CareMedTrips or the hospital for surgery?",
        answer:
          "Treatment deposits and hospital bills are settled directly with the accredited partner hospital under their written quote—never to an individual coordinator.",
      },
    ],
  },
  {
    slug: "hip-replacement-india",
    title: "Hip Replacement Surgery in India",
    shortTitle: "Hip Replacement",
    specialty: "Orthopedics",
    summary:
      "Total, ceramic-on-ceramic, and direct anterior hip replacement performed by fellowship-trained joint replacement surgeons at accredited Indian hospitals.",
    priceRangeUsd: "$5,000 – $9,500",
    hospitalStayDays: "4–6 days",
    totalTripDays: "14–21 days",
    typicalSavingsNote:
      "Actual hospital quotes depend on implant bearing surface (ceramic vs. polyethylene), robotic navigation, and whether the case is primary or revision surgery.",
    imageUrl: "/images/treatment-hip.jpg",
    imageAlt: "Bright hospital physiotherapy and joint rehabilitation studio",
    overview: [
      "Total hip arthroplasty (THA) restores mobility and relieves severe arthritis or avascular necrosis pain using internationally certified prostheses.",
      "During your initial video consult, your surgeon evaluates hip X-rays, bone quality, and prior surgical history to propose the safest surgical approach and realistic recovery plan.",
    ],
    includedInQuotes: [
      "Pre-operative anesthesia evaluation and surgical team fees",
      "Approved hip implant system specified on the written quote",
      "4–6 days inpatient stay and routine diagnostic labs",
      "Initial mobility training with hospital physiotherapists",
    ],
    recommendedDocuments: [
      "Recent pelvis and hip X-rays",
      "MRI or CT scan (for avascular necrosis or revision cases)",
      "List of allergies, chronic conditions, and current medications",
      "Passport copy for patient and accompanying attendant",
    ],
    faqs: [
      {
        question: "How much does total hip replacement cost in India?",
        answer:
          "Indicative packages for unilateral total hip replacement range from $5,000 to $9,500 USD at JCI/NABH accredited Indian hospitals. Revision or bilateral procedures are quoted individually after imaging review.",
      },
      {
        question: "Can a family member travel with me for hip replacement?",
        answer:
          "Yes. India's e-Medical Visa allows up to two accompanying family members or attendants on Medical Attendant visas, supported by the hospital's Visa Invitation Letter (VIL).",
      },
    ],
  },
  {
    slug: "heart-bypass-cabg-india",
    title: "Heart Bypass Surgery (CABG) in India",
    shortTitle: "Heart Bypass (CABG)",
    specialty: "Cardiac Surgery",
    summary:
      "Off-pump, minimally invasive, and multi-vessel coronary artery bypass grafting (CABG) at JCI & NABH cardiac centers in India.",
    priceRangeUsd: "$5,500 – $11,000",
    hospitalStayDays: "7–10 days",
    totalTripDays: "21–28 days",
    typicalSavingsNote:
      "Final quotes vary by number of grafts, ICU duration, pre-existing conditions (such as diabetes or kidney function), and hospital room category.",
    imageUrl: "/images/treatment-cardiac.jpg",
    imageAlt: "State-of-the-art cardiology diagnostic and cardiac care suite",
    overview: [
      "Major cardiac institutes in Mumbai, Chennai, Bengaluru, and Delhi NCR perform thousands of beating-heart (off-pump) and conventional CABG surgeries annually with dedicated cardiac ICUs.",
      "Every international cardiac case undergoes pre-travel cardiothoracic review of angiography films and echo reports before issuing a written estimate and Visa Invitation Letter.",
    ],
    includedInQuotes: [
      "Cardiac surgeon, anesthetist, perfusionist, and ICU care",
      "Operating theater, heart-lung support standby, and standard consumables",
      "7–10 days combined ICU and ward hospitalization",
      "Discharge summary, cardiac rehab guidelines, and follow-up plan",
    ],
    recommendedDocuments: [
      "Recent coronary angiogram report & DICOM/video file",
      "2D Echocardiogram (Echo) report",
      "Recent ECG and full blood panel (CBC, HbA1c, renal function)",
      "Current cardiac medication prescription",
    ],
    faqs: [
      {
        question: "How much does heart bypass (CABG) surgery cost in India?",
        answer:
          "Indicative packages for CABG at JCI/NABH accredited cardiac hospitals in India typically range from $5,500 to $11,000 USD. Complex multi-vessel or combined valve procedures are quoted after angiogram review.",
      },
      {
        question: "When is it safe to fly home after CABG?",
        answer:
          "Most patients remain in India for 21–28 days total (7–10 days inpatient plus recovery stay nearby) until their cardiac surgeon issues formal fit-to-fly clearance.",
      },
    ],
  },
  {
    slug: "spine-surgery-india",
    title: "Spine Surgery in India",
    shortTitle: "Spine Surgery",
    specialty: "Spine Surgery",
    summary:
      "Minimally invasive microdiscectomy, spinal fusion, and cervical/lumbar disc replacement by verified spine surgeons at accredited hospitals.",
    priceRangeUsd: "$4,000 – $10,500",
    hospitalStayDays: "3–6 days",
    totalTripDays: "14–21 days",
    typicalSavingsNote:
      "Cost depends strongly on single-level vs. multi-level surgery, instrumentation/implants, and navigation-assisted techniques.",
    imageUrl: "/images/treatment-spine.jpg",
    imageAlt: "Modern MRI imaging and spine diagnostics suite",
    overview: [
      "Accredited Indian spine centers offer endoscopic discectomy, TLIF/ALIF spinal fusion, and artificial disc replacement guided by intraoperative neuro-monitoring.",
      "Because spine surgery depends heavily on exact imaging, MRI DICOM upload and a direct video consult with the operating surgeon are completed prior to travel.",
    ],
    includedInQuotes: [
      "Surgical team, neuro-monitoring (when indicated), and theater fees",
      "Approved spinal implants/instrumentation per written quote",
      "3–6 days inpatient stay and routine imaging/labs",
      "Guided walking and spine physiotherapy before discharge",
    ],
    recommendedDocuments: [
      "Recent MRI spine (cervical or lumbar) report & images",
      "Dynamic flexion/extension X-rays if available",
      "Neurology exam notes and current pain medications",
      "Passport bio-data page",
    ],
    faqs: [
      {
        question: "What is the cost range for spine surgery in India?",
        answer:
          "Single-level minimally invasive procedures such as microdiscectomy often start around $4,000–$6,000 USD, while instrumented spinal fusion or disc replacement typically ranges from $6,500 to $10,500 USD depending on levels and implants.",
      },
      {
        question: "Can I get a surgeon's opinion before flying to India?",
        answer:
          "Yes. You can upload your MRI reports in the secure CareMedTrips document vault and complete a video consultation directly with a verified spine surgeon before making travel plans.",
      },
    ],
  },
  {
    slug: "liver-transplant-india",
    title: "Liver Transplant in India",
    shortTitle: "Liver Transplant",
    specialty: "Hepatology & Liver Transplant",
    summary:
      "Living-donor liver transplantation programs at specialized JCI & NABH multi-organ transplant centers in India.",
    priceRangeUsd: "$28,000 – $42,000",
    hospitalStayDays: "18–25 days",
    totalTripDays: "60–90 days",
    typicalSavingsNote:
      "Ranges cover typical living-donor adult transplant packages; pediatric, acute liver failure, or extended ICU cases are quoted individually.",
    imageUrl: "/images/treatment-liver.jpg",
    imageAlt: "Serene modern hospital recovery suite overlooking green trees",
    overview: [
      "India is a global center for living-donor liver transplantation (LDLT), requiring strict legal, ethical, and blood-group/anatomical compatibility clearance under Indian transplant regulations.",
      "CareMedTrips coordinates pre-travel document checklists, donor evaluation scheduling, Visa Invitation Letters for both recipient and donor, and long-stay recovery planning.",
    ],
    includedInQuotes: [
      "Recipient and donor surgical evaluation & operating theater charges",
      "Dedicated transplant ICU stay and inpatient nursing",
      "Routine post-transplant labs and standard initial medications",
      "Structured hepatology follow-up prior to international travel",
    ],
    recommendedDocuments: [
      "Recent liver function panel, MELD score, and triphasic CT abdomen",
      "Endoscopy, hepatitis/viral serology, and cardiac clearance notes",
      "Living donor blood group, ID proof, and relationship documentation",
      "Passports for recipient, donor, and accompanying attendants",
    ],
    faqs: [
      {
        question: "Who can be a living liver donor in India?",
        answer:
          "Under Indian transplant law, living donors must generally be close blood relatives or spouses verified through official government/embassy documentation and approved by the hospital's authorization committee.",
      },
      {
        question: "How long must the recipient and donor stay in India?",
        answer:
          "Donors typically stay 3–4 weeks while recipients stay 8–12 weeks (60–90 days) for close liver-function monitoring and immunosuppression stabilization.",
      },
    ],
  },
  {
    slug: "ivf-fertility-india",
    title: "IVF & Fertility Treatment in India",
    shortTitle: "IVF & Fertility",
    specialty: "IVF & Fertility",
    summary:
      "Personalized IVF, ICSI, and fertility preservation cycles coordinated with accredited Indian reproductive medicine specialists.",
    priceRangeUsd: "$2,500 – $5,000",
    hospitalStayDays: "Outpatient",
    totalTripDays: "18–25 days",
    typicalSavingsNote:
      "Indicative ranges reflect a standard single IVF cycle. Additional options such as ICSI, PGT genetic testing, frozen embryo transfer, or medications are itemized on the hospital quote.",
    imageUrl: "/images/treatment-ivf.jpg",
    imageAlt: "Warm sunlit modern fertility and family wellness clinic lounge",
    overview: [
      "International couples can complete initial fertility consultations, baseline hormone review, and cycle timing remotely so in-country time in India stays focused and predictable.",
      "All procedures are performed directly at licensed fertility clinics and accredited hospitals following Indian ART regulatory standards.",
    ],
    includedInQuotes: [
      "Cycle monitoring ultrasounds and specialist consultations",
      "Egg retrieval, fertilization, and embryo transfer procedures",
      "Standard embryology lab charges (itemized in written quote)",
      "Hormonal support guidance and early beta-hCG follow-up plan",
    ],
    recommendedDocuments: [
      "AMH, FSH, LH, TSH, and prolactin lab results",
      "Recent pelvic ultrasound & semen analysis report",
      "Previous fertility cycle summaries (if any)",
      "Passports and marriage documentation (where required by Indian ART rules)",
    ],
    faqs: [
      {
        question: "How much does one IVF cycle cost in India?",
        answer:
          "A standard IVF cycle at accredited Indian fertility centers typically ranges from $2,500 to $5,000 USD depending on stimulation medication needs, ICSI, or optional genetic testing.",
      },
      {
        question: "How many days do I need to be in India for IVF?",
        answer:
          "Most patients stay around 18–25 days for ovarian stimulation, retrieval, and transfer, though starting initial monitoring locally can sometimes shorten the trip.",
      },
    ],
  },
];

export function getTreatmentBySlug(slug: string): TreatmentGuide | undefined {
  return TREATMENT_GUIDES.find((t) => t.slug === slug);
}

export const GENERAL_FAQS: TreatmentFaq[] = [
  {
    question: "How does CareMedTrips work for international patients?",
    answer:
      "Patients browse NMC/FRCS verified surgeons and JCI/NABH accredited hospitals openly, upload medical reports in a private document vault, book a direct video consultation, receive a written hospital quote, and settle deposits directly with the hospital. CareMedTrips coordinates Visa Invitation Letters (VIL), travel logistics, recovery hotels, and post-op follow-ups end-to-end.",
  },
  {
    question: "How are doctors and hospitals verified on CareMedTrips?",
    answer:
      "Every listed surgeon remains hidden until an Admin verifies their medical council registration (such as NMC), fellowships (such as FRCS/FACS where applicable), and hospital affiliation. Partner hospitals display verified accreditation status (JCI, NABH, and NABL lab accreditation).",
  },
  {
    question: "Do I pay CareMedTrips for my surgery or hospital deposit?",
    answer:
      "No. Treatment deposits and final hospital bills are paid directly to the accredited partner hospital under their written quote. CareMedTrips never collects surgical funds on behalf of a hospital.",
  },
  {
    question: "How do I get an Indian Medical Visa (e-Medical Visa)?",
    answer:
      "Once a treatment plan and quote are accepted, you upload passport details in the CareMedTrips patient portal. The partner hospital issues an official Visa Invitation Letter (VIL) addressed to the Indian Embassy or e-Visa portal, which supports your Medical Visa and up to two Medical Attendant Visas.",
  },
  {
    question: "Are indicative USD prices guaranteed?",
    answer:
      "Prices shown in the directory and treatment guides are indicative ranges to help you compare transparently. An exact, itemized written quote—covering inclusions, exclusions, implant choices, and deposit requirements—is issued directly by the hospital after your surgeon reviews your records.",
  },
  {
    question: "Can I speak with the surgeon before traveling to India?",
    answer:
      "Yes. You can book a timezone-aware video consultation directly from a verified surgeon's profile, share scans privately beforehand, and ask questions about procedure options, recovery time, and expected stay.",
  },
  {
    question: "What languages do partner hospitals and doctors support?",
    answer:
      "Consultations are conducted in English and many surgeons and international desks also speak Hindi, Arabic, French, Swahili, Marathi, Gujarati, Tamil, and other regional/international languages. You can filter the directory by language.",
  },
  {
    question: "What happens after I return home from India?",
    answer:
      "Your CareMedTrips portal keeps your discharge summary, reports, and post-op follow-up schedule in one place, allowing you to book virtual follow-up check-ins with your surgeon and receive automated reminders.",
  },
];
