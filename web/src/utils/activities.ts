import type { IconName } from '../components/Graphics.tsx';

export const activityCategories: Record<string, { icon: IconName; label: string }> = {
  sight: { icon: 'camera', label: 'Látnivaló' },
  culture: { icon: 'landmark', label: 'Múzeum, kultúra' },
  food: { icon: 'utensils', label: 'Étkezés' },
  rest: { icon: 'coffee', label: 'Pihenés' },
  transport: { icon: 'train', label: 'Közlekedés' },
  nature: { icon: 'leaf', label: 'Természet' },
  shopping: { icon: 'bag', label: 'Vásárlás' },
};

export function activityMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function activityTime(minutes: number) {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
