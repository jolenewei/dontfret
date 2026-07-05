# don't fret

> "forgot how it goes? don't fret!"

A personal guitar repertoire tracker & songbook. See `docs/dont-fret-spec.html` for the full build spec.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL + anon key (Project Settings → API).
3. Run `supabase/migrations/0001_init.sql` in your Supabase project's SQL Editor (Dashboard → SQL Editor → New query → paste → run).
4. In Supabase Dashboard → Authentication → Providers → Email, you may want to disable "confirm email" during local development so signups don't require clicking an email link.
5. `npm run dev`

## Stack

React + TypeScript + Vite, Tailwind CSS v4, Supabase (Postgres + Auth + Storage + RLS), react-router-dom, zustand, chordsheetjs, Tone.js.

## Build plan

Built phase by phase per the spec's §20 build plan (P0–P12).
