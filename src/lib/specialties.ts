export const MEDICAL_SPECIALTIES = [
  "Bariatric & Metabolic Surgery",
  "Cardiac Surgery",
  "Cardiology",
  "Cosmetic & Plastic Surgery",
  "Dental & Maxillofacial",
  "Dermatology",
  "ENT (Otolaryngology)",
  "Gastroenterology",
  "General Medicine",
  "General Surgery",
  "Gynecology & Obstetrics",
  "Hepatology & Liver Transplant",
  "IVF & Fertility",
  "Nephrology & Kidney Transplant",
  "Neurology",
  "Neurosurgery",
  "Oncology (Medical & Surgical)",
  "Ophthalmology",
  "Orthopedics",
  "Pediatrics",
  "Pulmonology",
  "Spine Surgery",
  "Urology",
] as const;

export type MedicalSpecialty = (typeof MEDICAL_SPECIALTIES)[number];

export const DEFAULT_SPECIALTY: MedicalSpecialty = "General Medicine";

export function getSpecialtyOptions(currentValue?: string | null): string[] {
  const list: string[] = [...MEDICAL_SPECIALTIES];
  const trimmed = currentValue?.trim();
  if (trimmed && !list.includes(trimmed)) {
    return [trimmed, ...list];
  }
  return list;
}
