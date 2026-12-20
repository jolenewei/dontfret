export function RecordFolder({ favorite = false }: { favorite?: boolean }) {
  return (
    <svg className="record-folder" aria-hidden="true" viewBox="0 0 192 142" fill="none" stroke="#191918" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(-6 96 71)">
        <g className="folder-vinyl" stroke="none">
          <path fill="#161615" d="M125 20C155 19 178 41 178 71Q179 92 163 108C142 128 108 128 89 108Q73 93 74 70C74 43 96 20 125 20Z" />
          <path fill="white" d="M113 71C113 55 139 53 140 70Q140 84 126 85Q112 84 113 71ZM142 29Q164 36 171 58Q172 62 164 56T161 60Q164 65 155 58T150 58Q145 53 147 48T142 44Q137 45 143 38T139 34Z" />
          <path fill="#161615" d="M123 71Q123 67 127 67C132 67 131 75 126 75Q123 75 123 71Z" />
          <path stroke="white" strokeWidth="1.2" d="M169 82Q163 103 145 110M159 91L155 97M151 101L148 103M155 50L158 53" />
        </g>
        <path fill="white" strokeWidth="2.1" d="M8 16Q34 15 58 16T115 15Q117 15 116 19L117 55C116 61 109 62 110 72Q110 81 117 86L116 124Q117 127 113 126Q80 125 63 126L10 125Q7 126 8 122L7 71Q9 44 8 16Z" />
        <path strokeWidth="1.15" d="M13 22L12 45M12 50L12 57M109 121Q96 120 87 121M21 17L48 15M7 103L8 119" />
        {favorite ? (
          <g transform="rotate(9 61 70)">
            <path d="M62 82Q58 78 54 75C49 71 46 67 48 63Q49 59 53 60C57 60 59 64 60 67C61 62 65 57 70 58Q75 59 74 65C73 71 66 77 61 83" />
            <path strokeWidth="1" d="M49 68Q50 71 54 74M67 59L70 58.6" />
          </g>
        ) : (
          <g transform="rotate(16 61 70)">
            <path d="M65 57Q64 64 65 70L65 78" />
            <path fill="#191918" stroke="none" d="M65.8 76C65 72 58 73 55 77C51 82 55 85 60 83C64 82 66.5 79 65.8 76Z" />
          </g>
        )}
      </g>
    </svg>
  );
}
