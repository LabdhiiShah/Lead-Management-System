-- 1. Profiles Table (Extends Supabase Auth)
CREATE TABLE public.profiles (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name text,
  username text UNIQUE,
  role text DEFAULT 'employee' CHECK (role IN ('admin', 'employee')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Leads Table
CREATE TABLE public.leads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL,
  contact_number text NOT NULL,
  secondary_phone text,
  company_name text,
  lead_source text,
  status text DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Follow-up', 'Converted', 'Lost')),
  follow_up_date date,
  remarks text,
  assigned_to uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  deleted_at timestamp with time zone,
  archived_by uuid REFERENCES public.profiles(id),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Lead Activities Table (Audit Trail)
CREATE TABLE public.lead_activities (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id),
  action text NOT NULL,
  details text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Row Level Security (RLS) Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile." ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Leads Policies (API routes handle role-based restrictions)
CREATE POLICY "Enable read access for authenticated users" ON public.leads FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable insert for authenticated users" ON public.leads FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users" ON public.leads FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Enable delete for authenticated users" ON public.leads FOR DELETE TO authenticated USING (true);

-- Activities Policies
CREATE POLICY "Enable all for authenticated users" ON public.lead_activities FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Indexes for Performance
CREATE INDEX idx_profiles_username ON public.profiles (username);
CREATE INDEX idx_leads_search ON public.leads (full_name, email, contact_number);
CREATE INDEX idx_leads_company ON public.leads (company_name);