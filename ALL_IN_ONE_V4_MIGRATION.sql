-- ==============================================================================
-- THE CLUB QUERY — V4 NORMALIZED STAGING SCHEMA (Supabase PostgreSQL)
-- IMPORTANT: Review and run manually on staging. Never auto-executed by tooling.
-- Supports: AWS_SBG, TECHNO_LAB, GDGOC | Letter types: joining, offer, termination, fire
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. ENUMS
-- ------------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'admin',
    'co_lead',
    'legal_doc',
    'developer',
    'treasurer',
    'faculty_advisor',
    'media_creative',
    'member'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.profile_status AS ENUM (
    'pending',
    'active',
    'suspended',
    'terminated',
    'fired'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.chapter_code AS ENUM ('AWS_SBG', 'TECHNO_LAB', 'GDGOC');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.letter_type AS ENUM ('joining', 'offer', 'termination', 'fire');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.ticket_status AS ENUM ('ON_DISCUSS', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.movement_type AS ENUM ('in', 'out', 'allocated', 'damaged', 'returned', 'lost');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ------------------------------------------------------------------------------
-- 2. CORE IDENTITY & CHAPTERS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code public.chapter_code UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  subtitle TEXT,
  official_email TEXT,
  primary_color TEXT DEFAULT '#ff9900',
  accent_color TEXT DEFAULT '#38bdf8',
  ref_prefix TEXT NOT NULL,
  logo_path TEXT,
  itmbu_logo_path TEXT,
  organizer_name TEXT,
  organizer_title TEXT,
  organizer_org TEXT,
  organizer_sig_path TEXT,
  advisor_name TEXT,
  advisor_title TEXT,
  advisor_org TEXT,
  advisor_sig_path TEXT,
  mentor_name TEXT,
  mentor_title TEXT,
  mentor_org TEXT,
  mentor_sig_path TEXT,
  is_visible BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role public.app_role NOT NULL DEFAULT 'member',
  status public.profile_status NOT NULL DEFAULT 'pending',
  chapter_code public.chapter_code,
  allowed_chapters public.chapter_code[] DEFAULT ARRAY['AWS_SBG']::public.chapter_code[],
  department TEXT,
  branch TEXT DEFAULT 'B.Tech CSE',
  semester TEXT DEFAULT '3',
  avatar_path TEXT,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


-- Auto-create profile as 'member' / 'pending' on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, status, chapter_code, branch, semester)
  VALUES (
    NEW.id,
    LOWER(NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'member',
    'pending',
    CASE
      WHEN NEW.raw_user_meta_data->>'chapter_code' IN ('AWS_SBG', 'TECHNO_LAB', 'GDGOC')
        THEN (NEW.raw_user_meta_data->>'chapter_code')::public.chapter_code
      ELSE 'AWS_SBG'::public.chapter_code
    END,
    COALESCE(NEW.raw_user_meta_data->>'branch', 'B.Tech CSE'),
    COALESCE(NEW.raw_user_meta_data->>'semester', '3')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Role helper functions for strict RLS
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS public.app_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND status = 'active' LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.has_any_role(roles public.app_role[])
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND status = 'active' AND role = ANY(roles)
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ------------------------------------------------------------------------------
-- 3. DEPARTMENTS, MEMBERS & OFFICIAL LETTERS (JOINING / OFFER / TERMINATION / FIRE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (chapter_code, name)
);

CREATE TABLE IF NOT EXISTS public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  chapter_code public.chapter_code NOT NULL DEFAULT 'AWS_SBG',
  name TEXT NOT NULL,
  email TEXT,
  department TEXT NOT NULL DEFAULT 'General',
  role_type TEXT NOT NULL DEFAULT 'Core Member',
  designation TEXT NOT NULL DEFAULT '',
  is_co_lead BOOLEAN DEFAULT FALSE,
  semester TEXT DEFAULT '3',
  branch TEXT DEFAULT 'B.Tech CSE',
  letter_ref_id TEXT UNIQUE,
  issue_date DATE,
  tenure TEXT DEFAULT 'Academic Year 2026 – 2027',
  responsibilities JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Issued', 'Pending', 'Accepted', 'Terminated', 'Fired', 'Alumni')),
  exit_reason TEXT,
  exit_effective_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


-- Ensure columns exist if an older public.members table was already present
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS chapter_code public.chapter_code NOT NULL DEFAULT 'AWS_SBG';
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS exit_reason TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS exit_effective_date DATE;

CREATE TABLE IF NOT EXISTS public.official_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  chapter_code public.chapter_code NOT NULL,
  letter_type public.letter_type NOT NULL DEFAULT 'joining',
  letter_ref_id TEXT UNIQUE NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_date DATE,
  tenure TEXT,
  reason TEXT,
  notice_period TEXT,
  custom_clauses JSONB DEFAULT '[]'::jsonb,
  handover_required BOOLEAN DEFAULT FALSE,
  rehire_eligible BOOLEAN DEFAULT TRUE,
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  revoked_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. CERTIFICATES & EVENTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.certificate_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code,
  name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  field_positions JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT FALSE,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'WORKSHOP',
  event_date DATE NOT NULL,
  venue TEXT,
  check_in_code TEXT UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.event_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  attendee_name TEXT NOT NULL,
  attendee_email TEXT NOT NULL,
  branch TEXT,
  semester TEXT,
  checked_in_at TIMESTAMPTZ DEFAULT NOW(),
  certificate_issued BOOLEAN DEFAULT FALSE,
  UNIQUE (event_id, attendee_email)
);

CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id TEXT UNIQUE NOT NULL,
  member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  template_id UUID REFERENCES public.certificate_templates(id) ON DELETE SET NULL,
  chapter_code public.chapter_code NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_email TEXT,
  recipient_college TEXT DEFAULT 'ITM (sls) Baroda University',
  recipient_department TEXT DEFAULT 'Computer Science & Engineering',
  event_title TEXT NOT NULL,
  category TEXT DEFAULT 'WORKSHOP',
  badge_type TEXT DEFAULT 'COMPLETION',
  theme TEXT DEFAULT 'GOLD_NAVY',
  verification_hash TEXT UNIQUE NOT NULL,
  field_positions JSONB DEFAULT '{}'::jsonb,
  issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date TEXT DEFAULT 'Lifetime Validity',
  email_sent BOOLEAN DEFAULT FALSE,
  revoked_at TIMESTAMPTZ,
  revoked_reason TEXT,
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. FINANCE, SWAGS (LEDGER-BASED), HARDWARE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  allocated_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  venue_budget NUMERIC(12,2) DEFAULT 0,
  catering_budget NUMERIC(12,2) DEFAULT 0,
  swag_budget NUMERIC(12,2) DEFAULT 0,
  marketing_budget NUMERIC(12,2) DEFAULT 0,
  other_expenses NUMERIC(12,2) DEFAULT 0,
  fiscal_year TEXT DEFAULT '2026-27',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS public.vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  budget_id UUID REFERENCES public.budgets(id) ON DELETE SET NULL,
  voucher_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  vendor TEXT,
  receipt_path TEXT,
  expense_date DATE DEFAULT CURRENT_DATE,
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status public.approval_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_note TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT voucher_self_approval_blocked CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by)
);

CREATE TABLE IF NOT EXISTS public.sponsorships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  sponsor_name TEXT NOT NULL,
  category TEXT DEFAULT 'Corporate Sponsorship',
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  received_date DATE DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.swag_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  unit_cost NUMERIC(10,2) DEFAULT 0,
  reorder_level INT DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.swag_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  swag_item_id UUID NOT NULL REFERENCES public.swag_items(id) ON DELETE CASCADE,
  movement public.movement_type NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  recipient_name TEXT,
  reason TEXT,
  approval_status public.approval_status NOT NULL DEFAULT 'approved',
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE VIEW public.swag_stock
WITH (security_invoker = true) AS
SELECT
  si.id AS swag_item_id,
  si.chapter_code,
  si.sku,
  si.name,
  si.category,
  si.unit_cost,
  si.reorder_level,
  COALESCE(SUM(
    CASE
      WHEN sm.approval_status <> 'approved' THEN 0
      WHEN sm.movement IN ('in', 'returned') THEN sm.quantity
      WHEN sm.movement IN ('out', 'allocated', 'damaged', 'lost') THEN -sm.quantity
      ELSE 0
    END
  ), 0)::INT AS current_stock
FROM public.swag_items si
LEFT JOIN public.swag_movements sm ON sm.swag_item_id = si.id
GROUP BY si.id;

CREATE TABLE IF NOT EXISTS public.hardware_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  asset_tag TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  condition TEXT DEFAULT 'GOOD',
  total_qty INT DEFAULT 1 CHECK (total_qty >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hardware_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hardware_item_id UUID NOT NULL REFERENCES public.hardware_items(id) ON DELETE CASCADE,
  borrower_name TEXT NOT NULL,
  borrower_email TEXT,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  due_date DATE,
  returned_at TIMESTAMPTZ,
  notes TEXT
);

-- ------------------------------------------------------------------------------
-- 6. DIRECTORS HUB, HELPDESK, EMAIL DISPATCH, NOTIFICATIONS & AUDIT LOGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  meeting_code TEXT UNIQUE,
  title TEXT NOT NULL,
  meeting_date DATE NOT NULL DEFAULT CURRENT_DATE,
  attendees TEXT,
  agenda TEXT,
  resolutions TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cloud_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  name TEXT NOT NULL,
  service_type TEXT DEFAULT 'AWS Cloud',
  region TEXT DEFAULT 'ap-south-1',
  status TEXT DEFAULT 'HEALTHY',
  latency TEXT,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.outreach_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_code public.chapter_code NOT NULL,
  college TEXT NOT NULL,
  partnership_type TEXT,
  contact_email TEXT,
  status TEXT DEFAULT 'PROPOSAL_SENT',
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,
  chapter_code public.chapter_code,
  title TEXT NOT NULL,
  description TEXT,
  urgency TEXT DEFAULT 'MEDIUM',
  status public.ticket_status NOT NULL DEFAULT 'ON_DISCUSS',
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT,
  author_role TEXT,
  author_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT,
  body TEXT NOT NULL,
  image_path TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.email_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  certificate_id UUID REFERENCES public.certificates(id) ON DELETE SET NULL,
  chapter_code public.chapter_code,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT,
  sender_email TEXT,
  ref_id TEXT,
  dispatch_type TEXT DEFAULT 'offer_letter',
  status TEXT NOT NULL,
  error_message TEXT,
  dispatched_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT,
  link_view TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. PUBLIC VERIFICATION RPCs (SECURITY DEFINER, NO TABLE EXPOSURE)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_certificate(p_lookup TEXT)
RETURNS JSONB AS $$
DECLARE
  v_clean TEXT := TRIM(COALESCE(p_lookup, ''));
  v_row RECORD;
  v_tpl_path TEXT;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  SELECT c.*, ct.storage_path AS tpl_path
  INTO v_row
  FROM public.certificates c
  LEFT JOIN public.certificate_templates ct ON ct.id = c.template_id
  WHERE LOWER(c.credential_id) = LOWER(v_clean)
     OR LOWER(c.verification_hash) = LOWER(v_clean)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_tpl_path := v_row.tpl_path;

  RETURN jsonb_build_object(
    'id', v_row.credential_id,
    'credentialId', v_row.credential_id,
    'recipientName', v_row.recipient_name,
    'recipientCollege', v_row.recipient_college,
    'recipientDepartment', v_row.recipient_department,
    'eventTitle', v_row.event_title,
    'category', v_row.category,
    'organization', v_row.chapter_code,
    'issuedDate', v_row.issued_date,
    'expiryDate', v_row.expiry_date,
    'badgeType', v_row.badge_type,
    'theme', v_row.theme,
    'hash', v_row.verification_hash,
    'fieldPositions', v_row.field_positions,
    'templatePath', v_tpl_path,
    'verifiedStatus', CASE WHEN v_row.revoked_at IS NOT NULL THEN 'REVOKED' ELSE 'AUTHENTIC_VERIFIED' END,
    'revokedAt', v_row.revoked_at,
    'revokedReason', v_row.revoked_reason
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.verify_certificate(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.verify_offer_letter(p_ref_id TEXT)
RETURNS JSONB AS $$
DECLARE
  v_clean TEXT := TRIM(COALESCE(p_ref_id, ''));
  v_letter RECORD;
  v_member RECORD;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_letter
  FROM public.official_letters
  WHERE LOWER(letter_ref_id) = LOWER(v_clean)
  LIMIT 1;

  IF FOUND THEN
    SELECT * INTO v_member FROM public.members WHERE id = v_letter.member_id LIMIT 1;
    RETURN jsonb_build_object(
      'letterRefId', v_letter.letter_ref_id,
      'letterType', v_letter.letter_type,
      'issueDate', v_letter.issue_date,
      'effectiveDate', v_letter.effective_date,
      'tenure', v_letter.tenure,
      'reason', v_letter.reason,
      'noticePeriod', v_letter.notice_period,
      'customClauses', v_letter.custom_clauses,
      'handoverRequired', v_letter.handover_required,
      'rehireEligible', v_letter.rehire_eligible,
      'revokedAt', v_letter.revoked_at,
      'revokedReason', v_letter.revoked_reason,
      'organization', v_letter.chapter_code,
      'name', v_member.name,
      'department', v_member.department,
      'designation', v_member.designation,
      'roleType', v_member.role_type,
      'isCoLead', v_member.is_co_lead,
      'semester', v_member.semester,
      'branch', v_member.branch,
      'responsibilities', COALESCE(v_member.responsibilities, '[]'::jsonb),
      'status', CASE WHEN v_letter.revoked_at IS NOT NULL THEN 'REVOKED' ELSE 'VERIFIED' END
    );
  END IF;

  -- Fallback: check members table directly for legacy joining letters
  SELECT * INTO v_member
  FROM public.members
  WHERE LOWER(letter_ref_id) = LOWER(v_clean)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'letterRefId', v_member.letter_ref_id,
    'letterType', CASE
      WHEN v_member.status = 'Terminated' THEN 'termination'
      WHEN v_member.status = 'Fired' THEN 'fire'
      ELSE 'joining'
    END,
    'issueDate', v_member.issue_date,
    'effectiveDate', v_member.exit_effective_date,
    'tenure', v_member.tenure,
    'reason', v_member.exit_reason,
    'organization', v_member.chapter_code,
    'name', v_member.name,
    'department', v_member.department,
    'designation', v_member.designation,
    'roleType', v_member.role_type,
    'isCoLead', v_member.is_co_lead,
    'semester', v_member.semester,
    'branch', v_member.branch,
    'responsibilities', COALESCE(v_member.responsibilities, '[]'::jsonb),
    'status', 'VERIFIED'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.verify_offer_letter(TEXT) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- 8. STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsorships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swag_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swag_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hardware_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hardware_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cloud_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Chapters: public read (for login screen branding), admin/developer/media update
CREATE POLICY "chapters_public_read" ON public.chapters FOR SELECT USING (true);
CREATE POLICY "chapters_write_privileged" ON public.chapters FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'developer', 'media_creative']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'developer', 'media_creative']::public.app_role[]));

-- Profiles: self read, admin full read/write
CREATE POLICY "profiles_self_read" ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.has_any_role(ARRAY['admin', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "profiles_admin_update" ON public.profiles FOR UPDATE
  USING (public.has_any_role(ARRAY['admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin']::public.app_role[]));

-- Members: authenticated read, admin/co_lead/legal_doc write
CREATE POLICY "members_auth_read" ON public.members FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "members_write_ops" ON public.members FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]));

-- Official Letters: own letter or privileged roles read; admin/co_lead/legal_doc write
CREATE POLICY "letters_read" ON public.official_letters FOR SELECT
  USING (
    public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc', 'faculty_advisor', 'treasurer']::public.app_role[])
    OR EXISTS (SELECT 1 FROM public.members m WHERE m.id = member_id AND m.profile_id = auth.uid())
  );
CREATE POLICY "letters_write" ON public.official_letters FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]));

-- Certificates: own or privileged read; admin/legal_doc write
CREATE POLICY "certs_read" ON public.certificates FOR SELECT
  USING (
    public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc', 'faculty_advisor', 'developer', 'media_creative']::public.app_role[])
    OR LOWER(recipient_email) = LOWER(COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), ''))
  );
CREATE POLICY "certs_write" ON public.certificates FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'legal_doc']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'legal_doc']::public.app_role[]));

CREATE POLICY "cert_templates_read" ON public.certificate_templates FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "cert_templates_write" ON public.certificate_templates FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'legal_doc', 'media_creative', 'developer']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'legal_doc', 'media_creative', 'developer']::public.app_role[]));

-- Finance tables: admin, treasurer, co_lead, faculty_advisor
CREATE POLICY "finance_budgets_rw" ON public.budgets FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_vouchers_rw" ON public.vouchers FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_sponsorships_rw" ON public.sponsorships FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_swag_items_rw" ON public.swag_items FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_swag_movements_rw" ON public.swag_movements FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_hardware_rw" ON public.hardware_items FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "finance_hardware_loans_rw" ON public.hardware_loans FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'treasurer', 'co_lead', 'faculty_advisor']::public.app_role[]));

-- Events & attendance
CREATE POLICY "events_read" ON public.events FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "events_write" ON public.events FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]));
CREATE POLICY "attendance_read" ON public.event_attendance FOR SELECT
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "attendance_insert" ON public.event_attendance FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Directors hub tables
CREATE POLICY "meetings_rw" ON public.meetings FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'faculty_advisor', 'member']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'faculty_advisor']::public.app_role[]));
CREATE POLICY "cloud_services_rw" ON public.cloud_services FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'developer', 'member']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'developer']::public.app_role[]));
CREATE POLICY "outreach_partners_rw" ON public.outreach_partners FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'media_creative', 'member']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'media_creative']::public.app_role[]));

-- Tickets & messages: authenticated users can create & read own or privileged all
CREATE POLICY "tickets_read" ON public.tickets FOR SELECT
  USING (author_id = auth.uid() OR public.has_any_role(ARRAY['admin', 'co_lead', 'faculty_advisor', 'legal_doc', 'developer', 'treasurer', 'media_creative']::public.app_role[]));
CREATE POLICY "tickets_insert" ON public.tickets FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "tickets_update" ON public.tickets FOR UPDATE
  USING (author_id = auth.uid() OR public.has_any_role(ARRAY['admin', 'co_lead']::public.app_role[]));

CREATE POLICY "ticket_msgs_read" ON public.ticket_messages FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "ticket_msgs_insert" ON public.ticket_messages FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Departments, Dispatches, Notifications, Audit Logs
CREATE POLICY "departments_read" ON public.departments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "departments_write" ON public.departments FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead']::public.app_role[]));

CREATE POLICY "email_dispatches_rw" ON public.email_dispatches FOR ALL
  USING (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['admin', 'co_lead', 'legal_doc']::public.app_role[]));

CREATE POLICY "notifications_self" ON public.notifications FOR ALL
  USING (user_id = auth.uid() OR public.has_any_role(ARRAY['admin']::public.app_role[]));

CREATE POLICY "audit_logs_read_admin" ON public.audit_logs FOR SELECT
  USING (public.has_any_role(ARRAY['admin']::public.app_role[]));
CREATE POLICY "audit_logs_insert_auth" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Seed base chapters
INSERT INTO public.chapters (code, name, short_name, official_email, ref_prefix)
VALUES
  ('AWS_SBG', 'AWS Student Builder Group', 'AWS SBG', 'aws.itmbu@gmail.com', 'AWS-SBG/ITMBU/2026-27'),
  ('TECHNO_LAB', 'Techno Lab (Techno+Techies Community)', 'Techno Lab', 'technolabclub25@gmail.com', 'TECHNO-LAB/ITMBU/2026-27'),
  ('GDGOC', 'Google Developer Groups on Campus', 'GDGoC', 'gdgoc.itmbu@gmail.com', 'GDGOC/ITMBU/2026-27')
ON CONFLICT (code) DO NOTHING;

-- ==============================================================================
-- STORAGE BUCKETS (Create in Supabase Dashboard > Storage)
--   branding (public), certificate-bg (public), receipts (private),
--   ticket-images (private), avatars (public)
-- ==============================================================================
-- ============================================================================
-- THE CLUB QUERY — DOCUMENTATION EDITOR MIGRATION
-- Run this manually in your Supabase SQL Editor (do NOT auto-run).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Documents table
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  chapter text not null default 'AWS_SBG',
  title text not null default 'Untitled Document',
  doc_type text not null default 'circular',
  content_json jsonb not null default '{}'::jsonb,
  source_docx_path text,
  status text not null default 'draft',
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documents_chapter_updated
  on public.documents (chapter, updated_at desc);

-- 2. Document Versions table (for version history & restore)
create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  version_number integer not null default 1,
  content_json jsonb not null,
  summary text,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_document_versions_doc_id
  on public.document_versions (document_id, created_at desc);

-- 3. Updated_at trigger
create or replace function public.touch_documents_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_documents_updated_at on public.documents;
create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.touch_documents_updated_at();

-- 4. Row Level Security (RLS)
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;

-- Helper function to check editor write roles
create or replace function public.can_edit_club_documents()
returns boolean as $$
declare
  jwt_role text;
begin
  jwt_role := lower(coalesce(
    auth.jwt() -> 'user_metadata' ->> 'role',
    auth.jwt() -> 'app_metadata' ->> 'role',
    ''
  ));
  return jwt_role in ('admin', 'super_admin', 'co_lead', 'legal_docs', 'doc_provider', 'core_member');
end;
$$ language plpgsql security definer;

-- Read policies (authenticated users can read)
drop policy if exists "documents_read_all" on public.documents;
create policy "documents_read_all"
  on public.documents for select
  using (true);

drop policy if exists "document_versions_read_all" on public.document_versions;
create policy "document_versions_read_all"
  on public.document_versions for select
  using (true);

-- Write policies (admin, co_lead, legal_docs, core_member only; others read-only)
drop policy if exists "documents_write_authorized" on public.documents;
create policy "documents_write_authorized"
  on public.documents for all
  using (public.can_edit_club_documents())
  with check (public.can_edit_club_documents());

drop policy if exists "document_versions_write_authorized" on public.document_versions;
create policy "document_versions_write_authorized"
  on public.document_versions for all
  using (public.can_edit_club_documents())
  with check (public.can_edit_club_documents());

-- 5. Storage Buckets (run in Supabase Dashboard -> Storage or via SQL)
insert into storage.buckets (id, name, public)
values ('documents-originals', 'documents-originals', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('documents-assets', 'documents-assets', true)
on conflict (id) do nothing;
-- ============================================================================
-- THE CLUB QUERY — V4 EXTENSIONS MIGRATION
-- Run AFTER v4_schema.sql and supabase_documents_migration.sql.
-- Do NOT auto-run against live DB.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Generic Approvals Pipeline (Budgets, Vouchers, Swags, Hardware)
create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null, -- 'budget' | 'voucher' | 'swag_allotment' | 'hardware_loan'
  entity_id text not null,
  chapter_code text not null default 'AWS_SBG',
  stage integer not null default 1,
  required_role text not null,
  submitter_id uuid,
  approver_id uuid,
  status text not null default 'pending', -- 'pending' | 'approved' | 'rejected'
  reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_approvals_entity
  on public.approvals (entity_type, entity_id, stage);

-- Separation-of-duties trigger:
-- 1) Submitter cannot approve their own item (unless admin override with mandatory reason).
-- 2) One person cannot approve two stages of the same item.
create or replace function public.enforce_approval_separation_of_duties()
returns trigger as $$
declare
  actor_role text;
  prior_count integer;
begin
  if new.status in ('approved', 'rejected') and new.approver_id is not null then
    actor_role := lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', ''));

    if new.submitter_id is not null and new.approver_id = new.submitter_id then
      if not (actor_role in ('admin', 'super_admin') and coalesce(trim(new.reason), '') <> '') then
        raise exception 'Separation of duties violation: submitter cannot approve their own item.';
      end if;
    end if;

    select count(*) into prior_count
    from public.approvals
    where entity_type = new.entity_type
      and entity_id = new.entity_id
      and stage <> new.stage
      and status = 'approved'
      and approver_id = new.approver_id;

    if prior_count > 0 then
      if not (actor_role in ('admin', 'super_admin') and coalesce(trim(new.reason), '') <> '') then
        raise exception 'Separation of duties violation: one person cannot approve two stages of the same item.';
      end if;
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_approvals_sod on public.approvals;
create trigger trg_approvals_sod
  before insert or update on public.approvals
  for each row execute function public.enforce_approval_separation_of_duties();

alter table public.approvals enable row level security;

drop policy if exists "approvals_read_all" on public.approvals;
create policy "approvals_read_all" on public.approvals for select using (true);

drop policy if exists "approvals_write_auth" on public.approvals;
create policy "approvals_write_auth" on public.approvals for all
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

-- 2. In-App Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  chapter_code text not null default 'AWS_SBG',
  title text not null,
  body text,
  link_view text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_read_own" on public.notifications;
create policy "notifications_read_own" on public.notifications for select
  using (user_id is null or user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update
  using (user_id is null or user_id = auth.uid());

drop policy if exists "notifications_insert_auth" on public.notifications;
create policy "notifications_insert_auth" on public.notifications for insert
  with check (auth.uid() is not null);

-- 3. Event Attendance (QR Check-In -> 1-click Certificate Issue)
create table if not exists public.event_attendance (
  id uuid primary key default gen_random_uuid(),
  chapter_code text not null default 'AWS_SBG',
  event_title text not null,
  attendee_name text not null,
  attendee_email text,
  enrollment_no text,
  checked_in_at timestamptz not null default now(),
  certificate_issued boolean not null default false
);

alter table public.event_attendance enable row level security;

drop policy if exists "event_attendance_read_all" on public.event_attendance;
create policy "event_attendance_read_all" on public.event_attendance for select using (true);

drop policy if exists "event_attendance_write_auth" on public.event_attendance;
create policy "event_attendance_write_auth" on public.event_attendance for all
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

-- 4. Additional Storage Buckets
insert into storage.buckets (id, name, public)
values ('figma-imports', 'figma-imports', true)
on conflict (id) do nothing;


-- ==============================================================================
-- SUPER ADMIN PROFILE ACTIVATION (Run after creating user in Supabase Auth)
-- ==============================================================================
INSERT INTO public.profiles (id, email, full_name, role, status, chapter_code, allowed_chapters, approved_at)
SELECT
  u.id,
  LOWER(u.email),
  'Bhavikkumar Patel',
  'admin'::public.app_role,
  'active'::public.profile_status,
  'AWS_SBG'::public.chapter_code,
  ARRAY['AWS_SBG', 'TECHNO_LAB', 'GDGOC']::public.chapter_code[],
  NOW()
FROM auth.users u
WHERE LOWER(u.email) = 'bhavik.itmbu@gmail.com'
ON CONFLICT (id) DO UPDATE SET
  role = 'admin'::public.app_role,
  status = 'active'::public.profile_status,
  chapter_code = 'AWS_SBG'::public.chapter_code,
  allowed_chapters = ARRAY['AWS_SBG', 'TECHNO_LAB', 'GDGOC']::public.chapter_code[],
  approved_at = NOW();
