export function RecordDisc({ id }: { id?: string }) {
  // Keep the reflections at the same angle when the record moves into the editor.
  const angle = Array.from(id ?? "player").reduce((sum, c) => sum + c.charCodeAt(0), 0) % 53 - 26;
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className="record" style={id ? { viewTransitionName: `disc-${id}` } : undefined}>
      <g transform={`rotate(${angle} 60 60)`} fill="#10100f">
        <path d="M60 3C75 2 91 11 99 18Q109 28 114 42C119 55 117 72 110 87Q101 105 80 113C69 119 47 118 35 112C19 104 8 90 5 76Q1 63 5 46C7 34 14 25 23 16Q39 3 60 3Z"/>
        <g fill="white">
          <path d="M11 44Q17 22 39 13C48 10 34 22 40 21S52 17 44 27Q38 33 46 31C57 28 43 40 39 45S37 35 33 40C26 50 30 35 25 38S11 52 11 44Z"/>
          <path d="M108 76Q102 97 79 108C70 110 85 98 77 100S67 102 74 93Q79 87 72 89C63 92 75 81 81 76S82 87 88 80C96 71 90 86 97 82S109 69 108 76Z"/>
          <path d="M47 60C46 53 54 47 60 47C68 46 74 53 73 61S66 74 59 73Q47 71 47 60Z"/>
        </g>
        <path d="M55 60Q55 55 61 55C67 56 66 64 60 65Q55 65 55 60Z"/>
      </g>
    </svg>
  );
}
