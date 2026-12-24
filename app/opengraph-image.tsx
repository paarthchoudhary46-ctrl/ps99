import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const dynamic = 'force-static';
export const alt = 'PS99 Values - Pet Simulator 99 values, trade calculator and codes';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const CHIPS = ['Values', 'Trade calculator', 'Codes', 'Guides'];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          backgroundColor: '#0B0D14',
          backgroundImage:
            'radial-gradient(circle at 0% 0%, rgba(124,92,255,0.55) 0%, rgba(11,13,20,0) 55%), radial-gradient(circle at 100% 100%, rgba(34,211,238,0.42) 0%, rgba(11,13,20,0) 50%)',
          color: '#E8EAF2',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <svg width="76" height="76" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="gem" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#7C5CFF" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="15" fill="#12151F" />
            <path d="M20 14h24l10 12-22 27L10 26z" fill="url(#gem)" />
            <path d="M20 14h13l-5 12H10z" fill="#FFFFFF" fillOpacity="0.28" />
            <path
              d="M10 26h44M28 26l4 27 4-27M44 14l-8 12M20 14l8 12"
              stroke="#0B0D14"
              strokeOpacity="0.4"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div style={{ display: 'flex', marginLeft: 22, fontSize: 40, fontWeight: 700, letterSpacing: -0.5 }}>
            {SITE_NAME}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            Pet Simulator 99 values,
          </div>
          <div style={{ display: 'flex', fontSize: 92, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
            made simple.
          </div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 30, color: '#8B92A8' }}>
            Fast, clean trading values for pets, eggs and items.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex' }}>
            {CHIPS.map((chip) => (
              <div
                key={chip}
                style={{
                  display: 'flex',
                  marginRight: 14,
                  padding: '10px 22px',
                  fontSize: 26,
                  color: '#E8EAF2',
                  backgroundColor: '#12151F',
                  border: '1px solid #262B3B',
                  borderRadius: 999,
                }}
              >
                {chip}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', fontSize: 24, color: '#8B92A8' }}>Pet Simulator 99 values</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
