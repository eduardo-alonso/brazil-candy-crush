import { useEffect, useState, type ComponentType } from 'react';

import type { FxProps } from './fx-props';

/** On web, Skia needs its WebAssembly file first. Until then the game runs without particles. */
export function FxLayer(props: FxProps) {
  const [loaded, setLoaded] = useState<{ Canvas: ComponentType<FxProps> } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { LoadSkiaWeb } = await import('@shopify/react-native-skia/lib/module/web');
      await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
      const { FxCanvas } = await import('./fx-canvas');
      if (mounted) setLoaded({ Canvas: FxCanvas });
    })().catch((error) => console.warn('Particles are off: Skia did not load.', error));
    return () => {
      mounted = false;
    };
  }, []);

  return loaded && <loaded.Canvas {...props} />;
}
