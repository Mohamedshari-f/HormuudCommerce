import { useState } from 'react';
import { FiImage } from 'react-icons/fi';

const FALLBACK = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3fb"/><stop offset="1" stop-color="#d8e4f5"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="270" r="70" fill="none" stroke="#83a6d8" stroke-width="10"/><path d="M210 390h180" stroke="#83a6d8" stroke-width="10" stroke-linecap="round"/></svg>'
);

export default function ProductImage({ src, alt, className = '', ...props }) {
  const [url, setUrl] = useState(src || FALLBACK);
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-ink-100 dark:bg-navy-800 ${className}`}>
      {failed ? (
        <div className="flex h-full w-full items-center justify-center text-ink-400"><FiImage size={36} /></div>
      ) : (
        <img
          src={url} alt={alt || 'Product image'} loading="lazy"
          onError={() => { if (url !== FALLBACK) { setUrl(FALLBACK); setFailed(true); } }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          {...props}
        />
      )}
    </div>
  );
}
