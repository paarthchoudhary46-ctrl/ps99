import { readFileSync } from 'node:fs';
import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const dynamic = 'force-static';
export const alt = 'PS99 Values - Pet Simulator 99 values, trade calculator and watchlist';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const CHIPS = ['Values', 'Trade calculator', 'Watchlist', 'Market movers'];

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
          backgroundColor: '#0A0E1A',
          backgroundImage:
            'radial-gradient(circle at 0% 0%, rgba(26,112,255,0.55) 0%, rgba(11,13,20,0) 55%), radial-gradient(circle at 100% 100%, rgba(34,211,238,0.42) 0%, rgba(11,13,20,0) 50%)',
          color: '#E8EAF2',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width="84" height="84" src={"data:image/png;base64," + readFileSync("public/brand/gray-cat.png").toString("base64")} />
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
