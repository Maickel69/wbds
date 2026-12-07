import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Eye, EyeOff, Image as ImageIcon, Shield } from 'lucide-react';

interface AmpayCanvasProps {
  onImageChange: (dataUrl: string | undefined) => void;
}

export const AmpayCanvas: React.FC<AmpayCanvasProps> = ({ onImageChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalDataUrlRef = useRef<string | null>(null);
  const sanitizedDataUrlRef = useRef<string | null>(null);

  const [hasImage, setHasImage] = useState(false);
  const [brushSize, setBrushSize] = useState<10 | 18>(12 as 10 | 18);
  const [isDrawing, setIsDrawing] = useState(false);
  const [comparingOriginal, setComparingOriginal] = useState(false);

  useEffect(() => {
    setBrushSize(10);
  }, []);

  const syncSanitized = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/jpeg', 0.84);
    sanitizedDataUrlRef.current = url;
    onImageChange(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const maxWidth = 640;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        originalDataUrlRef.current = canvas.toDataURL('image/jpeg', 0.9);
        setHasImage(true);
        setComparingOriginal(false);
        syncSanitized();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const pixelateRegion = (rx: number, ry: number, rw: number, rh: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const startX = Math.max(0, Math.floor(rx));
    const startY = Math.max(0, Math.floor(ry));
    const endX = Math.min(canvas.width, Math.ceil(rx + rw));
    const endY = Math.min(canvas.height, Math.ceil(ry + rh));
    const step = brushSize;

    for (let y = startY; y < endY; y += step) {
      for (let x = startX; x < endX; x += step) {
        const w = Math.min(step, endX - x);
        const h = Math.min(step, endY - y);
        const pixel = ctx.getImageData(
          Math.min(canvas.width - 1, x + Math.floor(w / 2)),
          Math.min(canvas.height - 1, y + Math.floor(h / 2)),
          1,
          1,
        ).data;
        ctx.fillStyle = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
        ctx.fillRect(x, y, w, h);
      }
    }
    syncSanitized();
  };

  const autoBlurHeader = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) return;
    pixelateRegion(0, 0, canvas.width, Math.max(44, Math.round(canvas.height * 0.16)));
  };

  const toggleCompare = () => {
    const canvas = canvasRef.current;
    if (!canvas || !originalDataUrlRef.current || !sanitizedDataUrlRef.current) return;
    const next = !comparingOriginal;
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = next ? originalDataUrlRef.current : sanitizedDataUrlRef.current;
    setComparingOriginal(next);
  };

  const clearImage = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    originalDataUrlRef.current = null;
    sanitizedDataUrlRef.current = null;
    setHasImage(false);
    setComparingOriginal(false);
    onImageChange(undefined);
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '0.88rem' }}>Modo Ampay Seguro (sin metadatos EXIF)</strong>
        {hasImage && (
          <button type="button" onClick={clearImage} className="wbds-btn wbds-btn-sm">
            <Eraser size={14} />
            <span>Quitar captura</span>
          </button>
        )}
      </div>

      <div className="wbds-canvas-wrap">
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            fontSize: '0.84rem',
            color: 'var(--soft)',
          }}
        >
          <ImageIcon size={16} />
          <span>{hasImage ? 'Arrastra sobre la foto para pixelar caras o números' : 'Seleccionar imagen / captura'}</span>
          <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
        </label>

        <canvas
          ref={canvasRef}
          style={{ display: hasImage ? 'block' : 'none', margin: '10px auto 0' }}
          onPointerDown={(e) => {
            if (comparingOriginal) return;
            setIsDrawing(true);
            const pt = getCoords(e);
            const radius = brushSize * 1.5;
            pixelateRegion(pt.x - radius, pt.y - radius, radius * 2, radius * 2);
          }}
          onPointerMove={(e) => {
            if (!isDrawing || comparingOriginal) return;
            const pt = getCoords(e);
            const radius = brushSize * 1.5;
            pixelateRegion(pt.x - radius, pt.y - radius, radius * 2, radius * 2);
          }}
          onPointerUp={() => setIsDrawing(false)}
          onPointerLeave={() => setIsDrawing(false)}
        />
      </div>

      {hasImage && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={autoBlurHeader} className="wbds-btn wbds-btn-caliz wbds-btn-sm">
            <Shield size={14} />
            <span>Auto-difuminar cabecera</span>
          </button>

          <button
            type="button"
            onClick={() => setBrushSize((b) => (b === 10 ? 18 : 10))}
            className="wbds-btn wbds-btn-sm"
          >
            <span>Brocha: {brushSize}px</span>
          </button>

          <button type="button" onClick={toggleCompare} className="wbds-btn wbds-btn-sm">
            {comparingOriginal ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{comparingOriginal ? 'Ver censurada' : 'Comparar'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
