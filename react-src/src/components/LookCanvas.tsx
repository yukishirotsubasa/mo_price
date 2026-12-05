import { useEffect, useRef } from 'react';
import { LOOK_HEIGHT, LOOK_WIDTH, drawLook, type Look, type RenderEnv } from '../lib/playerLook';

/** 把一組玩家外觀（Look）畫成固定尺寸的 canvas；scale 只影響顯示大小，不影響繪製解析度 */
export function LookCanvas({ look, env, scale, smooth = false }: { look: Look; env: RenderEnv; scale: number; smooth?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawLook(ctx, look, env);
  }, [look, env]);
  return (
    <canvas
      ref={ref}
      className={`pv-canvas ${smooth ? 'smooth' : ''}`}
      width={LOOK_WIDTH}
      height={LOOK_HEIGHT}
      style={{ width: LOOK_WIDTH * scale, height: LOOK_HEIGHT * scale }}
    />
  );
}
