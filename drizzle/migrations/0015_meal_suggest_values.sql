-- Meal suggestions ("What should I eat?") get their own AI quota kind, and a meal logged from a suggestion is marked as such.
ALTER TABLE public.ai_calls DROP CONSTRAINT IF EXISTS ai_calls_kind_check;
ALTER TABLE public.ai_calls ADD CONSTRAINT ai_calls_kind_check
  CHECK (kind = ANY (ARRAY['program_import'::text, 'coach_summary'::text, 'nutrition_plan'::text, 'meal_estimate'::text, 'meal_suggest'::text]));
ALTER TABLE public.meals DROP CONSTRAINT IF EXISTS meals_source_check;
ALTER TABLE public.meals ADD CONSTRAINT meals_source_check
  CHECK (source = ANY (ARRAY['photo'::text, 'text'::text, 'manual'::text, 'suggestion'::text]));