-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "media_entity_type" AS ENUM ('DOCTOR', 'HOSPITAL', 'TREATMENT_PACKAGE');

-- CreateEnum
CREATE TYPE "media_role" AS ENUM ('AVATAR', 'COVER', 'GALLERY', 'VIDEO_INTRO', 'ACCREDITATION');

-- CreateEnum
CREATE TYPE "link_entity_type" AS ENUM ('DOCTOR', 'HOSPITAL');

-- CreateEnum
CREATE TYPE "link_category" AS ENUM ('WEBSITE', 'NMC_REGISTRY', 'LINKEDIN', 'PUBMED', 'GOOGLE_SCHOLAR', 'YOUTUBE', 'CLINICAL_PROFILE', 'SOCIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "credential_type" AS ENUM ('DEGREE', 'FELLOWSHIP', 'BOARD_CERT', 'LICENSE', 'OBSERVERSHIP', 'AWARD');

-- CreateEnum
CREATE TYPE "review_status" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "hospital_contact_role" AS ENUM ('INTL_DESK', 'CLINICAL_COORD', 'FINANCE', 'BILLING', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "appointment_type" AS ENUM ('INITIAL_CONSULT', 'POST_OP_FOLLOW_UP');

-- CreateEnum
CREATE TYPE "appointment_status" AS ENUM ('PENDING_REVIEW', 'RESCHEDULE_PROPOSED', 'DOCS_REQUESTED', 'DOCS_SUBMITTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "doc_stage" AS ENUM ('PRE_CONSULT', 'VISA_TRAVEL', 'INPATIENT', 'POST_DISCHARGE');

-- CreateEnum
CREATE TYPE "doc_direction" AS ENUM ('REQUESTED_FROM_PATIENT', 'REQUESTED_FROM_HOSPITAL', 'PROACTIVE_UPLOAD');

-- CreateEnum
CREATE TYPE "doc_status" AS ENUM ('REQUESTED', 'UPLOADED', 'APPROVED', 'REJECTED', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "case_status" AS ENUM ('INTAKE_PENDING', 'ROUTED_TO_HOSPITALS', 'QUOTED', 'QUOTE_ACCEPTED', 'DEPOSIT_PAID', 'VISA_PREP', 'VISA_APPROVED', 'TRAVEL_CONFIRMED', 'IN_TREATMENT', 'RECOVERY', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "quote_status" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "visa_status" AS ENUM ('PASSPORT_PENDING', 'VIL_REQUESTED', 'VIL_ISSUED', 'APPLIED_BY_PATIENT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "travel_status" AS ENUM ('PENDING_PLANNING', 'OPTIONS_SHARED', 'BOOKED', 'ARRIVED_IN_INDIA', 'DEPARTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "message_sender_role" AS ENUM ('PATIENT', 'DOCTOR', 'HOSPITAL', 'COORDINATOR', 'REFERRAL_AGENT', 'TRAVEL_AGENT');

-- CreateEnum
CREATE TYPE "message_visibility" AS ENUM ('ALL_PARTICIPANTS', 'LOGISTICS_ONLY', 'INTERNAL_ONLY');

-- CreateEnum
CREATE TYPE "commission_type" AS ENUM ('PERCENTAGE', 'FIXED_FEE');

-- CreateEnum
CREATE TYPE "invoice_status" AS ENUM ('DRAFT', 'DUE', 'PARTIALLY_PAID', 'PAID', 'DISPUTED', 'WAIVED');

-- CreateEnum
CREATE TYPE "agent_type" AS ENUM ('INDIVIDUAL_FACILITATOR', 'AGENCY', 'REFERRING_DOCTOR', 'PATIENT_REFERRER', 'TRAVEL_PARTNER');

-- CreateEnum
CREATE TYPE "agent_commission_model" AS ENUM ('PCT_OF_PLATFORM_FEE', 'PCT_OF_HOSPITAL_BILL', 'FIXED_FEE');

-- CreateEnum
CREATE TYPE "referral_status" AS ENUM ('SUBMITTED', 'QUALIFIED', 'CONVERTED', 'DISQUALIFIED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "agent_payout_status" AS ENUM ('PENDING_HOSPITAL_RECEIPT', 'DUE', 'PAID', 'ON_HOLD', 'CANCELLED');

-- CreateTable
CREATE TABLE "hospitals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "country_code" CHAR(2) NOT NULL DEFAULT 'IN',
    "address_line" TEXT,
    "postal_code" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "jci_accredited" BOOLEAN NOT NULL DEFAULT false,
    "nabh_accredited" BOOLEAN NOT NULL DEFAULT false,
    "nabl_lab_accredited" BOOLEAN NOT NULL DEFAULT false,
    "total_beds" INTEGER,
    "icu_beds" INTEGER,
    "has_intl_patient_wing" BOOLEAN NOT NULL DEFAULT false,
    "has_dedicated_blood_bank" BOOLEAN NOT NULL DEFAULT true,
    "has_24x7_emergency" BOOLEAN NOT NULL DEFAULT true,
    "languages_supported" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "intl_desk_phone_e164" TEXT,
    "emergency_phone_e164" TEXT,
    "payment_instructions_json" JSONB NOT NULL DEFAULT '{}',
    "summary" TEXT,
    "established_year" SMALLINT,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hospitals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hospital_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "hospital_id" UUID NOT NULL,
    "role_type" "hospital_contact_role" NOT NULL,
    "contact_name" TEXT NOT NULL,
    "designation" TEXT,
    "email" TEXT,
    "phone_e164" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hospital_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "auth_user_id" TEXT,
    "slug" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "title" TEXT,
    "primary_specialty" TEXT NOT NULL,
    "sub_specialties" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bio" TEXT,
    "registration_number" TEXT,
    "registration_council" TEXT,
    "years_experience" SMALLINT,
    "languages_spoken" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "consultation_fee_usd" DECIMAL(8,2),
    "avg_rating" DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_hospitals" (
    "doctor_id" UUID NOT NULL,
    "hospital_id" UUID NOT NULL,
    "department" TEXT,
    "role_title" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "doctor_hospitals_pkey" PRIMARY KEY ("doctor_id","hospital_id")
);

-- CreateTable
CREATE TABLE "doctor_credentials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "credential_type" "credential_type" NOT NULL,
    "title" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "country_code" CHAR(2),
    "year_awarded" SMALLINT,
    "credential_id" TEXT,
    "verification_url" TEXT,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" SMALLINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_procedure_volumes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "procedure_name" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "total_performed" INTEGER NOT NULL,
    "annual_volume" INTEGER,
    "success_rate_pct" DECIMAL(5,2),
    "avg_hospital_stay_days" DECIMAL(4,1),
    "data_source" TEXT,
    "as_of_year" SMALLINT,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_procedure_volumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_availability" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "hospital_id" UUID,
    "day_of_week" SMALLINT NOT NULL,
    "start_time_local" TIME NOT NULL,
    "end_time_local" TIME NOT NULL,
    "slot_duration_mins" SMALLINT NOT NULL DEFAULT 30,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_blocked_dates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "start_utc" TIMESTAMPTZ NOT NULL,
    "end_utc" TIMESTAMPTZ NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_blocked_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portal_delegates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "auth_user_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "doctor_id" UUID,
    "hospital_id" UUID,
    "role_label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_delegates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" "media_entity_type" NOT NULL,
    "entity_id" UUID NOT NULL,
    "role" "media_role" NOT NULL DEFAULT 'GALLERY',
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "width_px" INTEGER,
    "height_px" INTEGER,
    "file_size_bytes" INTEGER,
    "alt_text" TEXT,
    "caption" TEXT,
    "sort_order" SMALLINT NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "entity_type" "link_entity_type" NOT NULL,
    "entity_id" UUID NOT NULL,
    "category" "link_category" NOT NULL DEFAULT 'WEBSITE',
    "label" TEXT,
    "url" TEXT NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" SMALLINT NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "external_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment_packages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "hospital_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "description" TEXT,
    "price_min_usd" DECIMAL(10,2) NOT NULL,
    "price_max_usd" DECIMAL(10,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "estimated_stay_days" SMALLINT,
    "inclusions" JSONB NOT NULL DEFAULT '[]',
    "exclusions" JSONB NOT NULL DEFAULT '[]',
    "default_doc_checklist" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "treatment_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "auth_user_id" TEXT,
    "referred_by_agent_id" UUID,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone_e164" TEXT,
    "date_of_birth" DATE,
    "gender" TEXT,
    "country_of_residence" CHAR(2) NOT NULL,
    "nationality" CHAR(2),
    "timezone" TEXT,
    "preferred_language" TEXT NOT NULL DEFAULT 'en',
    "preferred_contact_channel" TEXT NOT NULL DEFAULT 'whatsapp',
    "consent_to_contact" BOOLEAN NOT NULL DEFAULT false,
    "consent_to_share_with_hospitals" BOOLEAN NOT NULL DEFAULT false,
    "marketing_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "consented_at" TIMESTAMPTZ,
    "emergency_contact_name" TEXT,
    "emergency_contact_phone" TEXT,
    "emergency_contact_relation" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_preferences" (
    "patient_id" UUID NOT NULL,
    "preferred_cities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_languages" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "doctor_gender_preference" TEXT NOT NULL DEFAULT 'NO_PREFERENCE',
    "budget_min_usd" DECIMAL(10,2),
    "budget_max_usd" DECIMAL(10,2),
    "preferred_accreditation" TEXT NOT NULL DEFAULT 'ANY',
    "preferred_contact_channel" TEXT NOT NULL DEFAULT 'whatsapp',
    "contact_window_local" TEXT,
    "allow_marketing_updates" BOOLEAN NOT NULL DEFAULT false,
    "room_type_preference" TEXT NOT NULL DEFAULT 'PRIVATE',
    "dietary_preferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "needs_interpreter" BOOLEAN NOT NULL DEFAULT false,
    "interpreter_language" TEXT,
    "flight_cabin_preference" TEXT NOT NULL DEFAULT 'ECONOMY',
    "hotel_tier_preference" TEXT NOT NULL DEFAULT 'MID_RANGE',
    "needs_wheelchair" BOOLEAN NOT NULL DEFAULT false,
    "needs_attendant_bed" BOOLEAN NOT NULL DEFAULT false,
    "other_notes" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_preferences_pkey" PRIMARY KEY ("patient_id")
);

-- CreateTable
CREATE TABLE "visitor_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "visitor_id" UUID NOT NULL,
    "patient_id" UUID,
    "referred_by_agent_id" UUID,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "referrer_url" TEXT,
    "country_code" CHAR(2),
    "device_type" TEXT,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,

    CONSTRAINT "visitor_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "patient_id" UUID,
    "query_text" TEXT,
    "filters_json" JSONB NOT NULL DEFAULT '{}',
    "result_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_doctor_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_views" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "patient_id" UUID,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "max_scroll_pct" SMALLINT NOT NULL DEFAULT 0,
    "video_played" BOOLEAN NOT NULL DEFAULT false,
    "added_to_compare" BOOLEAN NOT NULL DEFAULT false,
    "entered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_heartbeat_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMPTZ,

    CONSTRAINT "profile_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "patient_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "package_id" UUID,
    "case_id" UUID,
    "appointment_type" "appointment_type" NOT NULL DEFAULT 'INITIAL_CONSULT',
    "follow_up_sequence" SMALLINT,
    "status" "appointment_status" NOT NULL DEFAULT 'PENDING_REVIEW',
    "scheduled_start_utc" TIMESTAMPTZ NOT NULL,
    "duration_minutes" SMALLINT NOT NULL DEFAULT 30,
    "meeting_provider" TEXT,
    "meeting_url" TEXT,
    "doctor_notes" TEXT,
    "internal_clinical_note" TEXT,
    "is_note_shared_with_patient" BOOLEAN NOT NULL DEFAULT false,
    "is_complimentary" BOOLEAN NOT NULL DEFAULT false,
    "fee_amount" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "fee_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "payment_status" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "payment_reference" TEXT,
    "teleconsult_consent" BOOLEAN NOT NULL DEFAULT false,
    "consent_recorded_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_up_reminders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appointment_id" UUID NOT NULL,
    "recipient_role" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "remind_at_utc" TIMESTAMPTZ NOT NULL,
    "sent_at" TIMESTAMPTZ,
    "status" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "follow_up_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "patient_id" UUID NOT NULL,
    "appointment_id" UUID,
    "case_id" UUID,
    "stage" "doc_stage" NOT NULL,
    "direction" "doc_direction" NOT NULL DEFAULT 'REQUESTED_FROM_PATIENT',
    "doc_type" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "notes" TEXT,
    "requested_by_role" TEXT,
    "requested_by_id" TEXT,
    "uploaded_by_role" TEXT,
    "uploaded_by_id" TEXT,
    "storage_key" TEXT,
    "file_name" TEXT,
    "mime_type" TEXT,
    "file_size_bytes" INTEGER,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_visible_to_patient" BOOLEAN NOT NULL DEFAULT true,
    "status" "doc_status" NOT NULL DEFAULT 'REQUESTED',
    "rejection_reason" TEXT,
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploaded_at" TIMESTAMPTZ,
    "reviewed_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "doctor_id" UUID NOT NULL,
    "hospital_id" UUID,
    "patient_id" UUID,
    "appointment_id" UUID,
    "procedure_name" TEXT,
    "patient_country_code" CHAR(2),
    "rating" SMALLINT NOT NULL,
    "headline" TEXT,
    "body" TEXT NOT NULL,
    "is_verified_patient" BOOLEAN NOT NULL DEFAULT false,
    "status" "review_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "patient_id" UUID NOT NULL,
    "assigned_coordinator_id" TEXT,
    "referred_by_agent_id" UUID,
    "primary_doctor_id" UUID,
    "primary_hospital_id" UUID,
    "appointment_id" UUID,
    "package_id" UUID,
    "status" "case_status" NOT NULL DEFAULT 'INTAKE_PENDING',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "internal_notes" TEXT,
    "sla_due_at" TIMESTAMPTZ,
    "expected_arrival_date" DATE,
    "admission_date" DATE,
    "procedure_date" DATE,
    "expected_discharge_date" DATE,
    "actual_discharge_date" DATE,
    "estimated_stay_days" SMALLINT,
    "estimated_recovery_days" SMALLINT,
    "indicative_cost_min" DECIMAL(12,2),
    "indicative_cost_max" DECIMAL(12,2),
    "cost_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "deposit_expected_amount" DECIMAL(12,2),
    "deposit_paid_amount" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "deposit_reference" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "hospital_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "procedure_summary" TEXT NOT NULL,
    "estimated_hospital_days" SMALLINT NOT NULL,
    "estimated_recovery_days" SMALLINT,
    "indicative_cost_min" DECIMAL(12,2) NOT NULL,
    "indicative_cost_max" DECIMAL(12,2) NOT NULL,
    "deposit_required_amount" DECIMAL(12,2),
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "inclusions" JSONB NOT NULL DEFAULT '[]',
    "exclusions" JSONB NOT NULL DEFAULT '[]',
    "earliest_admission_date" DATE,
    "valid_until" DATE,
    "quote_pdf_storage_key" TEXT,
    "cancellation_policy_summary" TEXT,
    "deposit_refund_terms" TEXT,
    "status" "quote_status" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visa_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "traveler_type" TEXT NOT NULL,
    "traveler_name" TEXT NOT NULL,
    "nationality" CHAR(2) NOT NULL,
    "passport_expiry_date" DATE,
    "passport_storage_key" TEXT,
    "vil_storage_key" TEXT,
    "visa_pdf_storage_key" TEXT,
    "status" "visa_status" NOT NULL DEFAULT 'PASSPORT_PENDING',
    "hospital_ref_number" TEXT,
    "visa_expiry_date" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visa_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "travel_itineraries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "assigned_travel_agent_id" UUID,
    "inbound_airline" TEXT,
    "inbound_flight_number" TEXT,
    "inbound_pnr" TEXT,
    "inbound_arrival_utc" TIMESTAMPTZ,
    "arrival_airport_code" CHAR(3),
    "inbound_ticket_storage_key" TEXT,
    "return_airline" TEXT,
    "return_flight_number" TEXT,
    "return_pnr" TEXT,
    "return_departure_utc" TIMESTAMPTZ,
    "return_ticket_storage_key" TEXT,
    "pickup_arranged" BOOLEAN NOT NULL DEFAULT false,
    "pickup_driver_name" TEXT,
    "pickup_driver_phone_e164" TEXT,
    "pickup_vehicle_info" TEXT,
    "pickup_meeting_point" TEXT,
    "hotel_name" TEXT,
    "hotel_address" TEXT,
    "hotel_phone_e164" TEXT,
    "hotel_check_in_date" DATE,
    "hotel_check_out_date" DATE,
    "hotel_voucher_storage_key" TEXT,
    "attendant_count" SMALLINT NOT NULL DEFAULT 0,
    "needs_wheelchair" BOOLEAN NOT NULL DEFAULT false,
    "needs_ambulance_pickup" BOOLEAN NOT NULL DEFAULT false,
    "dietary_preferences" TEXT,
    "needs_translator" BOOLEAN NOT NULL DEFAULT false,
    "special_assistance_notes" TEXT,
    "travel_cost_estimate" DECIMAL(10,2),
    "travel_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "status" "travel_status" NOT NULL DEFAULT 'PENDING_PLANNING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "travel_itineraries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID,
    "appointment_id" UUID,
    "sender_role" "message_sender_role" NOT NULL,
    "sender_user_id" TEXT NOT NULL,
    "visibility" "message_visibility" NOT NULL DEFAULT 'ALL_PARTICIPANTS',
    "body" TEXT NOT NULL,
    "attachment_doc_id" UUID,
    "is_read_by_patient" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hospital_commission_agreements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "hospital_id" UUID NOT NULL,
    "doctor_id" UUID,
    "specialty" TEXT,
    "commission_type" "commission_type" NOT NULL DEFAULT 'PERCENTAGE',
    "rate_value" DECIMAL(10,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "effective_from" DATE NOT NULL DEFAULT CURRENT_DATE,
    "effective_to" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hospital_commission_agreements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "hospital_id" UUID NOT NULL,
    "doctor_id" UUID,
    "agreement_id" UUID,
    "hospital_bill_amount" DECIMAL(12,2) NOT NULL,
    "commissionable_amount" DECIMAL(12,2) NOT NULL,
    "bill_currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "applied_commission_type" "commission_type" NOT NULL,
    "applied_rate_value" DECIMAL(10,2) NOT NULL,
    "commission_amount_due" DECIMAL(12,2) NOT NULL,
    "amount_received" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "invoice_number" TEXT,
    "hospital_bill_storage_key" TEXT,
    "status" "invoice_status" NOT NULL DEFAULT 'DRAFT',
    "due_date" DATE,
    "paid_at" TIMESTAMPTZ,
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "hospital_id" UUID NOT NULL,
    "amount_received" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "payment_method" TEXT,
    "payment_reference" TEXT NOT NULL,
    "received_at" DATE NOT NULL,
    "notes" TEXT,
    "recorded_by" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_payment_allocations" (
    "payment_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "allocated_amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "commission_payment_allocations_pkey" PRIMARY KEY ("payment_id","invoice_id")
);

-- CreateTable
CREATE TABLE "agents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "auth_user_id" TEXT,
    "referral_code" TEXT NOT NULL,
    "agent_type" "agent_type" NOT NULL DEFAULT 'INDIVIDUAL_FACILITATOR',
    "full_name" TEXT NOT NULL,
    "organization_name" TEXT,
    "email" TEXT NOT NULL,
    "phone_e164" TEXT,
    "country_code" CHAR(2) NOT NULL,
    "city" TEXT,
    "languages_spoken" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "default_commission_model" "agent_commission_model" NOT NULL DEFAULT 'PCT_OF_PLATFORM_FEE',
    "default_rate_value" DECIMAL(10,2) NOT NULL,
    "payout_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "payout_details" JSONB NOT NULL DEFAULT '{}',
    "agreement_signed_at" TIMESTAMPTZ,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_referrals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agent_id" UUID NOT NULL,
    "patient_id" UUID,
    "case_id" UUID,
    "source_channel" TEXT NOT NULL,
    "attribution_expires_at" TIMESTAMPTZ,
    "status" "referral_status" NOT NULL DEFAULT 'SUBMITTED',
    "disqualification_reason" TEXT,
    "agent_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_payouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agent_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "hospital_invoice_id" UUID,
    "applied_model" "agent_commission_model" NOT NULL,
    "applied_rate_value" DECIMAL(10,2) NOT NULL,
    "amount_due" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "status" "agent_payout_status" NOT NULL DEFAULT 'PENDING_HOSPITAL_RECEIPT',
    "payment_reference" TEXT,
    "paid_at" TIMESTAMPTZ,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hospitals_slug_key" ON "hospitals"("slug");

-- CreateIndex
CREATE INDEX "idx_hospitals_city" ON "hospitals"("city");

-- CreateIndex
CREATE INDEX "idx_hospitals_accreditation" ON "hospitals"("jci_accredited", "nabh_accredited");

-- CreateIndex
CREATE INDEX "idx_hospital_contacts_role" ON "hospital_contacts"("hospital_id", "role_type");

-- CreateIndex
CREATE UNIQUE INDEX "doctors_auth_user_id_key" ON "doctors"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "doctors_slug_key" ON "doctors"("slug");

-- CreateIndex
CREATE INDEX "idx_doctors_specialty" ON "doctors"("primary_specialty");

-- CreateIndex
CREATE INDEX "idx_doctor_credentials_doc" ON "doctor_credentials"("doctor_id", "sort_order");

-- CreateIndex
CREATE INDEX "idx_procedure_volumes_doc" ON "doctor_procedure_volumes"("doctor_id");

-- CreateIndex
CREATE INDEX "idx_procedure_volumes_proc" ON "doctor_procedure_volumes"("procedure_name");

-- CreateIndex
CREATE INDEX "idx_doc_avail_lookup" ON "doctor_availability"("doctor_id", "day_of_week");

-- CreateIndex
CREATE INDEX "idx_doc_blocked_range" ON "doctor_blocked_dates"("doctor_id", "start_utc", "end_utc");

-- CreateIndex
CREATE UNIQUE INDEX "portal_delegates_auth_user_id_key" ON "portal_delegates"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "portal_delegates_email_key" ON "portal_delegates"("email");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "idx_media_entity_lookup" ON "media_assets"("entity_type", "entity_id", "role", "sort_order");

-- CreateIndex
CREATE INDEX "idx_external_links_entity" ON "external_links"("entity_type", "entity_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "external_links_entity_type_entity_id_url_key" ON "external_links"("entity_type", "entity_id", "url");

-- CreateIndex
CREATE UNIQUE INDEX "patients_auth_user_id_key" ON "patients"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "patients_email_key" ON "patients"("email");

-- CreateIndex
CREATE INDEX "idx_patients_country" ON "patients"("country_of_residence");

-- CreateIndex
CREATE INDEX "idx_visitor_sessions_visitor" ON "visitor_sessions"("visitor_id");

-- CreateIndex
CREATE INDEX "idx_visitor_sessions_patient" ON "visitor_sessions"("patient_id");

-- CreateIndex
CREATE INDEX "idx_search_events_session" ON "search_events"("session_id");

-- CreateIndex
CREATE INDEX "idx_search_events_created" ON "search_events"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_profile_views_entity" ON "profile_views"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_profile_views_visitor" ON "profile_views"("visitor_id", "entered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_profile_views_patient" ON "profile_views"("patient_id", "entered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_appointments_patient" ON "appointments"("patient_id", "scheduled_start_utc" DESC);

-- CreateIndex
CREATE INDEX "idx_appointments_doctor" ON "appointments"("doctor_id", "status");

-- CreateIndex
CREATE INDEX "idx_followup_reminders_due" ON "follow_up_reminders"("remind_at_utc");

-- CreateIndex
CREATE INDEX "idx_case_docs_patient_stage" ON "case_documents"("patient_id", "stage", "status");

-- CreateIndex
CREATE INDEX "idx_case_docs_case_stage" ON "case_documents"("case_id", "stage");

-- CreateIndex
CREATE INDEX "idx_case_docs_appointment" ON "case_documents"("appointment_id");

-- CreateIndex
CREATE INDEX "idx_reviews_doctor_pub" ON "reviews"("doctor_id", "published_at" DESC);

-- CreateIndex
CREATE INDEX "idx_reviews_hospital_pub" ON "reviews"("hospital_id", "published_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "cases_appointment_id_key" ON "cases"("appointment_id");

-- CreateIndex
CREATE INDEX "idx_cases_status_sla" ON "cases"("status", "sla_due_at");

-- CreateIndex
CREATE INDEX "idx_cases_coordinator" ON "cases"("assigned_coordinator_id");

-- CreateIndex
CREATE INDEX "idx_quotes_case" ON "quotes"("case_id", "status");

-- CreateIndex
CREATE INDEX "idx_visa_case" ON "visa_applications"("case_id");

-- CreateIndex
CREATE UNIQUE INDEX "travel_itineraries_case_id_key" ON "travel_itineraries"("case_id");

-- CreateIndex
CREATE INDEX "idx_travel_agent_status" ON "travel_itineraries"("assigned_travel_agent_id", "status");

-- CreateIndex
CREATE INDEX "idx_case_messages_case" ON "case_messages"("case_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_case_messages_appt" ON "case_messages"("appointment_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_entity" ON "admin_audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_comm_agreements_lookup" ON "hospital_commission_agreements"("hospital_id", "doctor_id", "specialty");

-- CreateIndex
CREATE UNIQUE INDEX "commission_invoices_invoice_number_key" ON "commission_invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "idx_comm_invoices_hospital_status" ON "commission_invoices"("hospital_id", "status");

-- CreateIndex
CREATE INDEX "idx_comm_invoices_case" ON "commission_invoices"("case_id");

-- CreateIndex
CREATE UNIQUE INDEX "agents_auth_user_id_key" ON "agents"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "agents_referral_code_key" ON "agents"("referral_code");

-- CreateIndex
CREATE UNIQUE INDEX "agents_email_key" ON "agents"("email");

-- CreateIndex
CREATE INDEX "idx_agents_country" ON "agents"("country_code");

-- CreateIndex
CREATE INDEX "idx_agent_referrals_agent" ON "agent_referrals"("agent_id", "status");

-- CreateIndex
CREATE INDEX "idx_agent_referrals_patient" ON "agent_referrals"("patient_id");

-- CreateIndex
CREATE INDEX "idx_agent_payouts_agent_status" ON "agent_payouts"("agent_id", "status");

-- AddForeignKey
ALTER TABLE "hospital_contacts" ADD CONSTRAINT "hospital_contacts_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_hospitals" ADD CONSTRAINT "doctor_hospitals_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_hospitals" ADD CONSTRAINT "doctor_hospitals_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_credentials" ADD CONSTRAINT "doctor_credentials_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_procedure_volumes" ADD CONSTRAINT "doctor_procedure_volumes_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_availability" ADD CONSTRAINT "doctor_availability_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_availability" ADD CONSTRAINT "doctor_availability_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_blocked_dates" ADD CONSTRAINT "doctor_blocked_dates_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portal_delegates" ADD CONSTRAINT "portal_delegates_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portal_delegates" ADD CONSTRAINT "portal_delegates_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_packages" ADD CONSTRAINT "treatment_packages_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_packages" ADD CONSTRAINT "treatment_packages_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_referred_by_agent_id_fkey" FOREIGN KEY ("referred_by_agent_id") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_preferences" ADD CONSTRAINT "patient_preferences_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_sessions" ADD CONSTRAINT "visitor_sessions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_sessions" ADD CONSTRAINT "visitor_sessions_referred_by_agent_id_fkey" FOREIGN KEY ("referred_by_agent_id") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_events" ADD CONSTRAINT "search_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "visitor_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_events" ADD CONSTRAINT "search_events_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_views" ADD CONSTRAINT "profile_views_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "visitor_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_views" ADD CONSTRAINT "profile_views_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "treatment_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up_reminders" ADD CONSTRAINT "follow_up_reminders_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_documents" ADD CONSTRAINT "case_documents_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_documents" ADD CONSTRAINT "case_documents_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_documents" ADD CONSTRAINT "case_documents_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_referred_by_agent_id_fkey" FOREIGN KEY ("referred_by_agent_id") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_primary_doctor_id_fkey" FOREIGN KEY ("primary_doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_primary_hospital_id_fkey" FOREIGN KEY ("primary_hospital_id") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "treatment_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visa_applications" ADD CONSTRAINT "visa_applications_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_itineraries" ADD CONSTRAINT "travel_itineraries_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_itineraries" ADD CONSTRAINT "travel_itineraries_assigned_travel_agent_id_fkey" FOREIGN KEY ("assigned_travel_agent_id") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_messages" ADD CONSTRAINT "case_messages_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_messages" ADD CONSTRAINT "case_messages_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_messages" ADD CONSTRAINT "case_messages_attachment_doc_id_fkey" FOREIGN KEY ("attachment_doc_id") REFERENCES "case_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospital_commission_agreements" ADD CONSTRAINT "hospital_commission_agreements_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospital_commission_agreements" ADD CONSTRAINT "hospital_commission_agreements_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_invoices" ADD CONSTRAINT "commission_invoices_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_invoices" ADD CONSTRAINT "commission_invoices_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_invoices" ADD CONSTRAINT "commission_invoices_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_invoices" ADD CONSTRAINT "commission_invoices_agreement_id_fkey" FOREIGN KEY ("agreement_id") REFERENCES "hospital_commission_agreements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payments" ADD CONSTRAINT "commission_payments_hospital_id_fkey" FOREIGN KEY ("hospital_id") REFERENCES "hospitals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payment_allocations" ADD CONSTRAINT "commission_payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "commission_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_payment_allocations" ADD CONSTRAINT "commission_payment_allocations_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "commission_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_referrals" ADD CONSTRAINT "agent_referrals_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_referrals" ADD CONSTRAINT "agent_referrals_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_referrals" ADD CONSTRAINT "agent_referrals_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_payouts" ADD CONSTRAINT "agent_payouts_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_payouts" ADD CONSTRAINT "agent_payouts_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_payouts" ADD CONSTRAINT "agent_payouts_hospital_invoice_id_fkey" FOREIGN KEY ("hospital_invoice_id") REFERENCES "commission_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Custom PostgreSQL partial index and check constraints
CREATE UNIQUE INDEX idx_media_one_primary ON media_assets (entity_type, entity_id, role) WHERE is_primary = true;
ALTER TABLE external_links ADD CONSTRAINT chk_external_links_url CHECK (url ~* '^https?://');
ALTER TABLE doctor_availability ADD CONSTRAINT chk_doc_avail_time CHECK (end_time_local > start_time_local);
ALTER TABLE doctor_blocked_dates ADD CONSTRAINT chk_doc_blocked_range CHECK (end_utc > start_utc);
