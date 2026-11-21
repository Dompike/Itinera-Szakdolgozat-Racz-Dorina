export const fallbackDestinationImage = 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4';

export function destinationImageUrl(imageRef: string, width: number): string;
export function destinationImageUrl(imageRef: string | null | undefined, width: number): string | undefined;
export function destinationImageUrl(imageRef: string | null | undefined, width: number) {
  if (!imageRef) return undefined;
  if (!imageRef.startsWith('https://images.unsplash.com/')) return imageRef;

  const image = new URL(imageRef);
  image.searchParams.set('auto', 'format');
  image.searchParams.set('fit', 'crop');
  image.searchParams.set('w', String(width));
  image.searchParams.set('q', '80');
  return image.href;
}

export const destinationPhotoCreditsUrl = `${import.meta.env.BASE_URL}destination-photo-credits.html`;
