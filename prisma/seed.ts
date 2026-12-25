import bcrypt from "bcryptjs";
import {
  AgentCommissionModel,
  AgentType,
  CommissionType,
  CredentialType,
  HospitalContactRole,
  LinkCategory,
  LinkEntityType,
  MediaEntityType,
  MediaRole,
  PrismaClient,
  ReviewStatus,
  UserRole,
} from "@prisma/client";

const prisma = new PrismaClient();

function timeUtc(hours: number, minutes = 0): Date {
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return new Date(`1970-01-01T${hh}:${mm}:00.000Z`);
}

async function main() {
  // ── 1. Hospitals (Mumbai & Chennai, JCI + NABH accredited) ─────────────────
  const mumbaiHospital = await prisma.hospital.upsert({
    where: { slug: "sahyadri-international-mumbai" },
    update: {
      name: "Sahyadri International Medical Centre",
      city: "Mumbai",
      state: "Maharashtra",
      countryCode: "IN",
      addressLine: "Plot 14, Bandra Kurla Complex",
      postalCode: "400051",
      latitude: 19.0653,
      longitude: 72.8687,
      jciAccredited: true,
      nabhAccredited: true,
      nablLabAccredited: true,
      totalBeds: 620,
      icuBeds: 110,
      hasIntlPatientWing: true,
      hasDedicatedBloodBank: true,
      has24x7Emergency: true,
      languagesSupported: ["en", "hi", "mr", "ar", "fr"],
      intlDeskPhoneE164: "+912240001100",
      emergencyPhoneE164: "+912240001199",
      paymentInstructionsJson: {
        beneficiaryName: "Sahyadri International Medical Centre Pvt Ltd",
        bankName: "HDFC Bank Ltd",
        branch: "Bandra Kurla Complex, Mumbai",
        swiftCode: "HDFCINBBXXX",
        accountNumber: "SAMPLE-000102030405",
        ifscCode: "HDFC0000240",
        supportedCurrencies: ["USD", "EUR", "GBP", "AED", "INR"],
        depositNotes:
          "Include Case ID in the wire remittance reference. Placeholder details for local development only.",
      },
      summary:
        "Quaternary-care JCI and NABH accredited flagship hospital in Mumbai with dedicated international patient wings, robotic surgery suites, and 24x7 multilingual concierge support.",
      establishedYear: 2004,
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "10000000-0000-4000-8000-000000000001",
      slug: "sahyadri-international-mumbai",
      name: "Sahyadri International Medical Centre",
      city: "Mumbai",
      state: "Maharashtra",
      countryCode: "IN",
      addressLine: "Plot 14, Bandra Kurla Complex",
      postalCode: "400051",
      latitude: 19.0653,
      longitude: 72.8687,
      jciAccredited: true,
      nabhAccredited: true,
      nablLabAccredited: true,
      totalBeds: 620,
      icuBeds: 110,
      hasIntlPatientWing: true,
      hasDedicatedBloodBank: true,
      has24x7Emergency: true,
      languagesSupported: ["en", "hi", "mr", "ar", "fr"],
      intlDeskPhoneE164: "+912240001100",
      emergencyPhoneE164: "+912240001199",
      paymentInstructionsJson: {
        beneficiaryName: "Sahyadri International Medical Centre Pvt Ltd",
        bankName: "HDFC Bank Ltd",
        branch: "Bandra Kurla Complex, Mumbai",
        swiftCode: "HDFCINBBXXX",
        accountNumber: "SAMPLE-000102030405",
        ifscCode: "HDFC0000240",
        supportedCurrencies: ["USD", "EUR", "GBP", "AED", "INR"],
        depositNotes:
          "Include Case ID in the wire remittance reference. Placeholder details for local development only.",
      },
      summary:
        "Quaternary-care JCI and NABH accredited flagship hospital in Mumbai with dedicated international patient wings, robotic surgery suites, and 24x7 multilingual concierge support.",
      establishedYear: 2004,
      isVerified: true,
      isActive: true,
    },
  });

  const chennaiHospital = await prisma.hospital.upsert({
    where: { slug: "coromandel-heart-ortho-chennai" },
    update: {
      name: "Coromandel Institute of Heart & Orthopaedics",
      city: "Chennai",
      state: "Tamil Nadu",
      countryCode: "IN",
      addressLine: "22 Greams Lane, Thousand Lights",
      postalCode: "600006",
      latitude: 13.0604,
      longitude: 80.2496,
      jciAccredited: true,
      nabhAccredited: true,
      nablLabAccredited: true,
      totalBeds: 540,
      icuBeds: 96,
      hasIntlPatientWing: true,
      hasDedicatedBloodBank: true,
      has24x7Emergency: true,
      languagesSupported: ["en", "ta", "hi", "ar", "bn", "sw"],
      intlDeskPhoneE164: "+914440002200",
      emergencyPhoneE164: "+914440002299",
      paymentInstructionsJson: {
        beneficiaryName: "Coromandel Institute of Heart & Orthopaedics Ltd",
        bankName: "ICICI Bank Ltd",
        branch: "Nungambakkam, Chennai",
        swiftCode: "ICICINBBCTS",
        accountNumber: "SAMPLE-000908070605",
        ifscCode: "ICIC0000009",
        supportedCurrencies: ["USD", "GBP", "EUR", "SGD", "INR"],
        depositNotes:
          "Wire transfers require pre-advised Case ID for automated reconciliation. Placeholder details for local development only.",
      },
      summary:
        "High-volume JCI and NABH accredited cardiac and orthopaedic referral hospital in Chennai serving international patients across Africa, the Middle East, and South Asia.",
      establishedYear: 1998,
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "10000000-0000-4000-8000-000000000002",
      slug: "coromandel-heart-ortho-chennai",
      name: "Coromandel Institute of Heart & Orthopaedics",
      city: "Chennai",
      state: "Tamil Nadu",
      countryCode: "IN",
      addressLine: "22 Greams Lane, Thousand Lights",
      postalCode: "600006",
      latitude: 13.0604,
      longitude: 80.2496,
      jciAccredited: true,
      nabhAccredited: true,
      nablLabAccredited: true,
      totalBeds: 540,
      icuBeds: 96,
      hasIntlPatientWing: true,
      hasDedicatedBloodBank: true,
      has24x7Emergency: true,
      languagesSupported: ["en", "ta", "hi", "ar", "bn", "sw"],
      intlDeskPhoneE164: "+914440002200",
      emergencyPhoneE164: "+914440002299",
      paymentInstructionsJson: {
        beneficiaryName: "Coromandel Institute of Heart & Orthopaedics Ltd",
        bankName: "ICICI Bank Ltd",
        branch: "Nungambakkam, Chennai",
        swiftCode: "ICICINBBCTS",
        accountNumber: "SAMPLE-000908070605",
        ifscCode: "ICIC0000009",
        supportedCurrencies: ["USD", "GBP", "EUR", "SGD", "INR"],
        depositNotes:
          "Wire transfers require pre-advised Case ID for automated reconciliation. Placeholder details for local development only.",
      },
      summary:
        "High-volume JCI and NABH accredited cardiac and orthopaedic referral hospital in Chennai serving international patients across Africa, the Middle East, and South Asia.",
      establishedYear: 1998,
      isVerified: true,
      isActive: true,
    },
  });

  // ── 2. Hospital Contacts (INTL_DESK, FINANCE, BILLING, EMERGENCY) ─────────
  const hospitalContacts = [
    // Mumbai
    {
      id: "11000000-0000-4000-8000-000000000001",
      hospitalId: mumbaiHospital.id,
      roleType: HospitalContactRole.INTL_DESK,
      contactName: "Meera Nair",
      designation: "Head of International Patient Services",
      email: "intl.desk@sahyadri-med.example.com",
      phoneE164: "+912240001101",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000002",
      hospitalId: mumbaiHospital.id,
      roleType: HospitalContactRole.FINANCE,
      contactName: "Vikram Kulkarni",
      designation: "VP Finance & Partner Settlements",
      email: "finance@sahyadri-med.example.com",
      phoneE164: "+912240001102",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000003",
      hospitalId: mumbaiHospital.id,
      roleType: HospitalContactRole.BILLING,
      contactName: "Ananya Joshi",
      designation: "International Billing Manager",
      email: "billing@sahyadri-med.example.com",
      phoneE164: "+912240001103",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000004",
      hospitalId: mumbaiHospital.id,
      roleType: HospitalContactRole.EMERGENCY,
      contactName: "Emergency Command Desk",
      designation: "24x7 Triage & Ambulance Dispatch",
      email: "er@sahyadri-med.example.com",
      phoneE164: "+912240001199",
      isPrimary: true,
    },
    // Chennai
    {
      id: "11000000-0000-4000-8000-000000000005",
      hospitalId: chennaiHospital.id,
      roleType: HospitalContactRole.INTL_DESK,
      contactName: "Priya Subramanian",
      designation: "Director, International Care",
      email: "intl.desk@coromandel-med.example.com",
      phoneE164: "+914440002201",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000006",
      hospitalId: chennaiHospital.id,
      roleType: HospitalContactRole.FINANCE,
      contactName: "Suresh Iyer",
      designation: "General Manager, Finance",
      email: "finance@coromandel-med.example.com",
      phoneE164: "+914440002202",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000007",
      hospitalId: chennaiHospital.id,
      roleType: HospitalContactRole.BILLING,
      contactName: "Divya Krishnan",
      designation: "Lead Billing Coordinator",
      email: "billing@coromandel-med.example.com",
      phoneE164: "+914440002203",
      isPrimary: true,
    },
    {
      id: "11000000-0000-4000-8000-000000000008",
      hospitalId: chennaiHospital.id,
      roleType: HospitalContactRole.EMERGENCY,
      contactName: "24x7 Cardiac & Trauma ER",
      designation: "Emergency Response Desk",
      email: "er@coromandel-med.example.com",
      phoneE164: "+914440002299",
      isPrimary: true,
    },
  ];

  for (const contact of hospitalContacts) {
    await prisma.hospitalContact.upsert({
      where: { id: contact.id },
      update: { ...contact, isActive: true },
      create: { ...contact, isActive: true },
    });
  }

  // ── 3. Verified Doctors (Orthopedics & Cardiac Surgery) ────────────────────
  const drArjun = await prisma.doctor.upsert({
    where: { slug: "dr-arjun-mehta-orthopedics" },
    update: {
      fullName: "Dr. Arjun Mehta",
      title: "Director, Robotic Joint Replacement & Adult Reconstruction",
      primarySpecialty: "Orthopedics",
      subSpecialties: [
        "Robotic Knee Replacement",
        "Direct Anterior Hip Replacement",
        "Revision Arthroplasty",
      ],
      bio: "Fellowship-trained joint replacement surgeon with 19 years of experience specializing in robotic-assisted knee and hip arthroplasty for complex international cases.",
      registrationNumber: "MMC-2007-04821",
      registrationCouncil: "National Medical Commission (MMC)",
      yearsExperience: 19,
      languagesSpoken: ["en", "hi", "gu"],
      consultationFeeUsd: 75.0,
      avgRating: 4.9,
      reviewCount: 1,
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "20000000-0000-4000-8000-000000000001",
      slug: "dr-arjun-mehta-orthopedics",
      fullName: "Dr. Arjun Mehta",
      title: "Director, Robotic Joint Replacement & Adult Reconstruction",
      primarySpecialty: "Orthopedics",
      subSpecialties: [
        "Robotic Knee Replacement",
        "Direct Anterior Hip Replacement",
        "Revision Arthroplasty",
      ],
      bio: "Fellowship-trained joint replacement surgeon with 19 years of experience specializing in robotic-assisted knee and hip arthroplasty for complex international cases.",
      registrationNumber: "MMC-2007-04821",
      registrationCouncil: "National Medical Commission (MMC)",
      yearsExperience: 19,
      languagesSpoken: ["en", "hi", "gu"],
      consultationFeeUsd: 75.0,
      avgRating: 4.9,
      reviewCount: 1,
      isVerified: true,
      isActive: true,
    },
  });

  const drKavitha = await prisma.doctor.upsert({
    where: { slug: "dr-kavitha-sundaram-cardiac-surgery" },
    update: {
      fullName: "Dr. Kavitha Sundaram",
      title: "Chief of Adult Cardiac Surgery & Minimally Invasive Valve Care",
      primarySpecialty: "Cardiac Surgery",
      subSpecialties: [
        "Off-Pump CABG",
        "Minimally Invasive Mitral Valve Repair",
        "Aortic Root Surgery",
      ],
      bio: "Senior cardiothoracic surgeon performing over 420 beating-heart coronary bypass and minimally invasive valve procedures annually with international outcome benchmarking.",
      registrationNumber: "TNMC-2005-19304",
      registrationCouncil: "National Medical Commission (TNMC)",
      yearsExperience: 21,
      languagesSpoken: ["en", "ta", "hi"],
      consultationFeeUsd: 95.0,
      avgRating: 4.95,
      reviewCount: 1,
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "20000000-0000-4000-8000-000000000002",
      slug: "dr-kavitha-sundaram-cardiac-surgery",
      fullName: "Dr. Kavitha Sundaram",
      title: "Chief of Adult Cardiac Surgery & Minimally Invasive Valve Care",
      primarySpecialty: "Cardiac Surgery",
      subSpecialties: [
        "Off-Pump CABG",
        "Minimally Invasive Mitral Valve Repair",
        "Aortic Root Surgery",
      ],
      bio: "Senior cardiothoracic surgeon performing over 420 beating-heart coronary bypass and minimally invasive valve procedures annually with international outcome benchmarking.",
      registrationNumber: "TNMC-2005-19304",
      registrationCouncil: "National Medical Commission (TNMC)",
      yearsExperience: 21,
      languagesSpoken: ["en", "ta", "hi"],
      consultationFeeUsd: 95.0,
      avgRating: 4.95,
      reviewCount: 1,
      isVerified: true,
      isActive: true,
    },
  });

  const drRohan = await prisma.doctor.upsert({
    where: { slug: "dr-rohan-deshmukh-orthopedics" },
    update: {
      fullName: "Dr. Rohan Deshmukh",
      title: "Senior Consultant, Complex Spine & Sports Orthopaedics",
      primarySpecialty: "Orthopedics",
      subSpecialties: [
        "Minimally Invasive Spine Fusion",
        "ACL Reconstruction",
        "Deformity Correction",
      ],
      bio: "Orthopaedic spine and sports medicine specialist focused on rapid-recovery endoscopic spinal surgery and arthroscopic reconstruction.",
      registrationNumber: "MMC-2011-77412",
      registrationCouncil: "National Medical Commission (MMC)",
      yearsExperience: 14,
      languagesSpoken: ["en", "hi", "mr"],
      consultationFeeUsd: 65.0,
      avgRating: 4.8,
      reviewCount: 0,
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "20000000-0000-4000-8000-000000000003",
      slug: "dr-rohan-deshmukh-orthopedics",
      fullName: "Dr. Rohan Deshmukh",
      title: "Senior Consultant, Complex Spine & Sports Orthopaedics",
      primarySpecialty: "Orthopedics",
      subSpecialties: [
        "Minimally Invasive Spine Fusion",
        "ACL Reconstruction",
        "Deformity Correction",
      ],
      bio: "Orthopaedic spine and sports medicine specialist focused on rapid-recovery endoscopic spinal surgery and arthroscopic reconstruction.",
      registrationNumber: "MMC-2011-77412",
      registrationCouncil: "National Medical Commission (MMC)",
      yearsExperience: 14,
      languagesSpoken: ["en", "hi", "mr"],
      consultationFeeUsd: 65.0,
      avgRating: 4.8,
      reviewCount: 0,
      isVerified: true,
      isActive: true,
    },
  });

  // ── 4. Doctor–Hospital links (Dr. Arjun practices at BOTH hospitals) ───────
  const doctorHospitalLinks = [
    {
      doctorId: drArjun.id,
      hospitalId: mumbaiHospital.id,
      department: "Orthopaedics & Joint Replacement",
      roleTitle: "Director & Lead Surgeon",
      isPrimary: true,
    },
    {
      doctorId: drArjun.id,
      hospitalId: chennaiHospital.id,
      department: "Visiting Arthroplasty Unit",
      roleTitle: "Visiting Senior Consultant",
      isPrimary: false,
    },
    {
      doctorId: drKavitha.id,
      hospitalId: chennaiHospital.id,
      department: "Cardiothoracic & Vascular Surgery",
      roleTitle: "Chief Cardiac Surgeon",
      isPrimary: true,
    },
    {
      doctorId: drRohan.id,
      hospitalId: mumbaiHospital.id,
      department: "Spine & Sports Orthopaedics",
      roleTitle: "Senior Consultant",
      isPrimary: true,
    },
  ];

  for (const link of doctorHospitalLinks) {
    await prisma.doctorHospital.upsert({
      where: {
        doctorId_hospitalId: {
          doctorId: link.doctorId,
          hospitalId: link.hospitalId,
        },
      },
      update: { ...link, isActive: true },
      create: { ...link, isActive: true },
    });
  }

  // ── 5. Doctor Credentials (MBBS, MS/MCh, FRCS/FACS, NMC license) ───────────
  const credentials = [
    // Dr. Arjun Mehta
    {
      id: "21000000-0000-4000-8000-000000000001",
      doctorId: drArjun.id,
      credentialType: CredentialType.DEGREE,
      title: "MBBS",
      institution: "Seth G.S. Medical College & KEM Hospital, Mumbai",
      countryCode: "IN",
      yearAwarded: 2003,
      credentialId: "MBBS-KEM-2003-114",
      isVerified: true,
      sortOrder: 1,
    },
    {
      id: "21000000-0000-4000-8000-000000000002",
      doctorId: drArjun.id,
      credentialType: CredentialType.DEGREE,
      title: "MS (Orthopaedics)",
      institution: "All India Institute of Medical Sciences (AIIMS), New Delhi",
      countryCode: "IN",
      yearAwarded: 2007,
      credentialId: "MS-ORTHO-2007-082",
      isVerified: true,
      sortOrder: 2,
    },
    {
      id: "21000000-0000-4000-8000-000000000003",
      doctorId: drArjun.id,
      credentialType: CredentialType.FELLOWSHIP,
      title: "FRCS (Trauma & Orthopaedics)",
      institution: "Royal College of Surgeons of England",
      countryCode: "GB",
      yearAwarded: 2011,
      credentialId: "RCS-FRCS-88412",
      verificationUrl: "https://www.rcseng.ac.uk/",
      isVerified: true,
      sortOrder: 3,
    },
    {
      id: "21000000-0000-4000-8000-000000000004",
      doctorId: drArjun.id,
      credentialType: CredentialType.LICENSE,
      title: "NMC Permanent Medical Registration",
      institution: "National Medical Commission (Maharashtra Medical Council)",
      countryCode: "IN",
      yearAwarded: 2007,
      credentialId: "MMC-2007-04821",
      verificationUrl: "https://www.nmc.org.in/",
      isVerified: true,
      sortOrder: 4,
    },
    // Dr. Kavitha Sundaram
    {
      id: "21000000-0000-4000-8000-000000000005",
      doctorId: drKavitha.id,
      credentialType: CredentialType.DEGREE,
      title: "MBBS",
      institution: "Madras Medical College, Chennai",
      countryCode: "IN",
      yearAwarded: 2000,
      credentialId: "MBBS-MMC-2000-059",
      isVerified: true,
      sortOrder: 1,
    },
    {
      id: "21000000-0000-4000-8000-000000000006",
      doctorId: drKavitha.id,
      credentialType: CredentialType.DEGREE,
      title: "MCh (Cardiothoracic & Vascular Surgery)",
      institution: "Sree Chitra Tirunal Institute (SCTIMST), Trivandrum",
      countryCode: "IN",
      yearAwarded: 2005,
      credentialId: "MCH-CTVS-2005-019",
      isVerified: true,
      sortOrder: 2,
    },
    {
      id: "21000000-0000-4000-8000-000000000007",
      doctorId: drKavitha.id,
      credentialType: CredentialType.FELLOWSHIP,
      title: "FACS (Fellow of the American College of Surgeons)",
      institution: "American College of Surgeons",
      countryCode: "US",
      yearAwarded: 2012,
      credentialId: "ACS-FACS-71920",
      verificationUrl: "https://www.facs.org/",
      isVerified: true,
      sortOrder: 3,
    },
    {
      id: "21000000-0000-4000-8000-000000000008",
      doctorId: drKavitha.id,
      credentialType: CredentialType.LICENSE,
      title: "NMC Permanent Medical Registration",
      institution: "National Medical Commission (Tamil Nadu Medical Council)",
      countryCode: "IN",
      yearAwarded: 2005,
      credentialId: "TNMC-2005-19304",
      verificationUrl: "https://www.nmc.org.in/",
      isVerified: true,
      sortOrder: 4,
    },
    // Dr. Rohan Deshmukh
    {
      id: "21000000-0000-4000-8000-000000000009",
      doctorId: drRohan.id,
      credentialType: CredentialType.DEGREE,
      title: "MBBS",
      institution: "Grant Medical College & JJ Hospital, Mumbai",
      countryCode: "IN",
      yearAwarded: 2007,
      credentialId: "MBBS-GMC-2007-231",
      isVerified: true,
      sortOrder: 1,
    },
    {
      id: "21000000-0000-4000-8000-000000000010",
      doctorId: drRohan.id,
      credentialType: CredentialType.DEGREE,
      title: "MS (Orthopaedics)",
      institution: "King Edward Memorial Hospital, Mumbai",
      countryCode: "IN",
      yearAwarded: 2011,
      credentialId: "MS-ORTHO-2011-447",
      isVerified: true,
      sortOrder: 2,
    },
    {
      id: "21000000-0000-4000-8000-000000000011",
      doctorId: drRohan.id,
      credentialType: CredentialType.FELLOWSHIP,
      title: "FRCS (Ortho) — Spine Surgery Fellowship",
      institution: "Royal College of Physicians and Surgeons of Glasgow",
      countryCode: "GB",
      yearAwarded: 2015,
      credentialId: "RCPSG-FRCS-55108",
      verificationUrl: "https://rcpsg.ac.uk/",
      isVerified: true,
      sortOrder: 3,
    },
    {
      id: "21000000-0000-4000-8000-000000000012",
      doctorId: drRohan.id,
      credentialType: CredentialType.LICENSE,
      title: "NMC Permanent Medical Registration",
      institution: "National Medical Commission (Maharashtra Medical Council)",
      countryCode: "IN",
      yearAwarded: 2011,
      credentialId: "MMC-2011-77412",
      verificationUrl: "https://www.nmc.org.in/",
      isVerified: true,
      sortOrder: 4,
    },
  ];

  for (const cred of credentials) {
    await prisma.doctorCredential.upsert({
      where: { id: cred.id },
      update: cred,
      create: cred,
    });
  }

  // ── 6. Procedure Volumes ───────────────────────────────────────────────────
  const volumes = [
    {
      id: "22000000-0000-4000-8000-000000000001",
      doctorId: drArjun.id,
      procedureName: "Robotic Total Knee Replacement (TKR)",
      specialty: "Orthopedics",
      totalPerformed: 4200,
      annualVolume: 380,
      successRatePct: 98.4,
      avgHospitalStayDays: 4.0,
      dataSource: "Hospital Surgical Audit Log",
      asOfYear: 2025,
      isVerified: true,
    },
    {
      id: "22000000-0000-4000-8000-000000000002",
      doctorId: drArjun.id,
      procedureName: "Total Hip Replacement (THR)",
      specialty: "Orthopedics",
      totalPerformed: 2150,
      annualVolume: 195,
      successRatePct: 97.9,
      avgHospitalStayDays: 4.5,
      dataSource: "Hospital Surgical Audit Log",
      asOfYear: 2025,
      isVerified: true,
    },
    {
      id: "22000000-0000-4000-8000-000000000003",
      doctorId: drKavitha.id,
      procedureName: "Off-Pump Coronary Artery Bypass Grafting (CABG)",
      specialty: "Cardiac Surgery",
      totalPerformed: 5100,
      annualVolume: 420,
      successRatePct: 98.7,
      avgHospitalStayDays: 6.5,
      dataSource: "CTVS Outcome Registry",
      asOfYear: 2025,
      isVerified: true,
    },
    {
      id: "22000000-0000-4000-8000-000000000004",
      doctorId: drKavitha.id,
      procedureName: "Minimally Invasive Mitral Valve Repair",
      specialty: "Cardiac Surgery",
      totalPerformed: 1480,
      annualVolume: 135,
      successRatePct: 97.2,
      avgHospitalStayDays: 6.0,
      dataSource: "CTVS Outcome Registry",
      asOfYear: 2025,
      isVerified: true,
    },
    {
      id: "22000000-0000-4000-8000-000000000005",
      doctorId: drRohan.id,
      procedureName: "Minimally Invasive Lumbar Fusion (MIS-TLIF)",
      specialty: "Orthopedics",
      totalPerformed: 1260,
      annualVolume: 140,
      successRatePct: 96.5,
      avgHospitalStayDays: 3.5,
      dataSource: "Hospital Surgical Audit Log",
      asOfYear: 2025,
      isVerified: true,
    },
  ];

  for (const volume of volumes) {
    await prisma.doctorProcedureVolume.upsert({
      where: { id: volume.id },
      update: volume,
      create: volume,
    });
  }

  // ── 7. Treatment Packages ──────────────────────────────────────────────────
  const packages = [
    {
      id: "23000000-0000-4000-8000-000000000001",
      doctorId: drArjun.id,
      hospitalId: mumbaiHospital.id,
      title: "Unilateral Robotic Total Knee Replacement",
      specialty: "Orthopedics",
      description:
        "All-inclusive robotic-assisted TKR package with imported titanium implant, inpatient physiotherapy, and private recovery suite.",
      priceMinUsd: 6200,
      priceMaxUsd: 7800,
      currency: "USD",
      estimatedStayDays: 5,
      inclusions: [
        "Surgeon & anaesthetist fees",
        "Private room for 4 nights",
        "Standard USFDA-approved knee implant",
        "Inpatient physiotherapy sessions",
        "Airport pickup & drop-off",
      ],
      exclusions: [
        "Extended ICU stay beyond protocol",
        "Outpatient medications after discharge",
        "Companion accommodation outside hospital",
      ],
      defaultDocChecklist: [
        "Standing X-ray both knees (AP & Lateral)",
        "Recent CBC, HbA1c, and creatinine panel",
        "Current medication list",
        "Passport bio page",
      ],
      isActive: true,
    },
    {
      id: "23000000-0000-4000-8000-000000000002",
      doctorId: drKavitha.id,
      hospitalId: chennaiHospital.id,
      title: "Off-Pump CABG (Triple Vessel Bypass)",
      specialty: "Cardiac Surgery",
      description:
        "Comprehensive beating-heart coronary artery bypass package including ICU care, cardiac rehab initiation, and international desk coordination.",
      priceMinUsd: 7900,
      priceMaxUsd: 10500,
      currency: "USD",
      estimatedStayDays: 7,
      inclusions: [
        "Lead cardiac surgeon & OT team fees",
        "2 nights Cardiac ICU + 5 nights private room",
        "Pre-op anaesthesia clearance & routine labs",
        "Post-op physiotherapy & diet counseling",
      ],
      exclusions: [
        "Diagnostic coronary angiogram if not previously completed",
        "Additional valve procedures",
        "Post-discharge hotel stay",
      ],
      defaultDocChecklist: [
        "Recent Coronary Angiogram report & DICOM/video",
        "2D Echocardiogram report (last 3 months)",
        "ECG & blood work panel",
        "Passport bio page",
      ],
      isActive: true,
    },
    {
      id: "23000000-0000-4000-8000-000000000003",
      doctorId: drRohan.id,
      hospitalId: mumbaiHospital.id,
      title: "Minimally Invasive Lumbar Fusion (MIS-TLIF)",
      specialty: "Orthopedics",
      description:
        "Single-level endoscopic/MIS lumbar decompression and fusion with neuromonitoring and early mobilization protocol.",
      priceMinUsd: 6800,
      priceMaxUsd: 8900,
      currency: "USD",
      estimatedStayDays: 4,
      inclusions: [
        "Surgeon & intraoperative neuromonitoring fees",
        "Titanium pedicle screw & cage implants",
        "Private room for 3 nights",
        "Early mobilization physiotherapy",
      ],
      exclusions: [
        "Multi-level instrumentation beyond 1 level",
        "Pre-existing comorbidity stabilization",
      ],
      defaultDocChecklist: [
        "Lumbar Spine MRI (last 6 months)",
        "Flexion-extension lumbar X-ray",
        "Neurological summary from referring physician",
      ],
      isActive: true,
    },
  ];

  for (const pkg of packages) {
    await prisma.treatmentPackage.upsert({
      where: { id: pkg.id },
      update: pkg,
      create: pkg,
    });
  }

  // ── 8. Doctor Availability (Mon–Fri in Asia/Kolkata, end > start) ──────────
  const availabilityRows = [
    // Dr. Arjun Mehta: Mon-Thu Mumbai (09:00-13:00), Fri Chennai (10:00-14:00)
    ...([1, 2, 3, 4] as const).map((day) => ({
      id: `24000000-0000-4000-8000-00000000001${day}`,
      doctorId: drArjun.id,
      hospitalId: mumbaiHospital.id,
      dayOfWeek: day,
      startTimeLocal: timeUtc(9, 0),
      endTimeLocal: timeUtc(13, 0),
      slotDurationMins: 30,
      timezone: "Asia/Kolkata",
      isActive: true,
    })),
    {
      id: "24000000-0000-4000-8000-000000000015",
      doctorId: drArjun.id,
      hospitalId: chennaiHospital.id,
      dayOfWeek: 5,
      startTimeLocal: timeUtc(10, 0),
      endTimeLocal: timeUtc(14, 0),
      slotDurationMins: 30,
      timezone: "Asia/Kolkata",
      isActive: true,
    },
    // Dr. Kavitha Sundaram: Mon-Fri Chennai (14:00-18:00)
    ...([1, 2, 3, 4, 5] as const).map((day) => ({
      id: `24000000-0000-4000-8000-00000000002${day}`,
      doctorId: drKavitha.id,
      hospitalId: chennaiHospital.id,
      dayOfWeek: day,
      startTimeLocal: timeUtc(14, 0),
      endTimeLocal: timeUtc(18, 0),
      slotDurationMins: 30,
      timezone: "Asia/Kolkata",
      isActive: true,
    })),
    // Dr. Rohan Deshmukh: Mon-Fri Mumbai (10:00-16:00)
    ...([1, 2, 3, 4, 5] as const).map((day) => ({
      id: `24000000-0000-4000-8000-00000000003${day}`,
      doctorId: drRohan.id,
      hospitalId: mumbaiHospital.id,
      dayOfWeek: day,
      startTimeLocal: timeUtc(10, 0),
      endTimeLocal: timeUtc(16, 0),
      slotDurationMins: 30,
      timezone: "Asia/Kolkata",
      isActive: true,
    })),
  ];

  for (const avail of availabilityRows) {
    await prisma.doctorAvailability.upsert({
      where: { id: avail.id },
      update: avail,
      create: avail,
    });
  }

  // ── 9. Media Assets (placeholder keys; max 1 primary per entity/type/role) ─
  const mediaAssets = [
    {
      id: "25000000-0000-4000-8000-000000000001",
      entityType: MediaEntityType.HOSPITAL,
      entityId: mumbaiHospital.id,
      role: MediaRole.COVER,
      storageKey: "hospitals/sahyadri-mumbai/cover-main.webp",
      mimeType: "image/webp",
      widthPx: 1600,
      heightPx: 900,
      altText: "Sahyadri International Medical Centre Mumbai exterior",
      sortOrder: 0,
      isPrimary: true,
    },
    {
      id: "25000000-0000-4000-8000-000000000002",
      entityType: MediaEntityType.HOSPITAL,
      entityId: mumbaiHospital.id,
      role: MediaRole.ACCREDITATION,
      storageKey: "hospitals/sahyadri-mumbai/jci-seal.png",
      mimeType: "image/png",
      widthPx: 400,
      heightPx: 400,
      altText: "JCI Gold Seal Accreditation",
      sortOrder: 0,
      isPrimary: true,
    },
    {
      id: "25000000-0000-4000-8000-000000000003",
      entityType: MediaEntityType.HOSPITAL,
      entityId: chennaiHospital.id,
      role: MediaRole.COVER,
      storageKey: "hospitals/coromandel-chennai/cover-main.webp",
      mimeType: "image/webp",
      widthPx: 1600,
      heightPx: 900,
      altText: "Coromandel Institute of Heart & Orthopaedics Chennai campus",
      sortOrder: 0,
      isPrimary: true,
    },
    {
      id: "25000000-0000-4000-8000-000000000004",
      entityType: MediaEntityType.DOCTOR,
      entityId: drArjun.id,
      role: MediaRole.AVATAR,
      storageKey: "doctors/arjun-mehta/avatar.webp",
      mimeType: "image/webp",
      widthPx: 600,
      heightPx: 600,
      altText: "Portrait of Dr. Arjun Mehta",
      sortOrder: 0,
      isPrimary: true,
    },
    {
      id: "25000000-0000-4000-8000-000000000005",
      entityType: MediaEntityType.DOCTOR,
      entityId: drKavitha.id,
      role: MediaRole.AVATAR,
      storageKey: "doctors/kavitha-sundaram/avatar.webp",
      mimeType: "image/webp",
      widthPx: 600,
      heightPx: 600,
      altText: "Portrait of Dr. Kavitha Sundaram",
      sortOrder: 0,
      isPrimary: true,
    },
    {
      id: "25000000-0000-4000-8000-000000000006",
      entityType: MediaEntityType.DOCTOR,
      entityId: drRohan.id,
      role: MediaRole.AVATAR,
      storageKey: "doctors/rohan-deshmukh/avatar.webp",
      mimeType: "image/webp",
      widthPx: 600,
      heightPx: 600,
      altText: "Portrait of Dr. Rohan Deshmukh",
      sortOrder: 0,
      isPrimary: true,
    },
  ];

  for (const asset of mediaAssets) {
    await prisma.mediaAsset.upsert({
      where: { storageKey: asset.storageKey },
      update: asset,
      create: asset,
    });
  }

  // ── 10. External Links (all https://) ──────────────────────────────────────
  const externalLinks = [
    {
      entityType: LinkEntityType.HOSPITAL,
      entityId: mumbaiHospital.id,
      category: LinkCategory.WEBSITE,
      label: "Official Hospital Website",
      url: "https://sahyadri-med.example.com",
      isVerified: true,
      sortOrder: 0,
    },
    {
      entityType: LinkEntityType.HOSPITAL,
      entityId: chennaiHospital.id,
      category: LinkCategory.WEBSITE,
      label: "Official Hospital Website",
      url: "https://coromandel-med.example.com",
      isVerified: true,
      sortOrder: 0,
    },
    {
      entityType: LinkEntityType.DOCTOR,
      entityId: drArjun.id,
      category: LinkCategory.NMC_REGISTRY,
      label: "NMC Registration Verification",
      url: "https://www.nmc.org.in/information-desk/indian-medical-register/",
      isVerified: true,
      sortOrder: 0,
    },
    {
      entityType: LinkEntityType.DOCTOR,
      entityId: drArjun.id,
      category: LinkCategory.PUBMED,
      label: "PubMed Publications",
      url: "https://pubmed.ncbi.nlm.nih.gov/?term=Arjun+Mehta+Arthroplasty",
      isVerified: true,
      sortOrder: 1,
    },
    {
      entityType: LinkEntityType.DOCTOR,
      entityId: drKavitha.id,
      category: LinkCategory.NMC_REGISTRY,
      label: "NMC Registration Verification",
      url: "https://www.nmc.org.in/information-desk/indian-medical-register/",
      isVerified: true,
      sortOrder: 0,
    },
    {
      entityType: LinkEntityType.DOCTOR,
      entityId: drKavitha.id,
      category: LinkCategory.PUBMED,
      label: "PubMed Publications",
      url: "https://pubmed.ncbi.nlm.nih.gov/?term=Kavitha+Sundaram+CABG",
      isVerified: true,
      sortOrder: 1,
    },
    {
      entityType: LinkEntityType.DOCTOR,
      entityId: drRohan.id,
      category: LinkCategory.CLINICAL_PROFILE,
      label: "Hospital Clinical Profile",
      url: "https://sahyadri-med.example.com/doctors/rohan-deshmukh",
      isVerified: true,
      sortOrder: 0,
    },
  ];

  for (const link of externalLinks) {
    await prisma.externalLink.upsert({
      where: {
        idx_external_links_unique_url: {
          entityType: link.entityType,
          entityId: link.entityId,
          url: link.url,
        },
      },
      update: { ...link, isActive: true },
      create: { ...link, isActive: true },
    });
  }

  // ── 11. Published Verified Reviews (2) ─────────────────────────────────────
  const reviews = [
    {
      id: "26000000-0000-4000-8000-000000000001",
      doctorId: drArjun.id,
      hospitalId: mumbaiHospital.id,
      procedureName: "Robotic Total Knee Replacement (TKR)",
      patientCountryCode: "KE",
      rating: 5,
      headline: "Walking without pain within days of surgery",
      body: "Dr. Mehta walked us through every X-ray on video before we flew from Nairobi. The international desk handled our visa letter and airport transfer seamlessly, and physiotherapy started the morning after surgery.",
      isVerifiedPatient: true,
      status: ReviewStatus.PUBLISHED,
      publishedAt: new Date("2026-10-15T09:00:00.000Z"),
    },
    {
      id: "26000000-0000-4000-8000-000000000002",
      doctorId: drKavitha.id,
      hospitalId: chennaiHospital.id,
      procedureName: "Off-Pump Coronary Artery Bypass Grafting (CABG)",
      patientCountryCode: "OM",
      rating: 5,
      headline: "Exceptional surgical precision and compassionate ICU team",
      body: "My father flew from Muscat for triple-vessel bypass surgery. Dr. Sundaram explained the off-pump approach clearly and kept our family updated every evening. Discharge paperwork and follow-up plan were thorough.",
      isVerifiedPatient: true,
      status: ReviewStatus.PUBLISHED,
      publishedAt: new Date("2026-11-04T11:30:00.000Z"),
    },
  ];

  for (const review of reviews) {
    await prisma.review.upsert({
      where: { id: review.id },
      update: review,
      create: review,
    });
  }

  // ── 12. Hospital Commission Agreements (1 default/hospital + 1 doc override)
  const commissionAgreements = [
    {
      id: "30000000-0000-4000-8000-000000000001",
      hospitalId: mumbaiHospital.id,
      doctorId: null,
      specialty: null,
      commissionType: CommissionType.PERCENTAGE,
      rateValue: 12.0,
      currency: "INR",
      effectiveFrom: new Date("2026-01-01"),
      isActive: true,
      notes: "Default platform facilitation agreement for Sahyadri Mumbai.",
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      hospitalId: chennaiHospital.id,
      doctorId: null,
      specialty: null,
      commissionType: CommissionType.PERCENTAGE,
      rateValue: 11.5,
      currency: "INR",
      effectiveFrom: new Date("2026-01-01"),
      isActive: true,
      notes: "Default platform facilitation agreement for Coromandel Chennai.",
    },
    {
      id: "30000000-0000-4000-8000-000000000003",
      hospitalId: mumbaiHospital.id,
      doctorId: drArjun.id,
      specialty: "Orthopedics",
      commissionType: CommissionType.PERCENTAGE,
      rateValue: 14.0,
      currency: "INR",
      effectiveFrom: new Date("2026-01-01"),
      isActive: true,
      notes: "Doctor-specific override for robotic arthroplasty cases.",
    },
  ];

  for (const agreement of commissionAgreements) {
    await prisma.hospitalCommissionAgreement.upsert({
      where: { id: agreement.id },
      update: agreement,
      create: agreement,
    });
  }

  // ── 13. Partner Agents (1 REFERRING_DOCTOR, 1 TRAVEL_PARTNER) ──────────────
  const refAgent = await prisma.agent.upsert({
    where: { referralCode: "REF-DR-KAMAU" },
    update: {
      agentType: AgentType.REFERRING_DOCTOR,
      fullName: "Dr. Samuel Kamau",
      organizationName: "Nairobi Heart & Joint Clinic",
      email: "dr.kamau@nairobi-clinic.example.com",
      phoneE164: "+254700123456",
      countryCode: "KE",
      city: "Nairobi",
      languagesSpoken: ["en", "sw"],
      defaultCommissionModel: AgentCommissionModel.PCT_OF_PLATFORM_FEE,
      defaultRateValue: 20.0,
      payoutCurrency: "USD",
      payoutDetails: { method: "SWIFT", bank: "Placeholder Bank KE" },
      agreementSignedAt: new Date("2026-02-10T08:00:00.000Z"),
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "40000000-0000-4000-8000-000000000001",
      referralCode: "REF-DR-KAMAU",
      agentType: AgentType.REFERRING_DOCTOR,
      fullName: "Dr. Samuel Kamau",
      organizationName: "Nairobi Heart & Joint Clinic",
      email: "dr.kamau@nairobi-clinic.example.com",
      phoneE164: "+254700123456",
      countryCode: "KE",
      city: "Nairobi",
      languagesSpoken: ["en", "sw"],
      defaultCommissionModel: AgentCommissionModel.PCT_OF_PLATFORM_FEE,
      defaultRateValue: 20.0,
      payoutCurrency: "USD",
      payoutDetails: { method: "SWIFT", bank: "Placeholder Bank KE" },
      agreementSignedAt: new Date("2026-02-10T08:00:00.000Z"),
      isVerified: true,
      isActive: true,
    },
  });

  const travelAgent = await prisma.agent.upsert({
    where: { referralCode: "TRV-MEDWAY-IN" },
    update: {
      agentType: AgentType.TRAVEL_PARTNER,
      fullName: "Riya Sharma",
      organizationName: "MedWay Concierge Travels",
      email: "ops@medway-travels.example.com",
      phoneE164: "+919820012345",
      countryCode: "IN",
      city: "Mumbai",
      languagesSpoken: ["en", "hi", "ar"],
      defaultCommissionModel: AgentCommissionModel.FIXED_FEE,
      defaultRateValue: 150.0,
      payoutCurrency: "USD",
      payoutDetails: { method: "NEFT", bank: "Placeholder Bank IN" },
      agreementSignedAt: new Date("2026-02-15T10:00:00.000Z"),
      isVerified: true,
      isActive: true,
    },
    create: {
      id: "40000000-0000-4000-8000-000000000002",
      referralCode: "TRV-MEDWAY-IN",
      agentType: AgentType.TRAVEL_PARTNER,
      fullName: "Riya Sharma",
      organizationName: "MedWay Concierge Travels",
      email: "ops@medway-travels.example.com",
      phoneE164: "+919820012345",
      countryCode: "IN",
      city: "Mumbai",
      languagesSpoken: ["en", "hi", "ar"],
      defaultCommissionModel: AgentCommissionModel.FIXED_FEE,
      defaultRateValue: 150.0,
      payoutCurrency: "USD",
      payoutDetails: { method: "NEFT", bank: "Placeholder Bank IN" },
      agreementSignedAt: new Date("2026-02-15T10:00:00.000Z"),
      isVerified: true,
      isActive: true,
    },
  });

  // ── 14. Seeded Users (for DB-backed auth; password: "devpass123") ──────────
  const devPasswordHash = await bcrypt.hash("devpass123", 10);
  const seedUsers: {
    email: string;
    name: string;
    role: UserRole;
    entityId: string | null;
  }[] = [
    {
      email: "patient@fullcircle.dev",
      name: "Sample Patient",
      role: UserRole.PATIENT,
      entityId: null,
    },
    {
      email: "dr.mehta@fullcircle.dev",
      name: drArjun.fullName,
      role: UserRole.DOCTOR,
      entityId: drArjun.id,
    },
    {
      email: "intl.desk@sahyadri-med.example.com",
      name: "Sahyadri Intl. Desk",
      role: UserRole.HOSPITAL,
      entityId: mumbaiHospital.id,
    },
    {
      email: "dr.kamau@nairobi-clinic.example.com",
      name: refAgent.fullName,
      role: UserRole.REFERRAL_AGENT,
      entityId: refAgent.id,
    },
    {
      email: "ops@medway-travels.example.com",
      name: travelAgent.organizationName ?? travelAgent.fullName,
      role: UserRole.TRAVEL_AGENT,
      entityId: travelAgent.id,
    },
    {
      email: "admin@fullcircle.dev",
      name: "CareMedTrips Admin",
      role: UserRole.ADMIN,
      entityId: null,
    },
  ];

  for (const seedUser of seedUsers) {
    await prisma.user.upsert({
      where: { email: seedUser.email },
      update: {
        role: seedUser.role,
        ...(seedUser.entityId ? { entityId: seedUser.entityId } : {}),
      },
      create: {
        email: seedUser.email,
        name: seedUser.name,
        passwordHash: devPasswordHash,
        role: seedUser.role,
        entityId: seedUser.entityId,
        isActive: true,
      },
    });
  }

  console.log("Seeded FullCircle Med sample data successfully:");
  console.log(`- Hospitals: ${mumbaiHospital.name}, ${chennaiHospital.name}`);
  console.log(`- Hospital contacts: ${hospitalContacts.length}`);
  console.log(`- Doctors: ${drArjun.fullName}, ${drKavitha.fullName}, ${drRohan.fullName}`);
  console.log(`- Doctor-hospital links: ${doctorHospitalLinks.length}`);
  console.log(`- Credentials: ${credentials.length}`);
  console.log(`- Procedure volumes: ${volumes.length}`);
  console.log(`- Treatment packages: ${packages.length}`);
  console.log(`- Availability rows: ${availabilityRows.length}`);
  console.log(`- Media assets: ${mediaAssets.length}`);
  console.log(`- External links: ${externalLinks.length}`);
  console.log(`- Reviews: ${reviews.length}`);
  console.log(`- Commission agreements: ${commissionAgreements.length}`);
  console.log("- Agents: 2 (REFERRING_DOCTOR, TRAVEL_PARTNER)");
  console.log(`- Users: ${seedUsers.length}`);
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
