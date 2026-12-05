-- ============================================================================
-- EKVANT AC SERVICE - Default Seed Data (005_seed_defaults.sql)
-- NOTE: Launch scope strictly includes AC Installation & AC Servicing ONLY.
-- ============================================================================

INSERT INTO public.company_settings (
  business_name,
  parent_company,
  logo_url,
  phone,
  whatsapp,
  email,
  location,
  default_tax_rate,
  invoice_prefix,
  service_areas,
  service_catalog,
  whatsapp_provider_configured,
  sms_provider_configured
)
SELECT
  'EKVANT AC SERVICE',
  'EKVANT GROUP',
  '/ekvant-logo.jpg',
  '9009718857',
  '9009718857',
  'ekvantgroup.info@gmail.com',
  'Ratlam, Madhya Pradesh, India',
  0.00,
  'EKV-INV',
  '["Station Road","Freeganj","Do Batti","Alkapuri","Shastri Nagar","Kasturba Nagar","Sailana Road","Mhow Road","Industrial Area","Jaora Road","Ratlam City"]'::jsonb,
  '[
    {
      "id": "svc-install-split",
      "service_type": "AC Installation",
      "ac_type": "Split",
      "title_en": "Split AC Standard Installation",
      "title_hi": "स्प्लिट एसी स्टैंडर्ड इंस्टॉलेशन",
      "base_price": 1499,
      "description_en": "Indoor & outdoor unit mounting, copper piping connection, vacuuming & cooling check.",
      "description_hi": "इनडोर व आउटडोर यूनिट माउंटिंग, कॉपर पाइप कनेक्शन, वैक्यूमिंग और कूलिंग जांच।"
    },
    {
      "id": "svc-install-window",
      "service_type": "AC Installation",
      "ac_type": "Window",
      "title_en": "Window AC Installation",
      "title_hi": "विंडो एसी इंस्टॉलेशन",
      "base_price": 799,
      "description_en": "Precision frame fitting, leveling, electrical check and airflow testing.",
      "description_hi": "सटीक फ्रेम फिटिंग, लेवलिंग, इलेक्ट्रिकल जांच और एयरफ्लो टेस्टिंग।"
    },
    {
      "id": "svc-service-split",
      "service_type": "AC Servicing",
      "ac_type": "Split",
      "title_en": "Split AC Foam-Jet Servicing",
      "title_hi": "स्प्लिट एसी फोम-जेट सर्विसिंग",
      "base_price": 599,
      "description_en": "Deep coil & blower cleaning, drain line flush, filter wash and performance inspection.",
      "description_hi": "डीप कॉइल व ब्लोअर क्लीनिंग, ड्रेन पाइप सफाई, फिल्टर वॉश और परफॉर्मेंस जांच।"
    },
    {
      "id": "svc-service-window",
      "service_type": "AC Servicing",
      "ac_type": "Window",
      "title_en": "Window AC Deep Servicing",
      "title_hi": "विंडो एसी डीप सर्विसिंग",
      "base_price": 499,
      "description_en": "High-pressure jet cleaning of condenser & evaporator coils with airflow optimization.",
      "description_hi": "कंडेंसर व इवैपोरेटर कॉइल की हाई-प्रेशर जेट सफाई और बेहतर कूलिंग जांच।"
    }
  ]'::jsonb,
  FALSE,
  FALSE
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings);
