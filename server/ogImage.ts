import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import satori from 'satori';
import { initWasm, Resvg } from '@resvg/resvg-wasm';

let wasmInitPromise: Promise<void> | null = null;
let cachedDefaultPng: Buffer | null = null;

async function ensureResvgWasm(): Promise<void> {
  if (!wasmInitPromise) {
    wasmInitPromise = (async () => {
      const wasmPath = path.resolve(process.cwd(), 'node_modules/@vercel/og/dist/resvg.wasm');
      const wasmBuffer = fs.readFileSync(wasmPath);
      await initWasm(wasmBuffer);
    })();
  }
  return wasmInitPromise;
}

function loadFontBuffer(): Buffer {
  const fontPath = path.resolve(process.cwd(), 'node_modules/@vercel/og/dist/Geist-Regular.ttf');
  return fs.readFileSync(fontPath);
}

export async function renderOpenGraphPng(options?: {
  headline?: string;
  subtitle?: string;
}): Promise<Buffer> {
  if (!options?.headline && !options?.subtitle && cachedDefaultPng) {
    return cachedDefaultPng;
  }

  const headline =
    options?.headline || 'ReddFind — Find High-Intent Reddit Leads in Seconds';
  const subtitle =
    options?.subtitle ||
    'Zero paywalls. Dual-AI intent scoring (Groq Llama 3.3 70B + Gemini 2.5 Flash) and value-first reply drafts.';

  await ensureResvgWasm();
  const fontData = loadFontBuffer();

  const element = createElement(
    'div',
    {
      style: {
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#FAFAFA',
        padding: '56px',
        fontFamily: 'Geist',
      },
    },
    // Top Brand + Badge Row
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
        },
      },
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          },
        },
        createElement('div', {
          style: {
            width: '18px',
            height: '18px',
            borderRadius: '4px',
            backgroundColor: '#FF4500',
          },
        }),
        createElement(
          'div',
          {
            style: {
              fontSize: '30px',
              fontWeight: 700,
              color: '#0F172A',
              letterSpacing: '-0.03em',
            },
          },
          'ReddFind'
        )
      ),
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            padding: '10px 20px',
            borderRadius: '8px',
            backgroundColor: '#FF4500',
            color: '#FFFFFF',
            fontSize: '22px',
            fontWeight: 600,
          },
        },
        '100% Free • 2 Runs/Day'
      )
    ),
    // Center Card with Crisp Hairline Border
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E5E7EB',
          borderRadius: '20px',
          padding: '48px',
          gap: '20px',
        },
      },
      createElement(
        'div',
        {
          style: {
            fontSize: '50px',
            fontWeight: 700,
            color: '#0F172A',
            lineHeight: 1.14,
            letterSpacing: '-0.03em',
          },
        },
        headline
      ),
      createElement(
        'div',
        {
          style: {
            fontSize: '24px',
            color: '#64748B',
            lineHeight: 1.4,
          },
        },
        subtitle
      )
    ),
    // Bottom Spec Strip
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          fontSize: '20px',
          color: '#64748B',
        },
      },
      createElement('div', null, 'No login • No credit card • 30m cached results'),
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: '#047857',
            backgroundColor: '#ECFDF5',
            padding: '8px 16px',
            borderRadius: '8px',
            fontWeight: 600,
          },
        },
        '8–10/10 High Buying Intent'
      )
    )
  );

  const svg = await satori(element, {
    width: 1200,
    height: 630,
    fonts: [
      {
        name: 'Geist',
        data: fontData,
        weight: 400,
        style: 'normal',
      },
    ],
  });

  const resvg = new Resvg(svg);
  const pngBuffer = Buffer.from(resvg.render().asPng());

  if (!options?.headline && !options?.subtitle) {
    cachedDefaultPng = pngBuffer;
  }

  return pngBuffer;
}
