import { useEffect, useState } from 'react';

function detectTouchOrMobile() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.matchMedia('(hover: none)').matches ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(max-width: 767px)').matches
  );
}

export default function useChartTooltipTrigger() {
  const [trigger, setTrigger] = useState(() => (detectTouchOrMobile() ? 'click' : 'hover'));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mqHover = window.matchMedia('(hover: none)');
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    const mqWidth = window.matchMedia('(max-width: 767px)');

    const update = () => {
      setTrigger(detectTouchOrMobile() ? 'click' : 'hover');
    };

    mqHover.addEventListener?.('change', update);
    mqCoarse.addEventListener?.('change', update);
    mqWidth.addEventListener?.('change', update);
    return () => {
      mqHover.removeEventListener?.('change', update);
      mqCoarse.removeEventListener?.('change', update);
      mqWidth.removeEventListener?.('change', update);
    };
  }, []);

  return trigger;
}
