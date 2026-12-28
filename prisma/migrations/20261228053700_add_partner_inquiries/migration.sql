-- CreateEnum
CREATE TYPE "partner_type" AS ENUM ('HOSPITAL', 'DOCTOR', 'REFERRAL_AGENT', 'TRAVEL_PARTNER');

-- CreateEnum
CREATE TYPE "partner_inquiry_status" AS ENUM ('NEW', 'CONTACTED', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "partner_inquiries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "partner_type" "partner_type" NOT NULL,
    "full_name" TEXT NOT NULL,
    "organization_name" TEXT,
    "email" TEXT NOT NULL,
    "phone_e164" TEXT,
    "country_code" VARCHAR(2) NOT NULL,
    "city" TEXT,
    "specialty" TEXT,
    "accreditations" TEXT,
    "website_url" TEXT,
    "message" TEXT,
    "status" "partner_inquiry_status" NOT NULL DEFAULT 'NEW',
    "admin_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_partner_inquiries_status_created" ON "partner_inquiries"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_partner_inquiries_type" ON "partner_inquiries"("partner_type");
