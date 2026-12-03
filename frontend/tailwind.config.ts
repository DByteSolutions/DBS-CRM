import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070B19',
          900: '#0F172A',
          850: '#131D35',
          800: '#1E293B',
          700: '#334155',
        },
        brand: {
          blue: '#2563EB',
          indigo: '#4F46E5',
          purple: '#7C3AED',
          accent: '#6366F1',
        },
        surface: {
          light: '#F8FAFC',
          card: '#FFFFFF',
          border: '#E2E8F0',
          subtle: '#F1F5F9',
        },
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #2563EB 0%, #4F46E5 50%, #7C3AED 100%)',
        'brand-gradient-hover': 'linear-gradient(135deg, #1D4ED8 0%, #4338CA 50%, #6D28D9 100%)',
        'subtle-gradient': 'linear-gradient(180deg, #F8FAFC 0%, #EDF2F7 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
