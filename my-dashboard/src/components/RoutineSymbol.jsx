const sparkles = 'M10 3c1.1 5.9 2.1 7 8 8-5.9 1.1-6.9 2.1-8 8-1-5.9-2.1-6.9-8-8 5.9-1 7-2.1 8-8ZM19 2v5m-2.5-2.5h5M18 16v5m-2.5-2.5h5'

const symbols = new Map([
  ['근무', 'M9 7V5q0-2 2-2h2q2 0 2 2v2M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2Zm-2 5q9 4 18 0m-9 1v3'],
  ['수면', 'M20.8 14.5A9.2 9.2 0 0 1 9.5 3.2a9.2 9.2 0 1 0 11.3 11.3ZM17 3v6m-3-3h6'],
  ['창작', 'm4 15 12-12q1.4-1.4 2.8 0L21 5.2Q22.4 6.6 21 8L9 20l-6 1 1-6Zm0 0 5 5m4-14 5 5M14 21h7'],
  ['공부', 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14M5.5 9q1.5-.3 3 .4m7 0q1.5-.7 3-.4'],
  ['운동', 'm8 16 8-8M3 14l2-2 7 7-2 2q-1 1-2 0l-5-5q-1-1 0-2ZM14 3l-2 2 7 7 2-2q1-1 0-2l-5-5q-1-1-2 0ZM3 19l2 2M19 3l2 2'],
  ['여가', 'M8 6h8q4 0 5 6l1 4q.6 3-2.3 3-1 0-4-4H8.3q-3 4-4 4Q1.4 19 2 16l1-4q1-6 5-6ZM6 11h4m-2-2v4m7-1h.2M18 10h.2'],
  ['식사', 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18m12 0V3q-5 3-5 11h5'],
  ['이동', 'M8 3h8q4 0 4 4v9q0 3-3 3H7q-3 0-3-3V7q0-4 4-4ZM4 7h16M4 13h16M7 16h1m8 0h1M7 19v2m10-2v2'],
  ['가사', 'm2 11 10-8 10 8M5 9v10q0 2 2 2h10q2 0 2-2V9m-7 1q.6 3.4 4 4-3.4.6-4 4-.6-3.4-4-4 3.4-.6 4-4Z'],
])

export function RoutineSymbol({ tag }) {
  return (
    <svg className="routine-symbol" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={symbols.get(tag) ?? sparkles} />
    </svg>
  )
}
