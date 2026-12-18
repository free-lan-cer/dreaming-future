const shapes = {
  plus: <path d="M12 4v16M4 12h16" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  arrow: <path d="m9 5 7 7-7 7" />,
  book: <>
    <path stroke="#7060c8" fill="#e7e4ff" d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1Z" />
    <path stroke="#7060c8" d="M12 6v14M6 9l2 .3m-2 3 2 .3M16 9l2-.3" />
  </>,
  wallet: <>
    <path stroke="#b66834" fill="#ffe0ac" d="M3 7V6q0-2 2-2l12-2v6M3 7h16q2 0 2 2v10q0 2-2 2H5q-2 0-2-2Z" />
    <path stroke="#b66834" fill="#fff9e9" d="M22 11h-5a3 3 0 0 0 0 6h5Z" />
    <circle cx="17.5" cy="14" r="1" fill="#b66834" stroke="none" />
  </>,
  sprout: <>
    <path stroke="#529c62" d="M12 21c0-7-2-10-5-12m5 8c.5-6 2-8 6-11" />
    <path fill="#7bc477" stroke="none" d="M11 14C5 15 2 11 1 6c7-.2 10 3 10 8Z" />
    <path fill="#a0d36c" stroke="none" d="M13 12C12 6 17 3 23 2c0 7-5 10-10 10Z" />
  </>,
  trophy: <>
    <path stroke="#ed9b2a" d="M6 5H2q0 7 7 7m9-7h4q0 7-7 7m-3 2v5m-4 2h8" />
    <path fill="#ffc450" stroke="#ffb538" d="M6 3h12c0 7-1 12-6 12S6 10 6 3Z" />
    <path fill="#fff7c7" stroke="none" d="m12 5 1.2 2.3 2.6.4-1.9 1.8.5 2.5-2.4-1.2L9.6 12l.5-2.5-1.9-1.8 2.6-.4Z" />
  </>,
  leaf: <>
    <path fill="#72c297" stroke="none" d="M5 19C-1 6 14 7 21 2c1 10-3 21-16 17Z" />
    <path stroke="#368f75" d="M3 22 16 9m-5 5 4.5.3M8 17l-.4-4" />
  </>,
  rainbow: <>
    <path stroke="#fc8c99" d="M2 17a10 10 0 0 1 20 0" />
    <path stroke="#ffbf66" d="M4.8 17a7.2 7.2 0 0 1 14.4 0" />
    <path stroke="#66cbab" d="M7.6 17a4.4 4.4 0 0 1 8.8 0" />
    <path stroke="#9581e2" d="M10.4 17a1.6 1.6 0 0 1 3.2 0" />
  </>,
  calendar: <>
    <rect x="3" y="5" width="18" height="16" rx="3" stroke="#7563ce" fill="#f0edff" />
    <path stroke="#7563ce" d="M3 10h18M8 3v4m8-4v4m-9 7h2m3 0h1m3 0h1m-10 3h2" />
  </>,
  target: <>
    <circle cx="11" cy="13" r="9" fill="#fff1f2" stroke="#ea7c8b" />
    <circle cx="11" cy="13" r="5" stroke="#ea7c8b" />
    <path stroke="#7060c8" d="m11 13 9-9m-3 3V4l3-2v2h2l-2 3Z" />
  </>,
  chart: <>
    <path fill="#d6f4ee" stroke="#439e8d" d="M3 20V3m0 17h18M7 16v-3m5 3V9m5 7v-6" />
    <path stroke="#52afa2" d="m7 9 5-5 4 2 5-4" />
  </>,
}

export function Icon({ name }) {
  return (
    <svg className={'icon icon-' + name} aria-hidden="true" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {shapes[name]}
    </svg>
  )
}
