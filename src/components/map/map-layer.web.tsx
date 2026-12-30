import { useEffect, useState, type ComponentType } from 'react';

import type { MapProps } from './map-props';

/** On web, Skia needs its WebAssembly file before the map can be drawn. */
export function MapLayer(props: MapProps) {
  const [loaded, setLoaded] = useState<{ Canvas: ComponentType<MapProps> } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { LoadSkiaWeb } = await import('@shopify/react-native-skia/lib/module/web');
      await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
      const { MapCanvas } = await import('./map-canvas');
      if (mounted) setLoaded({ Canvas: MapCanvas });
    })().catch((error) => console.warn('The map is off: Skia did not load.', error));
    return () => {
      mounted = false;
    };
  }, []);

  return loaded && <loaded.Canvas {...props} />;
}
