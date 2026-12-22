import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  alpha: number;
  phase: number;
}

export function BackgroundEffects() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animationFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const particleCount = Math.min(42, Math.max(18, Math.floor((width * height) / 38000)));
    const particles: Particle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const initParticles = () => {
      particles.length = 0;
      for (let i = 0; i < particleCount; i += 1) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 1 + Math.random() * 2.1,
          speedY: 0.14 + Math.random() * 0.34,
          speedX: (Math.random() - 0.5) * 0.18,
          alpha: 0.16 + Math.random() * 0.42,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!prefersReduced) {
          p.y -= p.speedY;
          p.x += p.speedX + Math.sin(time * 0.0008 + p.phase) * 0.08;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }

        const pulse = prefersReduced ? 1 : 0.72 + Math.sin(time * 0.0018 + p.phase) * 0.28;
        const glowRadius = p.radius * 5.2;
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        gradient.addColorStop(0, `rgba(255, 0, 51, ${p.alpha * pulse})`);
        gradient.addColorStop(0.45, `rgba(153, 0, 31, ${p.alpha * 0.38 * pulse})`);
        gradient.addColorStop(1, 'rgba(153, 0, 31, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 92, 122, ${Math.min(1, p.alpha * 1.45 * pulse)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        animationFrameId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    initParticles();
    drawFrame(0);

    const onResize = () => {
      resize();
      if (prefersReduced) {
        drawFrame(0);
      }
    };

    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[#050505]" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 8%, rgba(153, 0, 31, 0.22) 0%, rgba(5, 5, 5, 0) 44%), radial-gradient(circle at 86% 24%, rgba(255, 0, 51, 0.1) 0%, rgba(5, 5, 5, 0) 42%), radial-gradient(circle at 50% 95%, rgba(153, 0, 31, 0.18) 0%, rgba(5, 5, 5, 0) 48%)',
        }}
      />
      <div className="iot-grid-bg absolute inset-0 opacity-75" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="iot-scanline-overlay absolute inset-0 opacity-20" />
    </div>
  );
}
