-- ========================================================
-- DO-DAILY: ADD EXTENDED TASK CATEGORIES
-- ========================================================

alter type public.task_category add value if not exists 'work';
alter type public.task_category add value if not exists 'finance';
alter type public.task_category add value if not exists 'home';
alter type public.task_category add value if not exists 'sport';
alter type public.task_category add value if not exists 'shopping';

